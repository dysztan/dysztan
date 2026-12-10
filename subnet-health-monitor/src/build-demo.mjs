// Build a self-contained static hosted demo: public/index.html with the
// latest snapshot embedded, so it renders on any static host with no server.
// Output: demo/index.html (refresh button becomes a static-snapshot note).
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('public/index.html', root), 'utf8');
const snapshot = await readFile(new URL('data/snapshot.json', root), 'utf8');

const embedded = html
  .replace(
    "const s=await (await fetch('/api/snapshot')).json(); data=s.subnets;",
    'const s=window.__SNAPSHOT__; data=s.subnets;')
  .replace(
    /document\.getElementById\('refresh'\)\.onclick=[\s\S]*?load\(\);};/,
    "document.getElementById('refresh').textContent='Static snapshot — run npm run ingest for live data';" +
    "document.getElementById('refresh').onclick=()=>{};")
  .replace('<script>', `<script>window.__SNAPSHOT__=${snapshot.replace(/</g, '\\u003c')};</script>\n<script>`);

if (!embedded.includes('window.__SNAPSHOT__={') || embedded.includes("fetch('/api/snapshot')")) {
  throw new Error('demo build failed: snapshot not embedded cleanly');
}
await mkdir(new URL('demo/', root), { recursive: true });
await writeFile(new URL('demo/index.html', root), embedded);
const s = JSON.parse(snapshot);
console.log(`demo/index.html built: block ${s.block}, ${s.subnets.length} subnets, ${s.anomalies.length} anomalies, ${embedded.length} bytes`);
