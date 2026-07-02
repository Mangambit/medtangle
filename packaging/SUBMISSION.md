# Devpost submission kit — MedTangle

**Hackathon:** Vitalitics™ 2026 · medtech × data-science
**Live app:** https://medtangle.vercel.app (22-drug atlas, 231 pairs, deployed, public, no login)

Everything below is paste-ready. Fill the Devpost form field by field.

---

## Project name
MedTangle

## Elevator pitch (tagline)
Scan your medication list and see which drug pairs are flagged as interaction signals in the FDA's adverse-event data, ranked worst-first — no medical advice, just a screening signal for your pharmacist.

---

## Inspiration

In January 2024 the National Library of Medicine retired its free RxNorm drug-interaction API. It was the endpoint everyone's weekend project quietly relied on, and one morning it was gone. The obvious move for a hackathon is to pretend it still exists or to hardcode a table someone else curated. I wanted to do the honest version instead: if the expert-curated database is gone, can you reconstruct a *signal* — not the database — from data the FDA already publishes?

You can. The FDA's FAERS system is a public firehose of spontaneous adverse-event reports (via the openFDA API, no key, no PHI). If drug A and drug B keep showing up together in reports of the same serious reaction, more often than each drug's own reporting rate would predict, that's a signal worth a human's attention. It is emphatically *not* the retired expert database — FAERS has no verification, no denominator, and heavy reporting bias. It's a screening lens. So I built the honest thing and labeled it honestly.

## What it does

**Primary — the regimen scanner:** Paste or load a list of your medications (up to 12) and MedTangle scans all pairs and returns a ranked, worst-first watch-list with a plain-language summary ("6 of your 6 medications form pairs with a signal — 2 carry the rarer interaction-pattern flag"). No medical advice — just a screening signal to bring to your pharmacist.

**Secondary — single-pair lookup:** Pick two drugs directly and inspect the signal in detail: the gauge, the two-tier breakdown, and every number (Ω₀.₂₅, co-report count, PRR). Includes a link to the raw openFDA data for that exact pair-and-reaction so you can verify the source.

**Design:** Radial chord diagram visualization showing all pairs in the current set; a per-pair readout with an inspectable breakdown; shareable URLs so a finding can be bookmarked or sent to your pharmacist.

**One sentence for a non-clinician:** Load your meds, see which pairs get flagged in the FDA's adverse-event data ranked by signal strength, share the result — a place to ask your pharmacist, not a diagnosis.

## The standout moment

**The regimen-scan climax:** Load the one-click sample elderly regimen (warfarin, aspirin, simvastatin, amiodarone, digoxin, metformin) and watch the ranked watch-list light up with 6 interaction-pair signals, worst-first. The top signal is **digoxin + amiodarone → torsade de pointes**, a real, documented, dangerous cardiac synergy. With zero medical rules baked in — just the disproportionality math running over raw FAERS counts — the tool rediscovered a known hazard from first principles. That's the polypharmacy story in one screen, and the demo.

**Does it actually work? (self-validation):** To prove the signal-from-data claim is honest, I tested MedTangle against 16 textbook drug–drug interactions that clinicians are taught to watch for (warfarin+fluconazole→INR rise, simvastatin+gemfibrozil→rhabdomyolysis, linezolid+sertraline→serotonin syndrome, lisinopril+spironolactone→hyperkalaemia, methotrexate+trimethoprim→pancytopenia, and 11 others). From the 22-drug demo slice alone, with zero interaction rules, MedTangle independently flagged **11 of the 16**—6 of them at the rarer interaction-pattern tier. The 5 it missed are shown honestly on the landing scoreboard: exact cases where that interaction had too few co-reports in the FDA data to clear the conservative threshold. It prefers a miss to a false alarm. That's recall against a ground-truth set, unspun.

## How I built it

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

## Honest limitations

FAERS is a spontaneous-reporting database, and every signal inherits its biases. I'd rather say this plainly than have a judge catch it:

- **No denominator** — you cannot compute incidence or absolute risk, only reporting proportions.
- **Reporting bias** — what gets reported is shaped by publicity, litigation, and drug newness, not true event frequency.
- **Co-mention ≠ co-occurrence** — two drugs and a reaction on the same report doesn't prove they happened in the same patient at the same time.
- **Confounded by co-prescription** — the whole reason the two-tier split exists.

So: this is a **screening / hypothesis-generating tool.** It is **not** causal, **not** a validated interaction, **not** the retired NLM database, and **not** medical advice — nothing here should start, stop, or change a medication. It currently covers 22 drugs (231 precomputed pairs); the method scales unchanged to the full FAERS drug set.

## What's next

- Run the precompute over the full FAERS drug allowlist (needs a data.gov key for the larger request budget, then the same pipeline just runs longer).
- Clinician-in-the-loop review: surface signals into a workflow where a pharmacist or physician confirms or dismisses them, and feed that back as labels.
- Time-windowed signals to catch emerging patterns, and links out to the underlying FAERS reports for each cell.

## Try it

**Live:** https://medtangle.vercel.app

**Suggested starting points:**
- **Load the sample regimen** — one-click "elderly patient" with warfarin, aspirin, simvastatin, amiodarone, digoxin, metformin. Watch the ranked watch-list light up with 6 pair signals, worst-first. **digoxin + amiodarone** leads the list for torsade de pointes.
- **Or paste your own meds** — up to 12 drugs, then scan.
- **Or pick a single pair** — try **warfarin + aspirin** (the textbook bleeding pair; a strong *co-reporting* signal, honestly not forced up to interaction-pattern because each drug already reports bleeding on its own).

## Built with
`next.js` `react` `typescript` `tailwindcss` `vercel` `d3` `zod` `vitest` `openfda` `faers` `pharmacovigilance`
