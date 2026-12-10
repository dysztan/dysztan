// Alert formatting + delivery. Dry-run by default: writes data/alerts-latest.{json,md}.
// Live delivery only when env is set: ALERT_WEBHOOK_URL, or TELEGRAM_BOT_TOKEN+TELEGRAM_CHAT_ID.
import { writeFile, mkdir } from 'node:fs/promises';
export function formatAlerts(snapshot, anomalies) {
  const lines = anomalies.map(a => `[${a.severity.toUpperCase()}] SN${a.netuid} ${a.name || ''} ${a.kind}: ${a.detail}`);
  const text = `Subnet Health Monitor — block ${snapshot.block} · ${anomalies.length} anomalies\n` + lines.join('\n');
  return { block: snapshot.block, fetchedAt: snapshot.fetchedAt, count: anomalies.length, anomalies, text };
}
export async function deliverAlerts(report, env = process.env, fetchFn = fetch) {
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(new URL('../data/alerts-latest.json', import.meta.url), JSON.stringify(report, null, 2));
  await writeFile(new URL('../data/alerts-latest.md', import.meta.url), '# Alerts\n\n```\n' + report.text + '\n```\n');
  const sent = [];
  if (env.ALERT_WEBHOOK_URL) {
    const r = await fetchFn(env.ALERT_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: report.text, block: report.block, anomalies: report.anomalies }) });
    sent.push(`webhook:${r.status}`);
  }
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const r = await fetchFn(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: report.text.slice(0, 4000) }) });
    sent.push(`telegram:${r.status}`);
  }
  return { dryRun: sent.length === 0, sent };
}
