# Subnet Health & Anomaly Monitor

**Bittensor Global Hackathon 2026 — Track 2: Developer Tools & Infrastructure**

Open-source monitor for Bittensor subnet health, built entirely on public
chain data. No API key, no deposit, no wallet: it reads `subtensorModule`
storage from the public Finney RPC (`wss://entrypoint-finney.opentensor.ai`)
via `@polkadot/api`, scores every subnet's health with a transparent formula,
and flags anomalies subnet operators and validators actually care about.

## What it does (MVP, live-verified 10 Dec 2026)

- **Ingest** — batched multi-queries pull all 137 subnets in one pass:
  identity (`subnetIdentitiesV3`), TAO/alpha pool, spot price, lifetime
  volume, tempo, neuron count, TAO inflow emission, emission-enabled flag.
- **Health score (0–100)** — every deduction is listed with its reason
  (low liquidity, thin neuron set, missing identity, disabled emission,
  extreme volume/pool ratio). Hover a badge in the dashboard to see why.
- **Anomaly detectors** — emission concentration (>10% of network inflow),
  low liquidity (<100 TAO pool), thin neuron set (<32), missing on-chain
  identity, volume spike (>200× pool; threshold calibrated against the live
  median of ~57× so it flags outliers, not the norm).
- **Live validators (top-20 subnets by pool)** — `validatorTrust`,
  `validatorPermit`, `active`, `lastUpdate`, `dividends` + on-chain `weights`
  per validator. Detectors: stale validators (>3 tempos, never-updated
  counted separately), low trust, and weight-uniformity clustering.
  Live calibration note: raw pairwise ≥0.98 cosine flags produced 790 alerts
  across 20 subnets — on-chain vectors are consensus-aligned — so alerts are
  aggregated per subnet and framed as a signal needing sustained history,
  not an accusation of copying.
- **Snapshot history** — append-only `data/history.jsonl`; each ingest diffs
  against the previous snapshot (emission-drop >50%, liquidity-drain >20%,
  health-drop ≥20, price-move >30%).
- **Alerts** — every ingest writes `data/alerts-latest.{json,md}` (dry-run).
  Set `ALERT_WEBHOOK_URL` or `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID` for
  live delivery; nothing is sent without those env vars.
- **Dashboard** — searchable, sortable table + anomaly feed, one-click
  refresh from chain. Zero-dependency Node HTTP server.

## Run it

```bash
npm install
npm run ingest   # fetch live snapshot → data/snapshot.json
npm start        # dashboard at http://localhost:4173
npm test         # detector unit tests (node:test)
npm run demo     # build self-contained static demo → demo/index.html
```

## Architecture

```
src/ingest.mjs     chain → snapshot + validators + history diff + alerts
src/validators.mjs live weights/trust for top-N subnets (WATCH_TOP_N)
src/history.mjs    append-only compact history (data/history.jsonl)
src/alert.mjs      alert format + webhook/Telegram delivery (dry-run default)
src/anomaly.mjs    pure detectors + health score + snapshot diff
src/server.mjs     dashboard + /api/snapshot|anomalies|validators|history|alerts, POST /api/refresh
public/          single-file dashboard UI
test/            unit tests for every detector
```

Detectors are pure functions over snapshots, so historical snapshots can be
replayed to stress-test alert rules before they page anyone — the simulation
mode subnet operators need before trusting an alert.

## Roadmap to submission (deadline 12 Jan 2027)

1. ~~Per-validator weights/trust, snapshot history, alert delivery~~ (done 10 Dec 2026, live-verified).
2. Sustained weight-copy detection over history (identical vectors across epochs).
3. ~~Public hosted demo (static snapshot) + pitch draft~~ (done 10 Dec 2026; permanent host pending GitHub Pages/Vercel activation).
4. Daily structured report, demo video + final pitch deck.
