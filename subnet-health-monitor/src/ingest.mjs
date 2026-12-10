// Ingest live Bittensor subnet state from the public Finney RPC.
// No API key, no deposit: subtensorModule storage via @polkadot/api.
import { ApiPromise, WsProvider } from '@polkadot/api';
import { writeFile, mkdir } from 'node:fs/promises';
import { healthScore, detectAnomalies, diffSnapshots } from './anomaly.mjs';
import { fetchValidators } from './validators.mjs';
import { appendHistory } from './history.mjs';
import { formatAlerts, deliverAlerts } from './alert.mjs';

const ENDPOINT = process.env.BITTENSOR_WS || 'wss://entrypoint-finney.opentensor.ai:443';
const RAO = 1e9; // 1 TAO = 1e9 rao

const num = (v) => Number(BigInt(v.toString())) / RAO;

export async function ingest() {
  const api = await ApiPromise.create({ provider: new WsProvider(ENDPOINT) });
  try {
    const q = api.query.subtensorModule;
    const [header, totalNetworks, blockEmission] = await Promise.all([
      api.rpc.chain.getHeader(), q.totalNetworks(), q.blockEmission(),
    ]);
    const count = totalNetworks.toNumber();
    const ids = Array.from({ length: count }, (_, i) => i);
    // Batched multi-queries: one round-trip per storage item for all subnets.
    const [tempos, neurons, identities, tao, alphaIn, volume, taoEm, enabled, owners] =
      await Promise.all([
        q.tempo.multi(ids), q.subnetworkN.multi(ids), q.subnetIdentitiesV3.multi(ids),
        q.subnetTAO.multi(ids), q.subnetAlphaIn.multi(ids), q.subnetVolume.multi(ids),
        q.subnetTaoInEmission.multi(ids), q.subnetEmissionEnabled.multi(ids),
        q.subnetOwner.multi(ids),
      ]);
    const subnets = ids.map((netuid, i) => {
      const ident = identities[i].toHuman();
      const taoInPool = num(tao[i]);
      const alpha = num(alphaIn[i]);
      const s = {
        netuid,
        name: ident?.subnetName || null,
        description: ident?.description || null,
        url: ident?.subnetUrl || null,
        github: ident?.githubRepo || null,
        owner: owners[i].toString(),
        tempo: tempos[i].toNumber(),
        neurons: neurons[i].toNumber(),
        taoInPool,
        alphaInPool: alpha,
        spotPriceTao: alpha > 0 ? taoInPool / alpha : 0,
        volumeTao: num(volume[i]),
        taoInEmissionPerBlock: num(taoEm[i]),
        emissionEnabled: enabled[i].toHuman() === true,
      };
      return { ...s, health: healthScore(s) };
    }).filter((s) => s.tempo > 0 || s.netuid === 0);
    const block = header.number.toNumber();
    const validators = await fetchValidators(api, subnets, block);
    const snapshot = {
      fetchedAt: new Date().toISOString(),
      endpoint: ENDPOINT,
      block,
      blockEmissionTao: num(blockEmission),
      totalNetworks: count,
      subnets,
      validators,
      anomalies: [...detectAnomalies(subnets), ...validators.anomalies],
    };
    const hist = await appendHistory(snapshot);
    snapshot.history = { entries: hist.count, appended: hist.appended, previousBlock: hist.prev?.block ?? null };
    snapshot.diffAnomalies = diffSnapshots(hist.prev, snapshot);
    snapshot.anomalies = [...snapshot.anomalies, ...snapshot.diffAnomalies];
    snapshot.alerts = await deliverAlerts(formatAlerts(snapshot, snapshot.anomalies));
    await mkdir(new URL('../data/', import.meta.url), { recursive: true });
    await writeFile(new URL('../data/snapshot.json', import.meta.url),
      JSON.stringify(snapshot, null, 2));
    return snapshot;
  } finally {
    await api.disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await ingest();
  console.log(`block ${s.block} · ${s.subnets.length} subnets · ${s.anomalies.length} anomalies · validators watched ${s.validators.watchedNetuids.length} subnets · history ${s.history.entries} entries · diff ${s.diffAnomalies.length} · alerts ${s.alerts.dryRun ? 'dry-run file' : s.alerts.sent.join(',')}`);
  for (const a of s.anomalies.slice(0, 10))
    console.log(`  [${a.severity}] SN${a.netuid} ${a.name || ''} ${a.kind}: ${a.detail}`);
  const top = [...s.subnets].sort((a, b) => b.taoInPool - a.taoInPool).slice(0, 5);
  for (const t of top)
    console.log(`  SN${t.netuid} ${t.name || '(root)'} pool=${t.taoInPool.toFixed(0)} TAO price=${t.spotPriceTao.toFixed(4)} health=${t.health.score}`);
}
