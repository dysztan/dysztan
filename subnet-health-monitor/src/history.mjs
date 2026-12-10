// Append-only snapshot history (compact JSONL) + replay/diff support.
import { appendFile, readFile, mkdir } from 'node:fs/promises';
const FILE = new URL('../data/history.jsonl', import.meta.url);
export const compact = (s) => ({ fetchedAt: s.fetchedAt, block: s.block,
  subnets: s.subnets.map(x => ({ netuid: x.netuid, name: x.name, taoInPool: x.taoInPool,
    spotPriceTao: x.spotPriceTao, taoInEmissionPerBlock: x.taoInEmissionPerBlock,
    neurons: x.neurons, health: x.health })) });
export async function loadHistory(limit = 100) {
  try {
    const lines = (await readFile(FILE, 'utf8')).trim().split('\n').filter(Boolean);
    return lines.slice(-limit).map(l => JSON.parse(l));
  } catch { return []; }
}
export async function appendHistory(snapshot) {
  const hist = await loadHistory(1000);
  const prev = hist.at(-1) || null;
  if (prev && prev.block === snapshot.block) return { prev: hist.at(-2) || null, appended: false, count: hist.length };
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await appendFile(FILE, JSON.stringify(compact(snapshot)) + '\n');
  return { prev, appended: true, count: hist.length + 1 };
}
