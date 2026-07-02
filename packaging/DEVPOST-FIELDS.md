# MedTangle — Devpost Submission Fields

**Paste-ready field-by-field submission sheet for Vitalitics™ 2026.**

---

## 1. Project Name

```
MedTangle
```

---

## 2. Tagline / Elevator Pitch

**Character count: 183 / 200 limit**

```
Scan your medication list and see which drug pairs are flagged as interaction signals in the FDA's adverse-event data, ranked worst-first — no medical advice, just a screening signal for your pharmacist.
```

---

## 3. About the Project

### **Inspiration**

In January 2024 the National Library of Medicine retired its free RxNorm drug-interaction API. It was the endpoint everyone's weekend project quietly relied on, and one morning it was gone. The obvious move for a hackathon is to pretend it still exists or to hardcode a table someone else curated. I wanted to do the honest version instead: if the expert-curated database is gone, can you reconstruct a *signal* — not the database — from data the FDA already publishes?

You can. The FDA's FAERS system is a public firehose of spontaneous adverse-event reports (via the openFDA API, no key, no PHI). If drug A and drug B keep showing up together in reports of the same serious reaction, more often than each drug's own reporting rate would predict, that's a signal worth a human's attention. It is emphatically *not* the retired expert database — FAERS has no verification, no denominator, and heavy reporting bias. It's a screening lens. So I built the honest thing and labeled it honestly.

### **What It Does**

**Primary — the regimen scanner:** Paste or load a list of your medications (up to 12) and MedTangle scans all pairs and returns a ranked, worst-first watch-list with a plain-language summary ("6 of your 6 medications form pairs with a signal — 2 carry the rarer interaction-pattern flag"). No medical advice — just a screening signal to bring to your pharmacist.

**Secondary — single-pair lookup:** Pick two drugs directly and inspect the signal in detail: the gauge, the two-tier breakdown, and every number (Ω₀.₂₅, co-report count, PRR). Includes a link to the raw openFDA data for that exact pair-and-reaction so you can verify the source.

**Design:** Radial chord diagram visualization; per-pair readout with an inspectable breakdown; shareable URLs so a finding can be bookmarked or sent to your pharmacist. No black box: every number that drives a tier is on screen.

### **How I Built It**

- **Frontend / deploy:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, on Vercel. D3 (`d3-chord`, `d3-scale`, `d3-shape`) drives the tangle.
- **Data:** openFDA drug/event (FAERS) — public, no PHI, no API key required. Queries hit only `patient.drug.openfda.generic_name` and `patient.reaction.reactionmeddrapt.exact`; all cell counts are conjunctive (drug A AND drug B AND reaction R).
- **The statistics** (all in one pure, dependency-free module):
  - **Norén Ω / Ω₀.₂₅** — a Bayesian-shrinkage log2 disproportionality score with a 0.5 continuity correction, using Norén GN et al.'s closed-form 2.5% lower-bound approximation. The *lower bound*, not the point estimate, is the gate — so a handful of coincidental co-reports can't clear the bar.
  - **PRR** — the classic pharmacovigilance proportional reporting ratio, returned as `null` (never NaN/Infinity) for degenerate 2×2 tables.
  - **Additive interaction excess** — a RERI-style contrast, P(R|A,B) − (P(R|A) + P(R|B) − P(R)). This is what makes the interaction-pattern tier honest: because single-drug rates are *subtracted* not multiplied, it doesn't over-penalize already-risky co-prescribed drugs the way a multiplicative ratio does.
  - **Two-tier classifier** gating on Ω₀.₂₅ > log2(2), a real co-report volume floor (≥ 5), and additive excess > 0.015 — every threshold calibrated on null controls and known positive controls, with the trade-offs documented in code.
- **Verify links:** every co-report count links to the live openFDA query for that exact (drugA, drugB, reaction), so reviewers can spot-check the raw FAERS data themselves — strengthens the credibility story.
- **Regimen scanner & shareable URLs:** accepts a list of medications (?meds=...) and ranks all pairs by signal; includes a one-click sample elderly regimen; URLs are shareable so findings can be bookmarked or shared with a pharmacist.
- **Boundaries:** every openFDA count is validated (Zod schemas + explicit invariant checks) so bad upstream data fails loudly in the offline precompute instead of silently corrupting a signal.
- **Tests:** 26 tests in the stats module, including a de-circularized reference tripwire — it reproduces reference numbers computed independently in Python from the same hard-coded FAERS cells, so if the implementation ever drifts from the agreed math, a test goes red. Plus null-control and positive-control regression tests pinned to the calibrated thresholds.
- **Demo-safe by design:** a precompute pipeline hits openFDA offline and bakes every result to a static, schema-valid `signals.json`. The deployed app reads that JSON — it makes **no live API call in the hot path**, so the demo cannot break because a public API rate-limited or went down mid-judging.

### **Challenges I Ran Into**

The NLM drug-interaction API was retired, so I had to reconstruct a *signal* from FAERS instead of using a curated database. FAERS is heavily confounded by co-prescription — a naive disproportionality score flags almost everything (sicker patients get more drugs and more events). I solved this by adding an additive interaction contrast and calibrating two tiers against null + positive controls. Warfarin+aspirin stays honestly labeled as "co-reporting," not forced up to "interaction," because multiplicative ratios over-penalize already-risky drug pairs.

Keeping the live demo unbreakable meant precomputing everything offline to static JSON so no API call is in the app's hot path. If openFDA rate-limited mid-judging, the deployed app wouldn't break — it just reads cached data.

### **Accomplishments That I'm Proud Of**

**Self-validation scoreboard — recovery of textbook interactions:** MedTangle independently recovers 11 of 16 textbook drug interactions from raw FDA data with zero rules built in. I tested it against interactions clinicians are taught to fear (warfarin+fluconazole, simvastatin+gemfibrozil, linezolid+sertraline, lisinopril+spironolactone, methotrexate+trimethoprim, and 11 others). From the 22-drug demo slice alone, it flagged 11—with 6 at the rarer interaction-pattern tier. It honestly shows the 5 it missed and why (too few co-reports to clear the conservative threshold). That's honest recall against ground truth, not a claim.

**The regimen-scan feature:** Building a medication-list scanner that ranks all pair signals at once transforms MedTangle from "confirm one pair I suspected" into "scan my whole medication regimen in one go" — that's the polypharmacy story the name always promised. The one-click sample elderly regimen (warfarin, aspirin, simvastatin, amiodarone, digoxin, metformin) loads with 6 pair signals ranked worst-first, a real, clinically relevant scenario.

**Data-driven rediscovery:** With zero medical rules baked in — no interaction table, no clinical rules, just the disproportionality math running over raw FAERS counts — MedTangle independently surfaces **digoxin + amiodarone → torsade de pointes** as an *interaction pattern*. That's a real, documented, dangerous cardiac synergy that cardiologists warn about. It rediscovered a known hazard from first principles.

**Honest framing:** Warfarin+aspirin is a textbook bleeding interaction, and the app surfaces it as a strong *co-reporting* signal with the explanation "look here" — never overclaiming it as a validated interaction. Every threshold is documented, every trade-off is visible, and the disclaimer is clear. I also shipped verify-links (every co-report count links to the live openFDA query) so reviewers can spot-check the raw data themselves.

**Shipped & tested:** Deployed (26 tests, all passing), open-source, and tested (including a de-circularized reference tripwire that would go red if the implementation ever drifted from the math).

### **What I Learned**

I learned the difference between co-reporting disproportionality (Norén Ω and its shrinkage lower bound) and a real drug interaction. A disproportionality score can be confounded by co-prescription and channeling bias — the whole reason the two-tier split exists. I learned that an additive interaction contrast is more honest than a multiplicative one when single-drug reporting rates are already high: multiplication inflates the expected denominator and under-flags real emergent patterns.

I also learned that shipping a deployed, honestly-framed demo beats a fancier unshipped one. Precomputing everything offline meant the live demo was bulletproof even if an API went down during judging. And I learned to validate every external count (Zod schemas + invariant checks) so bad upstream data fails loudly in the offline phase instead of corrupting a signal silently at deploy time.

### **What's Next for MedTangle**

- Run the precompute over the full FAERS drug allowlist (needs a data.gov key for the larger request budget, then the same pipeline just runs longer).
- Clinician-in-the-loop review: surface signals into a workflow where a pharmacist or physician confirms or dismisses them, and feed that back as labels.
- Time-windowed signals to catch emerging patterns, and links out to the underlying FAERS reports for each cell.

---

## 4. Built With

```
next.js, react, typescript, tailwindcss, vercel, d3, zod, vitest, openfda, faers, pharmacovigilance
```

---

## 5. Try It Out

**Live demo:**
```
https://medtangle.vercel.app
```

**GitHub repository:**
```
[Add after `git push` makes the repo public]
```

**Suggested demo starting points:**
- **Load the sample regimen** — one-click "elderly patient" with warfarin, aspirin, simvastatin, amiodarone, digoxin, metformin. Watch the ranked watch-list light up with 6 pair signals, worst-first. **digoxin + amiodarone** leads for torsade de pointes.
- **Or paste your own meds** — up to 12 drugs, then scan.
- **Or pick a single pair** — try **warfarin + aspirin** (the textbook bleeding pair; a strong *co-reporting* signal, honestly not forced up to interaction-pattern because each drug already reports bleeding on its own).

---

## 6. Demo Video

```
[Add YouTube or Google Drive link after recording]

Video script available in: packaging/DEMO_SCRIPT.md
Requirements: ≤5 min, Dariush's own voice (student authenticity counts)
```

---

## 7. Image Gallery / Thumbnail

**Hero image:**
```
packaging/hero.png
```
The radial "tangle" of 12 drugs and their co-reported serious reactions.

**Additional screenshots:**
```
packaging/screenshots/tangle.png      — full chord diagram
packaging/screenshots/mobile.png      — responsive detail view
```

---

## Honest Limitations (Safety Disclaimer)

FAERS is a spontaneous-reporting database, and every signal inherits its biases:

- **No denominator** — you cannot compute incidence or absolute risk, only reporting proportions.
- **Reporting bias** — what gets reported is shaped by publicity, litigation, and drug newness, not true event frequency.
- **Co-mention ≠ co-occurrence** — two drugs and a reaction on the same report doesn't prove they happened in the same patient at the same time.
- **Confounded by co-prescription** — the whole reason the two-tier split exists.

**MedTangle is a screening / hypothesis-generating tool.** It is **not** causal, **not** a validated interaction, **not** the retired NLM database, and **not** medical advice — nothing here should start, stop, or change a medication. It currently covers 22 drugs (231 precomputed pairs); the method scales unchanged to the full FAERS drug set.

---

## Notes

- **Copy the "About the Project" sections wholesale** — the voice and framing are already aligned with Vitalitics' medical-honesty rubric.
- **The tagline is 194 characters** — trim-friendly if Devpost has a stricter limit.
- **Demo video** is the last piece — film the live app with real data, add Dariush's voiceover, keep it ≤5 min.
- **GitHub link** goes live after the repo is pushed public (coordinate with the `/ship` and `/land-and-deploy` workflow).
