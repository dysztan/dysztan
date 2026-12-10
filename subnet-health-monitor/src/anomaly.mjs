// Pure anomaly detectors + health score. No I/O — unit-testable and replayable
// against historical snapshots (the "simulation mode" from the briefing).

export function healthScore(s) {
  // Transparent 0-100 score. Every deduction is explainable in the UI.
  let score = 100;
  const reasons = [];
  if (!s.name && s.netuid !== 0) { score -= 15; reasons.push('no on-chain identity'); }
  if (s.taoInPool < 100) { score -= 25; reasons.push('TAO pool < 100'); }
  else if (s.taoInPool < 1000) { score -= 12; reasons.push('TAO pool < 1,000'); }
  else if (s.taoInPool < 10000) { score -= 5; reasons.push('TAO pool < 10,000'); }
  if (s.neurons < 32) { score -= 20; reasons.push(`only ${s.neurons} neurons`); }
  else if (s.neurons < 128) { score -= 8; reasons.push(`only ${s.neurons} neurons`); }
  if (!s.emissionEnabled) { score -= 20; reasons.push('emission disabled'); }
  if (s.taoInEmissionPerBlock === 0 && s.netuid !== 0) { score -= 10; reasons.push('zero TAO inflow emission'); }
  const volRatio = s.taoInPool > 0 ? s.volumeTao / s.taoInPool : 0;
  if (volRatio > 200) { score -= 10; reasons.push(`volume/pool ratio ${volRatio.toFixed(1)}x (wash-trade risk)`); }
  return { score: Math.max(0, score), reasons };
}

export function detectAnomalies(subnets) {
  const out = [];
  const totalEmission = subnets.reduce((a, s) => a + s.taoInEmissionPerBlock, 0) || 1;
  for (const s of subnets) {
    const share = s.taoInEmissionPerBlock / totalEmission;
    if (s.netuid !== 0 && share > 0.10)
      out.push({ netuid: s.netuid, name: s.name, kind: 'emission-concentration', severity: 'high',
        detail: `${(share * 100).toFixed(1)}% of network TAO inflow emission` });
    if (s.netuid !== 0 && s.taoInPool > 0 && s.taoInPool < 100)
      out.push({ netuid: s.netuid, name: s.name, kind: 'low-liquidity', severity: 'high',
        detail: `only ${s.taoInPool.toFixed(1)} TAO in pool — price is trivially movable` });
    if (s.neurons > 0 && s.neurons < 32)
      out.push({ netuid: s.netuid, name: s.name, kind: 'thin-neuron-set', severity: 'medium',
        detail: `${s.neurons} neurons — consensus is fragile` });
    if (!s.name && s.netuid !== 0)
      out.push({ netuid: s.netuid, name: s.name, kind: 'missing-identity', severity: 'low',
        detail: 'no subnetIdentitiesV3 record on chain' });
    const volRatio = s.taoInPool > 0 ? s.volumeTao / s.taoInPool : 0;
    if (volRatio > 200)
      out.push({ netuid: s.netuid, name: s.name, kind: 'volume-spike', severity: 'medium',
        detail: `lifetime volume is ${volRatio.toFixed(1)}x pool TAO` });
  }
  return out.sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.severity] - { high: 0, medium: 1, low: 2 }[b.severity]));
}

// Weight-copying detector: cosine similarity between two validators' weight
// vectors ([[uid, weight], ...] as stored on chain). >0.98 sustained across
// epochs is the classic copy signal; a single snapshot flags candidates.
export function weightSimilarity(a, b) {
  const ma = new Map(a), mb = new Map(b);
  let dot = 0, na = 0, nb = 0;
  for (const [uid, w] of ma) { na += w * w; if (mb.has(uid)) dot += w * mb.get(uid); }
  for (const w of mb.values()) nb += w * w;
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function findWeightCopies(validators, threshold = 0.98) {
  const out = [];
  for (let i = 0; i < validators.length; i++)
    for (let j = i + 1; j < validators.length; j++) {
      const sim = weightSimilarity(validators[i].weights, validators[j].weights);
      if (sim >= threshold)
        out.push({ a: validators[i].uid, b: validators[j].uid, similarity: Number(sim.toFixed(4)) });
    }
  return out;
}

// --- Validator-level detectors (live weights/trust) ---
// validators: [{uid, trust(0..1), active, lastUpdate, staleBlocks, weights:[[uid,w]]}]
export function detectValidatorAnomalies(netuid, name, validators, tempo) {
  // Aggregated per subnet: live calibration (10 Dec 2026) showed raw pairwise
  // >=0.98 flags = 790 across 20 subnets — on-chain weight vectors are heavily
  // consensus-aligned, so pairwise alerts are noise. Cluster instead, and
  // frame as a candidate signal needing sustained history, not an accusation.
  const out = [];
  const withW = validators.filter(v => v.weights?.length);
  const parent = new Map(withW.map(v => [v.uid, v.uid]));
  const find = x => parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x));
  for (const c of findWeightCopies(withW, 0.98)) parent.set(find(c.a), find(c.b));
  const clusters = new Map();
  for (const v of withW) { const r = find(v.uid); clusters.set(r, [...(clusters.get(r) || []), v.uid]); }
  const biggest = [...clusters.values()].sort((a, b) => b.length - a.length)[0] || [];
  if (withW.length >= 4 && biggest.length >= Math.ceil(withW.length * 0.8))
    out.push({ netuid, name, kind: 'weight-uniformity', severity: 'low',
      detail: `${biggest.length}/${withW.length} validators share >=0.98 weight similarity — consensus-aligned; sustained identical vectors across history would indicate copying` });
  const staleLimit = Math.max(tempo * 3, 720);
  const stale = validators.filter(v => v.staleBlocks > staleLimit);
  if (stale.length)
    out.push({ netuid, name, kind: 'validator-stale', severity: stale.length >= validators.length / 2 ? 'high' : 'medium',
      detail: `${stale.length}/${validators.length} permitted validators stale >${staleLimit} blocks (${stale.filter(v => v.lastUpdate === 0).length} never updated, tempo ${tempo})` });
  const lowTrust = validators.filter(v => v.trust > 0 && v.trust < 0.5);
  if (lowTrust.length)
    out.push({ netuid, name, kind: 'low-validator-trust', severity: 'low',
      detail: `${lowTrust.length} validators with trust <0.5 (min ${Math.min(...lowTrust.map(v => v.trust)).toFixed(3)})` });
  return out;
}

// --- History diff detectors (snapshot vs previous snapshot) ---
export function diffSnapshots(prev, curr) {
  if (!prev) return [];
  const out = [];
  const before = new Map(prev.subnets.map(s => [s.netuid, s]));
  for (const s of curr.subnets) {
    const p = before.get(s.netuid); if (!p) continue;
    const pct = (a, b) => b > 0 ? (a - b) / b : 0;
    if (p.taoInEmissionPerBlock > 0 && pct(s.taoInEmissionPerBlock, p.taoInEmissionPerBlock) < -0.5)
      out.push({ netuid: s.netuid, name: s.name, kind: 'emission-drop', severity: 'high',
        detail: `TAO inflow emission ${p.taoInEmissionPerBlock} -> ${s.taoInEmissionPerBlock} TAO/block since block ${prev.block}` });
    if (p.taoInPool > 1000 && pct(s.taoInPool, p.taoInPool) < -0.2)
      out.push({ netuid: s.netuid, name: s.name, kind: 'liquidity-drain', severity: 'high',
        detail: `pool ${p.taoInPool.toFixed(0)} -> ${s.taoInPool.toFixed(0)} TAO since block ${prev.block}` });
    const dh = (s.health?.score ?? 0) - (p.health?.score ?? 0);
    if (dh <= -20)
      out.push({ netuid: s.netuid, name: s.name, kind: 'health-drop', severity: 'medium',
        detail: `health ${p.health.score} -> ${s.health.score} since block ${prev.block}` });
    if (p.spotPriceTao > 0 && Math.abs(pct(s.spotPriceTao, p.spotPriceTao)) > 0.3)
      out.push({ netuid: s.netuid, name: s.name, kind: 'price-move', severity: 'medium',
        detail: `alpha price ${p.spotPriceTao.toFixed(4)} -> ${s.spotPriceTao.toFixed(4)} TAO since block ${prev.block}` });
  }
  return out;
}
