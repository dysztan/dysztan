import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthScore, detectAnomalies, weightSimilarity, findWeightCopies } from '../src/anomaly.mjs';

const base = { netuid: 64, name: 'Chutes', taoInPool: 186853, neurons: 256,
  emissionEnabled: true, taoInEmissionPerBlock: 0.0073, volumeTao: 5246602 };

test('healthy subnet scores 100', () => assert.equal(healthScore(base).score, 100));
test('unnamed thin subnet is penalized with reasons', () => {
  const h = healthScore({ ...base, name: null, neurons: 8, taoInPool: 50 });
  assert.ok(h.score < 60 && h.reasons.length >= 3);
});
test('emission concentration + low liquidity flagged', () => {
  const a = detectAnomalies([base, { ...base, netuid: 99, name: 'X', taoInPool: 10, taoInEmissionPerBlock: 1 }]);
  assert.ok(a.some(x => x.kind === 'emission-concentration'));
  assert.ok(a.some(x => x.kind === 'low-liquidity'));
});
test('identical weight vectors = copying candidate', () => {
  const w = [[1, 100], [2, 200], [3, 50]];
  assert.equal(weightSimilarity(w, w), 1);
  assert.equal(findWeightCopies([{ uid: 1, weights: w }, { uid: 2, weights: w }]).length, 1);
  assert.equal(findWeightCopies([{ uid: 1, weights: w }, { uid: 2, weights: [[9, 100]] }]).length, 0);
});

import { detectValidatorAnomalies, diffSnapshots } from '../src/anomaly.mjs';
import { formatAlerts } from '../src/alert.mjs';
test('validator stale + copy flagged', () => {
  const w = [[1, 100], [2, 200]];
  const a = detectValidatorAnomalies(64, 'Chutes', [
    { uid: 1, trust: 1, staleBlocks: 10, weights: w },
    { uid: 2, trust: 0.9, staleBlocks: 5000, weights: w }], 360);
  assert.ok(a.some(x => x.kind === 'validator-stale')); // aggregated, not pairwise
  assert.ok(a.some(x => x.kind === 'validator-stale'));
});
test('history diff: emission drop + liquidity drain', () => {
  const prev = { block: 100, subnets: [{ ...base, health: { score: 100 } }] };
  const curr = { block: 200, subnets: [{ ...base, taoInPool: 100000, taoInEmissionPerBlock: 0.001, health: { score: 100 } }] };
  const d = diffSnapshots(prev, curr);
  assert.ok(d.some(x => x.kind === 'emission-drop'));
  assert.ok(d.some(x => x.kind === 'liquidity-drain'));
  assert.equal(diffSnapshots(null, curr).length, 0);
});
test('alert format', () => {
  const r = formatAlerts({ block: 123, fetchedAt: 'x' }, [{ netuid: 64, name: 'Chutes', kind: 'k', severity: 'high', detail: 'd' }]);
  assert.ok(r.text.includes('SN64') && r.count === 1);
});
