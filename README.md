# MedTangle — Polypharmacy Signal Atlas

A data-driven second look at drug-combination adverse-event patterns, reconstructed from public FDA adverse-event reports. Load your medication list and MedTangle ranks every pair in your regimen by interaction risk — from disproportionality signals to rare, stronger interaction patterns — all sourced from FAERS, never a verdict.

**Live demo:** https://medtangle.vercel.app (22-drug atlas, 231 interaction pairs, deployed, public)

![MedTangle — the landing hero of strongest signals in the atlas, ranked](packaging/hero.png)

> _Screenshot: `packaging/hero.png`. Additional captures live alongside it in `packaging/`._

## The honest hook

In January 2024 the NLM retired its free RxNorm drug-interaction API — the expert-curated endpoint a lot of tooling depended on. MedTangle does not resurrect it and does not pretend to. Instead it reconstructs a *signal* from the FDA's own public FAERS adverse-event reports: if two drugs keep appearing together in reports of the same serious reaction, more than each drug's individual reporting rate predicts, that's worth a closer look. This is **a data-driven second look reconstructed from public FDA adverse-event reports** — a screening lens, not an expert-validated interaction database.

## What it does now

**Primary:** Load a list of your medications (up to 12) and MedTangle scans all pairs and returns a ranked, worst-first watch-list of every interaction signal, with plain-language summaries ("6 of your 6 medications form pairs with a signal — 2 carry the rarer interaction-pattern flag worth asking a pharmacist about"). This is the polypharmacy scenario the name always promised: turn the tool from "confirm one pair I suspected" into "scan my whole regimen."

**Secondary:** Pick two drugs directly to inspect a single pair in detail — the gauge, the tiered breakdown, and every signal number (Ω, co-report count, PRR).

**Landing:** The hero shows the top-signal drug-pair interactions in the atlas, ranked by interaction-pattern frequency, clickable.

**Verify:** Every co-report count links to the live openFDA query for that exact (drug-pair, reaction), so a reviewer can check the raw data — no black box.

## Method

All signal math lives in one pure, dependency-free module: [`lib/stats/omega.ts`](lib/stats/omega.ts). It is I/O-free and never mutates its inputs, so it is trivially testable — see [Tests](#tests). Four distinct statistics are computed per (drug pair, reaction) cell, and they are kept deliberately separate because a co-reporting spike is **not** the same thing as a drug interaction.

### The contingency cells

Every statistic is built from conjunctive FAERS report counts for one unordered pair (A, B) and one reaction R:

- `N` — total reports in the database
- `nA`, `nB` — reports mentioning drug A / drug B (any reaction)
- `nAB` — reports mentioning both A and B
- `nR` — reports mentioning reaction R (any drug)
- `nAR`, `nBR` — reports mentioning (A and R) / (B and R)
- `nABR` — reports mentioning A and B and R

### 1. Crude expected count (the co-reporting baseline)

`E = nAB · nR / N` — the expected co-report count if R were independent of the pair (A, B) appearing together at all. **Limitation:** this is a background-rate baseline, not an interaction baseline. It is confounded by co-prescription — if A and B are prescribed together because those patients are sicker, R looks over-represented with the pair even with zero pharmacological interaction.

### 2. Ω and Ω₀.₂₅ — Bayesian-shrinkage disproportionality (Norén GN, Sundberg R, Bate A, Edwards IR, Stat Med 2008)

`Ω = log2( (nABR + 0.5) / (E + 0.5) )`

The `+ 0.5` continuity terms are the shrinkage component: they pull small/zero counts toward "no signal" instead of producing extreme or undefined values, which keeps the statistic stable for rare cells.

`Ω₀.₂₅ = Ω − 3.3·(nABR + 0.5)^(−1/2) − 2·(nABR + 0.5)^(−1)`

This is Norén's closed-form analytic approximation of the 2.5% lower credibility bound — deliberately the published closed form, not a full Bayesian posterior, so the module stays pure and dependency-free. **Why the lower bound and not the point estimate:** using Ω₀.₂₅ as the gate penalizes small-`nABR` (high-uncertainty) cells more than large-`nABR` cells, so a handful of coincidental co-reports won't clear the bar the way they could with Ω alone. **Limitation:** still a co-reporting / disproportionality bound, not evidence of a pharmacological interaction.

### 3. PRR — proportional reporting ratio

The classic pharmacovigilance 2×2 table with the drug *pair* as the exposure:

```
              reaction R      not R
  exposed (AB)   a=nABR        b=nAB−nABR
  not exposed    c=nR−nABR     d=N−nAB−(nR−nABR)

  PRR = [a/(a+b)] / [c/(c+d)]
```

Returns `null` (never NaN/Infinity) for degenerate tables — no exposed reports, no unexposed reports, or zero unexposed-with-R reports — because these are external openFDA counts and must be validated at the boundary rather than allowed to corrupt a signal silently. **Limitation:** like the crude baseline, confounded by co-prescription and channeling bias.

### 4. Additive interaction excess (RERI-style) — the interaction contrast

`interactionExcess = P(R|A,B) − ( P(R|A) + P(R|B) − P(R) )`

The subtracted term is the additive-independence expectation: each drug's individual excess over background, summed onto background. `> 0` means super-additive (the pair co-reports R *more* than the two single-drug excesses predict); `≤ 0` means at or below it.

**Why additive and not multiplicative.** The code also computes a multiplicative `interactionRatio = P(R|A,B) / [P(R|A)·P(R|B)/P(R)]`, but the multiplicative scale *over-penalizes* pairs where one or both drugs already report the reaction often: their product inflates the expected denominator, so a genuine excess can still land below 1. That is exactly what happens to **warfarin + aspirin → haemorrhage** (multiplicative ratio ≈ 0.38): both drugs already report bleeding alone, so the multiplicative contrast under-flags a real bleeding interaction. Because the additive contrast *subtracts* the single-drug rates instead of multiplying them, it handles already-risky co-prescribed drugs correctly, and it stays finite and positive in the pure-emergent case (neither drug alone co-reports R, but the pair does). **Limitation:** it is an additive-scale contrast on spontaneous-report proportions — a screening heuristic, not a formal RERI on incidence, and not evidence of causation.

### Two-tier gating logic

`classifyTier(Ω₀.₂₅, nABR, interactionExcess)` assigns exactly one tier:

- **`none`** — `Ω₀.₂₅ ≤ log2(2)` **OR** `nABR < 5`.
- **`coReporting`** — `Ω₀.₂₅ > log2(2)` **AND** `nABR ≥ 5`. A disproportionality / co-reporting signal — deliberately never called an "interaction."
- **`interactionPattern`** — `coReporting` **AND** `interactionExcess > 0.015`. The rare, conservative tier: the pair exceeds the additive single-drug expectation by a meaningful margin.

The three thresholds are calibrated constants, documented with their trade-offs in `omega.ts`:

- **`OMEGA_THRESHOLD = log2(2) = 1.0`** — a ~2× over-representation floor on the lower bound. The textbook cut is `Ω₀.₂₅ > 0`, but screening many cells at once invites multiple-comparisons false positives, and on the control panel the benign polypharmacy background clustered at Ω₀.₂₅ ≈ 0.4–1.6 (co-reporting was near-universal at a 0-cut). Every famous positive control sits far above 1.0, so the raised cut clears benign noise while keeping real signals.
- **`MIN_COREPORTS = 5`** — a real, independent volume floor. (With the Norén shrinkage constants, `Ω₀.₂₅ > 0` is mathematically impossible for `nABR ∈ {0,1,2}`, so the old floor of 3 was inert; 5 is a standard minimum-case count and lets 3–4 co-report cells be rejected for insufficient volume even if they clear the statistical gate.)
- **`INT_ADD_TOL = 0.015`** — the additive-excess tolerance. A tolerance of 0 makes the *sign* of a near-zero number the gate, which floods the interaction tier with benign coin-flips; 0.015 (1.5 percentage points) drops the interaction-pattern rate sharply, yields zero interaction-pattern cells on the benign null controls, and keeps the digoxin+amiodarone conduction synergy intact. Its honest trade-off: a few real-but-weakly-super-additive interactions (e.g. tramadol+sertraline serotonin syndrome, additive excess ≈ +0.005) land one tier down as strong co-reporting signals rather than being forced up.

These are screening thresholds calibrated on a **small control panel**; they are tunable and deliberately conservative. MedTangle is a screening aid for human review, not a validated interaction detector.

### openFDA queries used

The fetch layer ([`lib/openfda.ts`](lib/openfda.ts)) only ever queries two fields — verified against live traffic; `rxcui` is **not** queryable on this endpoint and returns 404:

- Drug identity: `patient.drug.openfda.generic_name`
- Reaction: `patient.reaction.reactionmeddrapt.exact`

It uses `meta.results.total` for cell counts and `count=patient.reaction.reactionmeddrapt.exact` to discover which reactions co-occur with a pair. A 404 is treated as a legitimate "zero results," and transient failures retry with exponential backoff.

## Architecture

```
openFDA FAERS  ──►  scripts/precompute.ts  ──►  lib/data/signals.json  ──►  Next.js app
  (public API)       (offline, one-time)         (static, schema-valid)      (reads JSON)
                                                                              + verify links
                                                                              + regimen scanner
                                                                              + shareable URLs
```

- **Offline precompute** ([`scripts/precompute.ts`](scripts/precompute.ts)) pulls FAERS cell counts from openFDA, computes a `ReactionSignal` per (pair, reaction) via `computeReactionSignal`, validates the whole bundle against the Zod schema, and writes it to `lib/data/signals.json`. It is call-efficient by design (shared marginals like `N`, per-drug `nA`, and per-reaction `nR` are each fetched once and reused) so a keyless run stays under openFDA's 240 req/min · 1000 req/day budget.
- **The deployed app reads the precomputed static JSON.** It makes **no live openFDA call in the hot path** — demo-safe: the live demo cannot break because a public API rate-limited or went down.
- **Verify links:** every co-report count on the detail page links to `https://api.fda.gov/drug/event.json?search=...` with the exact (drugA, drugB, reaction) filters, so reviewers can verify the raw FAERS data themselves.
- **Regimen scanner:** accepts a list of medications (up to 12) encoded in the URL (?meds=...) and returns a ranked watch-list of all pair signals, worst-first. Shareable & bookmarkable.
- **No runtime keys.** openFDA needs no key; a `DATA_GOV_API_KEY` only raises the *precompute* request budget and is read from the environment, never committed.

## Data source

**openFDA FAERS** (FDA Adverse Event Reporting System) via `https://api.fda.gov/drug/event.json` — public, keyless, and containing **no PHI**. FAERS reports are spontaneous, de-identified adverse-event submissions; MedTangle only ever reads aggregate counts, never individual records.

## Running it

```bash
npm install

npm run dev        # Next.js dev server (reads the committed signals.json)
npm run test       # vitest — the full stats test suite (26 tests)
npm run build      # production build
npm run precompute # offline: rebuild lib/data/signals.json from openFDA (22-drug atlas)
npm run verify:ref # no-network tripwire: recompute the reference cells and print them
```

Precompute variants:

```bash
npm run precompute -- --smoke     # warfarin+aspirin only, prints the signal, no file write
MEDTANGLE_FULL=1 npm run precompute   # full DRUG_ALLOWLIST (realistically wants DATA_GOV_API_KEY)
```

## Tests

26 tests in [`lib/stats/omega.test.ts`](lib/stats/omega.test.ts), all no-network:

- **Reference tripwire (T1):** reproduces, from the code, a set of reference numbers computed **independently in Python** from the same hard-coded, real FAERS cells for warfarin+aspirin → haemorrhage (E ≈ 67.66, Ω ≈ 2.40, Ω₀.₂₅ ≈ 2.22, interactionRatio ≈ 0.38). The reference is computed out-of-band and hard-coded, so a passing test is not circular: if the implementation ever drifts from the agreed math, T1 goes red and no downstream signal is trusted. [`scripts/verify-reference.ts`](scripts/verify-reference.ts) prints the same comparison for a human to eyeball without running the suite.
- **Control regression tests (T2 null / T3 positive):** classifier assertions pinned to values from the real precomputed cells. Null controls (e.g. atorvastatin+metformin background reactions) must **not** reach `interactionPattern`; positive controls must land where expected — warfarin+aspirin as a strong `coReporting` signal (its additive excess is genuinely negative, so it is *not* forced up), and digoxin+amiodarone torsade de pointes and QT prolongation as `interactionPattern`. These catch any future threshold change that silently re-breaks the panel.
- **Degenerate-case guards:** PRR and interactionRatio return `null` (never NaN/Infinity) for degenerate 2×2 tables and the pure-emergent case; tier logic depends only on the always-finite Ω₀.₂₅ and interactionExcess.
- **Boundary validation:** `computeReactionSignal` throws on impossible upstream counts (`nABR > nAB`, `nAB > N`) so bad openFDA data fails loudly in precompute.
- **Property tests:** Ω rises monotonically with `nABR`, Ω₀.₂₅ is always below the point estimate Ω, and MIN_COREPORTS acts as a real independent volume floor.

## Limitations & honest framing

FAERS is a **spontaneous-reporting** database, and every signal inherits its biases:

- **No denominator** — only reporting proportions, never incidence or absolute risk.
- **Reporting bias** — driven by publicity, litigation, and drug newness, not true event frequency.
- **Co-mention ≠ co-occurrence in a patient** — same-report ≠ same patient at the same time.
- **Confounded by co-prescription** — the reason the two-tier split exists; the crude Ω/PRR baseline cannot separate a real interaction from sicker patients getting more drugs.

MedTangle is a **screening / hypothesis-generating** tool. It is **not** a validated drug-interaction checker, **not** a measure of risk or causation, **not** the retired NLM database, and **not** medical advice. The current atlas covers 22 drugs (231 precomputed pairs) and a curated reaction list; the method scales unchanged to the full FAERS drug set.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · D3 (`d3-chord`/`d3-scale`/`d3-shape`) · Zod · vitest · deployed on Vercel.

## Live demo

**https://medtangle.vercel.app**

**Try the regimen scanner:** load the one-click sample elderly regimen (warfarin, aspirin, simvastatin, amiodarone, digoxin, metformin) and watch it rank the 6 pair signals, worst-first.

**Or pick two drugs:** try `digoxin + amiodarone` (torsade de pointes interaction pattern) and `warfarin + aspirin` (textbook bleeding co-reporting signal).
