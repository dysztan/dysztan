# Subnet Health & Anomaly Monitor — Final Pitch

**Bittensor Global Hackathon 2026 · Track 2: Developer Tools & Infrastructure**

See every Bittensor subnet's health — and catch gaming signals early — from public chain data alone.

## Problem
Bittensor runs 137 subnets, but owners, validators and stakers have no single open, explainable view of subnet health. Pools under 100 TAO, thin neuron sets, stale validators and weight-copying signals stay invisible until emissions, price or reputation already moved. Existing views are closed, paid, or unexplained.

## Solution
An open-source, self-hostable monitor built entirely on public Finney RPC data — no API key, no deposit, no wallet. Batched `subtensorModule` queries ingest all 137 subnets; a transparent 0–100 health score lists every deduction with its reason; pure-function detectors flag anomalies; append-only history diffs show change; alerts are dry-run by default with opt-in webhook/Telegram delivery.

## Live evidence (10 Dec 2026, Finney block 9,692,276)
- 137/137 subnets ingested in one pass; **58 anomalies** flagged.
- SN16, SN47 Optia and SN78 Sentinel each hold under 100 TAO in pool (96.5 / 95.0 / 96.2 TAO).
- SN135 Layer 1 runs on 6 neurons; SN86 OnSale on 8.
- 5 subnets have no on-chain identity record; 17 stale-validator flags across the top-20 subnets by pool.
- Calibration: naive pairwise ≥0.98 weight similarity produced 790 flags (885 total) — noise, because honest validators align with consensus. Aggregated per subnet as weight-uniformity, the total becomes 58 actionable anomalies. Similarity is a signal to investigate, never an accusation; sustained identical vectors over history are the copying fingerprint.
- Detector unit tests pass 7/7.

## How it works
`npm install && npm run ingest && npm start` — ingest (chain → snapshot + validators + history diff + alerts), anomaly detectors, zero-dependency Node dashboard + JSON API (`/api/snapshot|anomalies|validators|history|alerts`). Validator weights/trust/staleness cover the top-20 subnets by pool; subnet checks cover all 137. Detectors are pure functions, so historical snapshots can be replayed to stress-test alert rules.

## Why it fits the criteria
- **Incentive design (30%):** makes validator neglect and gaming signals observable — protects the existing mechanism.
- **Technical execution (25%):** live mainnet MVP, calibrated thresholds, tested detectors, explainable scoring.
- **Market relevance (15%):** every subnet owner, validator and serious staker has this problem continuously; monitoring is explicitly named in Track 2.
- **Suitability (10%):** Bittensor-native data only — metagraph weights, validator trust, tempos, emissions.
- **Scalability (10%):** batched queries; self-hosting is one small Node process.
- **Go-to-market (10%):** open-source release → per-subnet health reports as operator outreach → weekly network-health report → hosted alerting tier if demand validates. No users or revenue claimed yet.

## Roadmap
Done: full-network ingest, health scoring, 8 detector types + history diffs, validator monitoring, alerts, dashboard/API, demo video. Next: sustained weight-copy detection over history, daily structured report, hosted alerting tier.

## Links
- Repo / demo: https://github.com/dysztan/dysztan/tree/main/subnet-health-monitor
- Run locally: `npm install && npm run ingest && npm start` → http://localhost:4173
