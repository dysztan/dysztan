# Subnet Health & Anomaly Monitor

### See every Bittensor subnet's health — and catch gaming signals early — from public chain data alone.

**Bittensor Global Hackathon 2026 · Track 2: Developer Tools & Infrastructure**

> An open-source monitor that reads all 137 Bittensor subnets directly from the
> public Finney RPC — no API key, no deposit, no wallet — scores each subnet's
> health with a transparent, explainable formula, and flags the anomalies
> subnet operators and validators actually need to act on: low liquidity,
> stale validators, thin neuron sets, emission and volume outliers, and
> weight-uniformity patterns that, sustained over time, are the fingerprint of
> weight-copying.

**Status, stated plainly:** the MVP is built and live-verified against Finney
mainnet data (10 Dec 2026, block 9,691,859). It runs locally today
(`npm install && npm run ingest && npm start`). A static hosted demo snapshot is published (block 9,692,025, 137 subnets,
57 anomalies); the demo video is **not yet final** — it is on the roadmap below, before the
12 Jan 2027 submission deadline. Nothing in this pitch claims users, revenue,
or detection results we have not measured.

---

## The problem

Bittensor now runs 137 subnets, and the people responsible for them — subnet
owners, validators, and the stakers choosing where to delegate — have no
single, open, explainable view of subnet health.

- **Health is invisible until it hurts.** A subnet can sit on a pool under
  100 TAO (price trivially movable), run on a handful of neurons (fragile
  consensus), or have most of its permitted validators stale — and none of
  that surfaces until emissions, price, or reputation already moved.
- **Gaming signals are buried in raw chain data.** Weight-copying — a
  validator mirroring others' weights instead of doing its own evaluation —
  is a recognised threat to Bittensor's incentive design. The evidence lives
  in on-chain weight vectors, but nobody can eyeball thousands of vectors
  across 137 subnets, and naive similarity checks drown in false positives
  (we measured exactly how badly — see Live evidence).
- **Existing views are either closed, paid, or unexplained.** Operators need
  a tool they can run themselves, audit, and extend — with scores whose
  reasons are shown, not a black-box number.

## The solution

Subnet Health & Anomaly Monitor is a self-hostable, open-source dashboard +
alerting pipeline built entirely on public chain data:

1. **Ingest** — batched multi-queries against `subtensorModule` storage on the
   public Finney RPC (`wss://entrypoint-finney.opentensor.ai`) via
   `@polkadot/api` pull every subnet in one pass: identity
   (`subnetIdentitiesV3`), TAO/alpha pool, spot price, lifetime volume, tempo,
   neuron count, TAO inflow emission, emission-enabled flag.
2. **Score** — a transparent 0–100 health score per subnet. Every deduction
   is listed with its reason (low liquidity, thin neuron set, missing
   identity, disabled emission, extreme volume/pool ratio). Hover a badge,
   see exactly why.
3. **Detect** — pure-function anomaly detectors over each snapshot, plus a
   diff against the previous snapshot for change-over-time alerts.
4. **Alert** — each ingest writes a structured alert report
   (`data/alerts-latest.{json,md}`); set `ALERT_WEBHOOK_URL` or
   `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` for live delivery. Dry-run is
   the default: nothing is sent without explicit configuration.
5. **Replay** — because detectors are pure functions over snapshots, any
   historical snapshot can be replayed to stress-test alert rules before
   they page anyone. That is the simulation mode operators need before
   trusting an alert.

### What it detects

| Detector | Signal | Why it matters |
|---|---|---|
| Low liquidity | Pool < 100 TAO | Price is trivially movable; stakers are exposed |
| Thin neuron set | < 32 neurons | Consensus is fragile; few miners/validators to trust |
| Missing identity | No `subnetIdentitiesV3` record | No accountable operator identity on chain |
| Emission concentration | > 10% of network TAO inflow | One subnet dominating inflow deserves scrutiny |
| Volume spike | Lifetime volume > 200× pool | Threshold calibrated to the live median (~57×), so it flags outliers, not the norm |
| Stale validators | Permitted validators not updated for > 3 tempos (never-updated counted separately) | Validators collecting position without evaluating |
| Low validator trust | `validatorTrust` < 0.5 | Weak agreement with consensus |
| Weight-uniformity | Validators sharing ≥ 0.98 cosine weight similarity, aggregated per subnet | Consensus-aligned today; *sustained identical vectors across history* are the copying fingerprint — framed as a signal to investigate, never an accusation |
| Snapshot diffs | Emission drop > 50%, liquidity drain > 20%, health drop ≥ 20 pts, price move > 30% | Sudden change is often the real story |

Validator-level checks (trust, permit, active, last update, dividends,
on-chain weights) currently cover the **top-20 subnets by pool**; subnet-level
checks cover all 137.

## How it works

```
Finney RPC (public, no key)
        │  batched multi-queries (@polkadot/api)
        ▼
src/ingest.mjs ──► snapshot.json (all 137 subnets)
        │          validators.mjs (weights/trust, top-20 by pool)
        │          history.jsonl (append-only; diffed each ingest)
        ▼
src/anomaly.mjs ── pure detectors + health score + snapshot diff
        ▼
src/alert.mjs ──── alerts-latest.{json,md} · webhook/Telegram (opt-in)
src/server.mjs ─── zero-dependency Node server: searchable/sortable
                   dashboard + /api/snapshot|anomalies|validators|
                   history|alerts, POST /api/refresh
```

Design choices that matter for a developer tool:

- **Zero-dependency server, one runtime dependency** (`@polkadot/api`).
  `npm install && npm run ingest && npm start` is the whole setup.
- **Explainability over cleverness.** Every score deduction and every alert
  carries its reason and the measured value. An operator can disagree with a
  threshold — and change it, because the detectors are small pure functions.
- **Calibrated, not guessed, thresholds.** Thresholds were set against live
  distributions (see below), and the calibration story is documented in the
  README so judges and users can audit it.
- **Unit-tested detectors** (`node:test`, 7/7 passing): health scoring,
  emission/liquidity flags, weight-vector similarity, stale/copy detection,
  history diffing, alert formatting.

## Live evidence (measured, not mocked)

All figures below are from real Finney mainnet ingests on 10 Dec 2026.
The latest stored snapshot is block **9,691,859**.

- **137 / 137 subnets ingested in one pass** from the public RPC — no API
  key, no deposit, no wallet.
- **55 anomalies flagged** in that snapshot, by type: 17 validator-stale,
  15 weight-uniformity, 8 volume-spike, 5 thin-neuron-set, 5 missing-identity,
  3 low-liquidity, 2 low-validator-trust.
- **Real findings an operator would want today:**
  - SN16, SN47 (Optia) and SN78 (Sentinel) each hold **under 100 TAO** in
    pool (99.2 / 95.8 / 96.3 TAO) — high-severity low-liquidity flags.
  - SN44 (Score): **11 of 13** permitted validators stale beyond 3 tempos.
    SN62 (Ridges): **15 of 28** stale. These are exactly the "validator
    present but not evaluating" cases that erode incentive quality.
  - SN135 (Layer 1) runs on **6 neurons**; SN86 (OnSale) on 8 — consensus
    resting on very few participants.
  - 5 subnets have **no on-chain identity record** at all.
- **Calibration we can show our work for — weight-uniformity, 790 → 55:**
  our first live run flagged every validator pair with ≥ 0.98 cosine weight
  similarity. That produced **790 pairwise flags** across the top-20 subnets
  and pushed the total anomaly count to **885** — useless noise, because
  honest validators' vectors are consensus-aligned by design. We redesigned
  the detector to aggregate per subnet ("14/14 validators on SN64 share
  ≥ 0.98 similarity — consensus-aligned; sustained identical vectors across
  history would indicate copying"), bringing the total to **55 actionable
  anomalies**. The lesson is baked into the product: similarity alone is not
  copying; similarity *sustained identically over time* is the signal, and
  the history layer now exists to measure exactly that.
- **Volume-spike threshold calibrated the same way:** the live median
  lifetime-volume/pool ratio is ~57×, so the flag sits at > 200× — outliers
  only, not the norm.
- **Tests:** detector unit tests pass 7/7 (`npm test`).

What we do **not** claim: that any flagged subnet is copying weights, that
the tool has production users yet. The
flags are triage signals with reasons attached; judgement stays with the
operator.

## Why this fits the judging criteria

| Criterion | Weight | How this project answers it |
|---|---|---|
| **Incentive mechanism design** | 30% | Bittensor's incentives only work if validators actually evaluate and weights reflect independent judgement. This tool makes the failure modes of that mechanism observable: stale validators who hold permits without updating, low-trust validators, and weight-uniformity patterns whose sustained form is weight-copying. It does not propose a new mechanism — it protects the existing one by making gaming and neglect visible, measurable, and alertable, with calibrated thresholds that avoid false accusations. |
| **Technical execution** | 25% | Working MVP on live mainnet data: batched RPC ingest of 137 subnets, validator weights/trust for top-20, append-only history with diffing, pure-function detectors, unit tests 7/7, zero-dependency dashboard + JSON API, opt-in webhook/Telegram alerts with dry-run default. Thresholds calibrated against measured live distributions (790-flag noise → 55 actionable alerts). |
| **Market relevance & commercial potential** | 15% | Every subnet owner, validator, and serious staker has this problem continuously, and the subnet count keeps growing. Monitoring is explicitly named in the Track 2 brief. Open-source core with a clear path to hosted alerting/reporting tiers (see GTM) — the same model as infrastructure monitoring in every other ecosystem. |
| **Suitability for Bittensor** | 10% | Built only on Bittensor-native public data (`subtensorModule`, metagraph weights, validator trust, tempos, emissions). No external data vendor, no chain-agnostic dashboard skin. It strengthens the network's core loop — honest validation — rather than sitting beside it. |
| **Scalability & economic sustainability** | 10% | Ingest is batched multi-queries, so cost grows gently with subnet count; validator depth is configurable (`WATCH_TOP_N`). Self-hosting costs an operator one small Node process and a public RPC endpoint. Sustainability path: hosted multi-tenant alerts/reports for teams who don't want to run it, while the core stays open. |
| **Go-to-market** | 10% | Concrete, sequenced plan below: open-source release → subnet/validator operator outreach with their own subnet's live report as the hook → community channels → hosted tier. First users are identifiable by name from the chain itself (subnet owners and top validators). |

## Go-to-market

**Who it's for, in order:** (1) subnet owners who need to know their subnet
is healthy and be able to prove it; (2) validators who want early warning on
their own staleness/trust and visibility into peers; (3) stakers and
delegators choosing subnets; (4) ecosystem researchers and journalists who
need citable, reproducible subnet data.

**Motion:**

1. **Open-source release with a 60-second setup.** The repo is the product
   demo: clone, ingest, see your subnet. Reproducibility is the trust
   mechanism — anyone can verify every number against the chain.
2. **"Your subnet's report" outreach.** The tool generates a per-subnet
   health report from live data. Sending SN44's owner their own stale-
   validator count is a concrete, useful first contact — not a pitch deck.
   Target list comes from on-chain identities; no purchased leads.
3. **Community presence.** Publish a weekly structured network-health report
   (top movers, new anomalies, resolved flags) in Bittensor community
   channels. The report is generated by the tool, so marketing and product
   are the same artefact.
4. **Hosted tier (post-hackathon, if demand validates).** Managed ingest,
   multi-subnet watchlists, Telegram/webhook alerting with history,
   daily reports — for operators who value not running infrastructure.
   Core detectors stay open-source; we sell convenience and reliability,
   not the data, which is public.

**Honest status:** no users or revenue yet; GTM above is the plan we will
execute, starting with the open-source release and operator reports. We will
measure success by operators running it / subscribing to reports, not by
vanity metrics.

## Roadmap

**Done (live-verified 10 Dec 2026):**

- [x] Full-network ingest (137 subnets) from public Finney RPC
- [x] Transparent health score with per-deduction reasons
- [x] 8 anomaly detector types + snapshot-diff detectors
- [x] Validator weights/trust/staleness for top-20 subnets by pool
- [x] Append-only snapshot history; alert reports with opt-in
      webhook/Telegram delivery (dry-run default)
- [x] Dashboard + JSON API; detector unit tests 7/7

**Before submission (deadline 12 Jan 2027):**

- [ ] Sustained weight-copy detection over history (identical vectors across
      epochs — the strong form of the uniformity signal)
- [ ] Daily structured network-health report
- [x] Public hosted demo (static snapshot; live refresh runs locally)
- [ ] Demo video (script outline below) + final pitch deck
- [ ] Public GitHub repo with setup docs (submission requirement)

**Post-hackathon:**

- [ ] Validator coverage beyond top-20; per-subnet watchlists
- [ ] Hosted alerting/reporting tier, if operator demand validates
- [ ] Threshold-tuning feedback loop with operators (false-positive reports
      become calibration data, as the 790 → 55 iteration did)

---

## Demo video script outline (2–3 minutes)

*Status: outline only — video not yet recorded. Every number spoken on
camera must be re-measured in the recording session's own ingest.*

| Time | Visual | Narration beats |
|---|---|---|
| 0:00–0:20 | Title card → terminal | "137 subnets. Who's healthy, who's stale, who's copying? This monitor answers from public chain data alone — no API key, no wallet." |
| 0:20–0:45 | `npm run ingest` live, then dashboard loads | One command pulls every subnet from the Finney RPC. Dashboard: searchable table, health badges, anomaly feed. State the block number on screen. |
| 0:45–1:15 | Sort by health; hover a badge; open anomaly feed | Health score is explainable — every deduction shows its reason. Show real flags from this ingest (e.g. a sub-100-TAO pool, a thin neuron set). |
| 1:15–1:50 | Validator view for a top subnet | Stale validators, trust, weight-uniformity. Tell the calibration story in one breath: "Naive pairwise similarity gave us 790 flags — noise, because honest weights align with consensus. Aggregated per subnet and tracked over history, it becomes a signal: 55 actionable anomalies, zero accusations." |
| 1:50–2:20 | `alerts-latest.md` + history diff; API endpoint in browser | Alerts are dry-run by default, webhook/Telegram opt-in. Detectors are pure functions — replay history to test rules before they page you. JSON API for building on top. |
| 2:20–2:45 | README / repo, roadmap slide | Open source, self-hostable in a minute. Roadmap: sustained copy detection over history, daily report, hosted demo. Close on tagline. |

Recording notes: use a fresh ingest so block/anomaly numbers match the
screen; do not name any subnet as "copying" — say "uniformity signal";
keep total runtime under 3:00.

---

## Deck version (8 slides)

### Slide 1 — Title
- **Subnet Health & Anomaly Monitor**
- See every Bittensor subnet's health — and catch gaming signals early — from public chain data alone.
- Bittensor Global Hackathon 2026 · Track 2: Developer Tools & Infrastructure

### Slide 2 — Problem
- 137 subnets; no single open, explainable view of subnet health
- Sub-100-TAO pools, 6-neuron consensus, stale validators stay invisible until damage is done
- Weight-copying evidence is buried in thousands of on-chain vectors; naive checks drown in false positives

### Slide 3 — Solution
- Open-source, self-hostable monitor on public Finney RPC — no API key, deposit, or wallet
- Transparent 0–100 health score; every deduction shows its reason
- Anomaly detectors + alerts (dry-run default, webhook/Telegram opt-in) + replayable history

### Slide 4 — How it works
- Batched `subtensorModule` multi-queries → snapshot of all 137 subnets
- Validator weights/trust/staleness for top-20 by pool; append-only history with diffs
- Pure-function detectors → dashboard + JSON API; zero-dependency Node server; tests 7/7

### Slide 5 — Live evidence
- Block 9,691,859 (10 Dec 2026): 137/137 subnets, 55 anomalies across 7 types
- SN16 / SN47 / SN78 pools under 100 TAO; SN44 11/13 validators stale; SN135 on 6 neurons
- Calibration: 790 pairwise similarity flags (885 total) → aggregated weight-uniformity → 55 actionable alerts

### Slide 6 — Why it wins on the criteria
- Incentive design (30%): makes validator neglect and copying signals observable — protects the mechanism
- Technical (25%): live mainnet MVP, calibrated thresholds, tested detectors
- Market / suitability / scalability / GTM (45%): named users, Bittensor-native data, cheap to run, operator-report GTM

### Slide 7 — Go-to-market
- Open-source release, 60-second setup; reproducibility is the trust mechanism
- Per-subnet health reports as operator outreach; weekly network-health report
- Hosted alerting/reporting tier post-hackathon if demand validates — no users/revenue claimed yet

### Slide 8 — Roadmap & ask
- Done: ingest, scoring, detectors, history, alerts, dashboard/API
- Before 12 Jan 2027: sustained copy detection over history, daily report, hosted demo, demo video
- Ask: judge it on live data — clone it, run one ingest, check our numbers against the chain
