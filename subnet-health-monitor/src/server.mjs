// Zero-dependency dashboard server. Serves public/ + JSON API over the
// latest snapshot; POST /api/refresh re-ingests from chain.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ingest = async () => (await import('./ingest.mjs')).ingest();

const PORT = process.env.PORT || 4173;
let snapshot = null;
try { snapshot = JSON.parse(await readFile(new URL('../data/snapshot.json', import.meta.url), 'utf8')); }
catch { snapshot = await ingest(); }

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  try {
    if (req.url === '/' || req.url === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(await readFile(new URL('../public/index.html', import.meta.url)));
    }
    if (req.url === '/api/snapshot') return json(res, 200, snapshot);
    if (req.url === '/api/anomalies') return json(res, 200, snapshot.anomalies);
    if (req.url === '/api/validators') return json(res, 200, snapshot.validators || null);
    if (req.url === '/api/history') { const { loadHistory } = await import('./history.mjs');
      const h = await loadHistory(100); return json(res, 200, h.map(x => ({ block: x.block, fetchedAt: x.fetchedAt, subnets: x.subnets.length }))); }
    if (req.url === '/api/alerts') { try { return json(res, 200, JSON.parse(await readFile(new URL('../data/alerts-latest.json', import.meta.url), 'utf8'))); } catch { return json(res, 404, { error: 'no alerts yet' }); } }
    if (req.url === '/api/refresh' && req.method === 'POST') {
      snapshot = await ingest();
      return json(res, 200, { block: snapshot.block, subnets: snapshot.subnets.length, anomalies: snapshot.anomalies.length });
    }
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 500, { error: e.message }); }
}).listen(PORT, () => console.log(`Subnet Health Monitor → http://localhost:${PORT} (block ${snapshot.block})`));
