// Live per-validator weights/trust ingest for watched subnets (top-N by pool).
import { detectValidatorAnomalies, findWeightCopies } from './anomaly.mjs';
const parseNum = (v) => Number(String(v).replaceAll(',', ''));
export async function fetchValidators(api, subnets, block, topN = Number(process.env.WATCH_TOP_N || 20)) {
  const q = api.query.subtensorModule;
  const watched = [...subnets].filter(s => s.netuid !== 0)
    .sort((a, b) => b.taoInPool - a.taoInPool).slice(0, topN);
  const out = [], anomalies = [];
  for (const s of watched) {
    const [trust, permit, active, lastUpdate, dividends, weightEntries] = await Promise.all([
      q.validatorTrust(s.netuid), q.validatorPermit(s.netuid), q.active(s.netuid),
      q.lastUpdate(s.netuid), q.dividends(s.netuid), q.weights.entries(s.netuid),
    ]);
    const weightsByUid = new Map(weightEntries.map(([k, v]) => [
      Number(k.args[1].toString()),
      v.toHuman().map(([uid, w]) => [parseNum(uid), parseNum(w)]),
    ]));
    const t = trust.toHuman(), p = permit.toHuman(), a = active.toHuman(),
          lu = lastUpdate.toHuman(), dv = dividends.toHuman();
    const validators = [];
    for (let uid = 0; uid < p.length; uid++) {
      if (!p[uid]) continue;
      const last = parseNum(lu[uid]);
      validators.push({ uid, trust: parseNum(t[uid]) / 65535, active: !!a[uid],
        lastUpdate: last, staleBlocks: Math.max(0, block - last),
        dividends: parseNum(dv[uid]), weightTargets: weightsByUid.get(uid)?.length || 0,
        weights: weightsByUid.get(uid) || [] });
    }
    const copies = findWeightCopies(validators.filter(v => v.weights.length), 0.98);
    anomalies.push(...detectValidatorAnomalies(s.netuid, s.name, validators, s.tempo));
    out.push({ netuid: s.netuid, name: s.name, tempo: s.tempo,
      validatorCount: validators.length,
      withWeights: validators.filter(v => v.weights.length).length,
      avgTrust: validators.length ? Number((validators.reduce((x, v) => x + v.trust, 0) / validators.length).toFixed(4)) : 0,
      staleCount: validators.filter(v => v.staleBlocks > Math.max(s.tempo * 3, 720)).length,
      neverUpdatedCount: validators.filter(v => v.lastUpdate === 0).length,
      weightCopyPairCount: copies.length, weightCopyExamples: copies.slice(0, 5),
      topValidators: [...validators].sort((x, y) => y.trust - x.trust).slice(0, 5)
        .map(({ weights, ...v }) => v) });
  }
  return { watchedNetuids: watched.map(s => s.netuid), subnets: out, anomalies };
}
