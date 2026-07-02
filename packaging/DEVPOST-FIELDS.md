# MedTangle — Devpost Submission Fields

**Paste-ready field-by-field submission sheet for Vitalitics™ 2026.**

---

## 1. Project Name

```
MedTangle
```

---

## 2. Tagline / Elevator Pitch

**Character count: 194 / 200 limit**

```
A second look at drug-combination safety, reconstructed from the FDA's own public adverse-event reports: pick two drugs and see which serious reactions get reported with that pair more than chance predicts.
```

---

## 3. About the Project

### **Inspiration**

In January 2024 the National Library of Medicine retired its free RxNorm drug-interaction API. It was the endpoint everyone's weekend project quietly relied on, and one morning it was gone. The obvious move for a hackathon is to pretend it still exists or to hardcode a table someone else curated. I wanted to do the honest version instead: if the expert-curated database is gone, can you reconstruct a *signal* — not the database — from data the FDA already publishes?

You can. The FDA's FAERS system is a public firehose of spontaneous adverse-event reports (via the openFDA API, no key, no PHI). If drug A and drug B keep showing up together in reports of the same serious reaction, more often than each drug's own reporting rate would predict, that's a signal worth a human's attention. It is emphatically *not* the retired expert database — FAERS has no verification, no denominator, and heavy reporting bias. It's a screening lens. So I built the honest thing and labeled it honestly.

### **What It Does**

You pick two drugs. MedTangle surfaces which serious reactions that pair is co-reported with more than chance predicts, and it splits every finding into two honest tiers:

- **Co-reporting signal** — the reaction is over-represented for this pair (a disproportionality signal). This is confounded by co-prescription: sicker patients get more drugs and have more events, so this tier says "look here," not "this is an interaction."
- **Interaction pattern** — the rarer, stronger flag. The pair co-reports the reaction *in excess of what each drug shows on its own*. This tier is deliberate and conservative; most findings never reach it.

The whole thing is visualized as a radial "tangle" — a chord diagram where every thread is a drug pair that lights up with a co-reported serious reaction — plus a per-pair readout with a signal gauge and an inspectable "why this tier" breakdown (Ω₀.₂₅, co-report count, PRR). No black box: every number that drives a tier is on screen.

### **How I Built It**

- **Frontend / deploy:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, on Vercel. D3 (`d3-chord`, `d3-scale`, `d3-shape`) drives the tangle.
- **Data:** openFDA drug/event (FAERS) — public, no PHI, no API key required. Queries hit only `patient.drug.openfda.generic_name` and `patient.reaction.reactionmeddrapt.exact`; all cell counts are conjunctive (drug A AND drug B AND reaction R).
- **The statistics** (all in one pure, dependency-free module):
  - **Norén Ω / Ω₀.₂₅** — a Bayesian-shrinkage log2 disproportionality score with a 0.5 continuity correction, using Norén et al.'s closed-form 2.5% lower-bound approximation. The *lower bound*, not the point estimate, is the gate — so a handful of coincidental co-reports can't clear the bar.
  - **PRR** — the classic pharmacovigilance proportional reporting ratio, returned as `null` (never NaN/Infinity) for degenerate 2×2 tables.
  - **Additive interaction excess** — a RERI-style contrast, P(R|A,B) − (P(R|A) + P(R|B) − P(R)). This is what makes the interaction-pattern tier honest: because single-drug rates are *subtracted* not multiplied, it doesn't over-penalize already-risky co-prescribed drugs the way a multiplicative ratio does.
  - **Two-tier classifier** gating on Ω₀.₂₅ > log2(2), a real co-report volume floor (≥ 5), and additive excess > 0.015 — every threshold calibrated on null controls and known positive controls, with the trade-offs documented in code.
- **Boundaries:** every openFDA count is validated (Zod schemas + explicit invariant checks) so bad upstream data fails loudly in the offline precompute instead of silently corrupting a signal.
- **Tests:** 26 tests in the stats module, including a de-circularized reference tripwire — it reproduces reference numbers computed independently in Python from the same hard-coded FAERS cells, so if the implementation ever drifts from the agreed math, a test goes red. Plus null-control and positive-control regression tests pinned to the calibrated thresholds.
- **Demo-safe by design:** a precompute pipeline hits openFDA offline and bakes every result to a static, schema-valid `signals.json`. The deployed app reads that JSON — it makes **no live API call in the hot path**, so the demo cannot break because a public API rate-limited or went down mid-judging.

### **Challenges I Ran Into**

The NLM drug-interaction API was retired, so I had to reconstruct a *signal* from FAERS instead of using a curated database. FAERS is heavily confounded by co-prescription — a naive disproportionality score flags almost everything (sicker patients get more drugs and more events). I solved this by adding an additive interaction contrast and calibrating two tiers against null + positive controls. Warfarin+aspirin stays honestly labeled as "co-reporting," not forced up to "interaction," because multiplicative ratios over-penalize already-risky drug pairs.

Keeping the live demo unbreakable meant precomputing everything offline to static JSON so no API call is in the app's hot path. If openFDA rate-limited mid-judging, the deployed app wouldn't break — it just reads cached data.

### **Accomplishments That I'm Proud Of**

With zero medical rules baked in — no interaction table, no clinical rules, just the disproportionality math running over raw FAERS counts — MedTangle independently surfaces **digoxin + amiodarone → torsade de pointes** as an *interaction pattern*. That's a real, documented, dangerous cardiac synergy that cardiologists warn about. The tool found it from the reporting data alone, and the same pair also lights up QT prolongation and hypokalaemia, exactly the mechanism you'd expect. It rediscovered a known hazard from first principles.

I'm also proud that I deployed an honestly-framed tool. Warfarin+aspirin is a textbook bleeding interaction, and the app surfaces it as a strong *co-reporting* signal with the explanation "look here" — never overclaiming it as a validated interaction. Every threshold is documented, every trade-off is visible, and the disclaimer is clear: this is a screening lens, not medical advice.

I shipped it deployed (26 tests, all passing), open-source, and tested (including a de-circularized reference tripwire that would go red if the implementation ever drifted from the math).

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

**Suggested demo pairs:**
- **digoxin + amiodarone** → torsade de pointes lights up as an *interaction pattern* (the moment the tool rediscovered a real, famous cardiac hazard from raw data).
- **warfarin + aspirin** → the textbook bleeding pair; a strong *co-reporting* signal, honestly not forced up to interaction-pattern because each drug already reports bleeding on its own.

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

**MedTangle is a screening / hypothesis-generating tool.** It is **not** causal, **not** a validated interaction, **not** the retired NLM database, and **not** medical advice — nothing here should start, stop, or change a medication. It runs on a curated 12-drug demo set (66 pairs) today; the method scales unchanged to the full FAERS drug set.

---

## Notes

- **Copy the "About the Project" sections wholesale** — the voice and framing are already aligned with Vitalitics' medical-honesty rubric.
- **The tagline is 194 characters** — trim-friendly if Devpost has a stricter limit.
- **Demo video** is the last piece — film the live app with real data, add Dariush's voiceover, keep it ≤5 min.
- **GitHub link** goes live after the repo is pushed public (coordinate with the `/ship` and `/land-and-deploy` workflow).
