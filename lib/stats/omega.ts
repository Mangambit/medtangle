/**
 * lib/stats/omega.ts
 *
 * The load-bearing statistics for MedTangle's signal detection. Pure
 * functions only — no I/O, no network, no mutation of inputs.
 *
 * ---------------------------------------------------------------------
 * WHAT THIS MODULE COMPUTES AND WHY THERE ARE THREE DIFFERENT STATISTICS
 * ---------------------------------------------------------------------
 *
 * MedTangle reports several distinct signals per (drug pair, reaction)
 * cell, and they answer different questions. Two are DISPROPORTIONALITY /
 * co-reporting screens (Omega family, PRR); one is a MULTIPLICATIVE
 * interaction contrast (interactionRatio); one is an ADDITIVE interaction
 * contrast (interactionExcess). Keeping them separate is deliberate — a
 * co-reporting spike is NOT the same thing as a drug interaction, and this
 * module never conflates the two.
 *
 * 1. Crude Bayesian-shrinkage score (Omega / Omega_0.025), from Norén et
 *    al., Stat Med 2008 (the "shrinkage log-likelihood ratio" family used
 *    in WHO/Uppsala Monitoring Centre pharmacovigilance). This compares
 *    the observed co-report count `nABR` against the count you'd expect
 *    if reaction R were reported independently of the (A,B) pair being
 *    reported together at all, i.e. E = nAB * nR / N.
 *
 *    LIMITATION: this crude baseline is CONFOUNDED by co-prescription
 *    itself. If drug A and drug B are frequently prescribed together
 *    *because* patients who need both tend to be sicker (e.g. more renal
 *    or hepatic impairment), reaction R will look disproportionately
 *    common with the pair even with zero pharmacological interaction.
 *    Omega/Omega_0.025 measures "is R over-represented given this pair
 *    appears together at all" — it is a co-reporting screening signal, not
 *    proof of interaction.
 *
 * 2. Multiplicative interaction ratio, which instead compares the observed
 *    co-report rate P(R | A and B) against what independent single-drug
 *    risks would predict on a MULTIPLICATIVE scale:
 *    P(R|A) * P(R|B) / P(R).
 *
 *    LIMITATION: the multiplicative scale OVER-PENALIZES pairs where one or
 *    both drugs already have a high individual reaction rate. When P(R|A)
 *    and P(R|B) are large, their product (divided by the small background
 *    P(R)) inflates the "expected" denominator, so a real excess in the
 *    pair can still yield a ratio below 1. This is exactly what happens for
 *    warfarin + aspirin -> haemorrhage: each drug alone already reports
 *    bleeding often, so the multiplicative ratio (~0.38) UNDER-flags a
 *    genuine, clinically documented bleeding interaction.
 *
 * 3. Additive interaction excess (RERI-style), which compares the observed
 *    co-report rate against what independent single-drug rates predict on
 *    an ADDITIVE scale:  P(R|A,B) - (P(R|A) + P(R|B) - P(R)).
 *
 *    Because it is additive, it does NOT over-penalize drugs whose
 *    individual reaction rates are already high — the single-drug rates are
 *    subtracted, not multiplied — so it is the more appropriate contrast
 *    for co-prescribed high-baseline drugs. > 0 means the pair co-reports R
 *    in EXCESS of the additive single-drug expectation (super-additive);
 *    <= 0 means at or below it. See interactionExcess() for the full note on
 *    why this correctly handles warfarin + aspirin where interactionRatio
 *    does not, and how it stays finite in the pure-emergent case.
 *
 * All numbers are computed for every cell so a human reviewer (Phase 1) can
 * evaluate each against null controls (T2) and known positive controls (T3)
 * before any is presented downstream. Neither statistic should be shown to
 * an end user as a measure of clinical "risk" — these are properties of a
 * spontaneous-reporting database, not of causation or incidence.
 * ---------------------------------------------------------------------
 */

import type { ReactionSignal, SignalTier } from "../schema";

/**
 * Omega_0.025 cut used as the co-reporting significance gate, in log2 units.
 * Calibrated value = log2(2) = 1.0 (a ~2x over-representation floor on the
 * point estimate before the lower bound is even considered).
 *
 * WHY NOT 0? The textbook convention is "Omega_0.025 > 0", i.e. the lower
 * credibility bound of the disproportionality score excludes "no
 * over-representation". But MedTangle screens MANY (pair, reaction) cells at
 * once, so a raw-0 cut invites multiple-comparisons false positives: cells
 * whose lower bound only barely clears 0 are the least reliable.
 *
 * WHY 1.0 (was log2(1.5) ≈ 0.585 pre-calibration)? Phase-1 calibration against
 * the control panel (see lib/data/signals.json, 66 demo pairs / 411 cells):
 * the benign-pair NOISE — the sick-patient background reactions that survive
 * on every polypharmacy pair — clusters at Omega_0.025 ≈ 0.4-1.6, so a 0.585
 * cut let almost all of it through (co-reporting was near-universal: only
 * ~9% of cells were "none"). Meanwhile the genuine positive-control signals
 * sit FAR above 1.0: warfarin+aspirin INR-increased = 5.54, GI-haemorrhage =
 * 3.35; digoxin+amiodarone torsade = 4.76, QT-prolonged = 3.52; tramadol+
 * sertraline serotonin-syndrome = 4.05. Raising the cut to 1.0 turns the
 * co-reporting tier back into a real screen — it clears the low-Omega benign
 * noise while every famous positive control remains comfortably above it — and
 * roughly doubles the "none" fraction without touching any known signal.
 *
 * This is a screening threshold calibrated on a SMALL control panel; it is
 * tunable and deliberately conservative. The tool is a screening AID for
 * human Phase-1 review, not a validated interaction detector.
 */
export const OMEGA_THRESHOLD = Math.log2(2);

/**
 * Minimum number of co-occurring reports (nABR) required before a cell is
 * eligible to be flagged as a signal, INDEPENDENT of the Omega_0.025 gate.
 *
 * WHY 5 (AND WHY THE OLD 3 WAS INERT): with the Norén et al. shrinkage
 * constants (3.3 and 2), Omega_0.025 > 0 is mathematically impossible for
 * nABR in {0,1,2}. So the old floor of 3, combined with an "omega025 > 0"
 * gate, added NO independent constraint — every cell that could pass the
 * statistical gate already had nABR >= 3. A value of 5 is a REAL volume
 * floor: it is a standard minimum-case count in pharmacovigilance
 * signal-of-disproportionate-reporting practice (small-count cells are
 * volatile and channeling-prone), and 3 and 4 co-reports can now clear the
 * statistical gate yet still be rejected for insufficient volume. Tunable.
 */
export const MIN_COREPORTS = 5;

/**
 * Additive-excess tolerance: interactionExcess must EXCEED this (not merely
 * clear 0) to earn the "interactionPattern" tier on top of a co-reporting
 * signal. Calibrated value = 0.015 (1.5 percentage points of excess
 * co-reporting rate on the additive scale).
 *
 * WHY NOT 0 (the pre-calibration default)? A tolerance of 0 makes the SIGN of
 * a near-zero additive number the gate — which for the confounded background
 * reactions is pure noise. In the precomputed distribution that put 178/411
 * cells (43%) into "interactionPattern", including benign null-control cells
 * whose additive excess was a +0.006/+0.008 coin-flip (e.g. atorvastatin+
 * metformin FALL/CONFUSIONAL STATE). The interaction tier must be RARE and
 * CONSERVATIVE, firing only for genuinely super-additive specific reactions.
 *
 * WHY 0.015 specifically? Chosen from the INT_add distribution of the
 * MECHANISM-SPECIFIC reactions (after the SERIOUS_REACTIONS curation in
 * lib/drugs.ts drops the non-specific background PTs). It is the operating
 * point that (a) drops the interactionPattern rate from 43% to ~10% of all
 * cells (~20% of the curated cells), concentrated on clinically-coherent
 * pairs; (b) yields ZERO interactionPattern cells on all three benign
 * controls (atorvastatin+metformin, sertraline+metformin, atorvastatin+
 * sertraline); yet (c) KEEPS the canonical digoxin+amiodarone conduction
 * synergy intact as interactionPattern — torsade de pointes (INT_add +0.027),
 * QT prolongation (+0.018) and hypokalaemia (+0.021) all clear 0.015 — and
 * keeps statin+amiodarone (hyponatraemia +0.206) and the NSAID+anticoagulant
 * nephrotoxicity/GI-bleed cells.
 *
 * HONEST LIMITATION at this tolerance: some real-but-weakly-super-additive
 * interactions fall just under it and land as strong "coReporting" rather than
 * "interactionPattern" — notably tramadol+sertraline serotonin syndrome, whose
 * additive excess is only +0.0053 (its Omega_0.025 of 4.05 still makes it an
 * unmistakable co-reporting signal). This is the deliberate trade: at a
 * tolerance low enough to capture it (~0.005) the interactionPattern rate
 * climbs back to ~38% and benign noise leaks in. Over-flagging is the failure
 * mode being fixed, so the conservative tolerance is preferred and the weaker
 * real signals are surfaced one tier down rather than forced up.
 *
 * Calibrated on a SMALL control panel; tunable. Screening aid, not a validated
 * detector.
 */
export const INT_ADD_TOL = 0.015;

/**
 * The raw FAERS report counts needed to compute a full ReactionSignal for
 * one (drug pair, reaction) cell. All counts are non-negative integers;
 * N is the whole-database denominator.
 */
export interface SignalCells {
  /** Total reports in the FAERS database. */
  N: number;
  /** Reports mentioning drug A (any reaction). */
  nA: number;
  /** Reports mentioning drug B (any reaction). */
  nB: number;
  /** Reports mentioning drug A AND drug B (any reaction). */
  nAB: number;
  /** Reports mentioning reaction R (any drug). */
  nR: number;
  /** Reports mentioning drug A AND reaction R. */
  nAR: number;
  /** Reports mentioning drug B AND reaction R. */
  nBR: number;
  /** Reports mentioning drug A AND drug B AND reaction R. */
  nABR: number;
}

/**
 * Crude expected co-report count under the null hypothesis that reaction R
 * is independent of the pair (A,B) being reported together.
 *
 * E = nAB * nR / N
 *
 * LIMITATION: this is the "background rate" baseline, not an interaction
 * baseline — see the module doc comment above. It is confounded by
 * co-prescription patterns.
 */
export function expectedCrude(nAB: number, nR: number, N: number): number {
  return (nAB * nR) / N;
}

/**
 * Omega: the Bayesian-shrinkage log2 disproportionality score
 * (Norén et al., Stat Med 2008).
 *
 * Omega = log2( (nABR + 0.5) / (expected + 0.5) )
 *
 * The `+ 0.5` continuity-correction terms are the shrinkage component:
 * they pull small/zero counts toward 0 (no signal) rather than producing
 * extreme or undefined values (e.g. log(0)), which is what makes this
 * statistic stable for rare cells. Larger Omega => stronger
 * over-representation of nABR versus the crude expected count.
 *
 * LIMITATION: a disproportionality/co-reporting measure, not an interaction
 * measure — see the module doc comment.
 */
export function omega(nABR: number, expected: number): number {
  return Math.log2((nABR + 0.5) / (expected + 0.5));
}

/**
 * Omega_0.025: log2 observed/expected with a 0.5 continuity correction and
 * Norén's analytic 2.5% lower-bound approximation (Norén et al., Stat Med
 * 2008). It approximates the value such that there is ~2.5% posterior
 * probability the true Omega lies below it — NOT a full Bayesian posterior;
 * it is the published closed-form approximation, deliberately, so this stays
 * a pure, dependency-free function.
 *
 * Omega_0.025 = Omega - 3.3*(nABR + 0.5)^(-1/2) - 2*(nABR + 0.5)^(-1)
 *
 * Using the *lower* bound (rather than the point estimate Omega) as the
 * signal threshold is a deliberate conservatism: it penalizes cells with
 * small nABR (high uncertainty) more than cells with large nABR, so a
 * handful of coincidental co-reports won't clear the bar the way they could
 * with the point estimate alone.
 *
 * LIMITATION: still a co-reporting/disproportionality bound, not evidence of
 * a pharmacological interaction (see module doc comment).
 */
export function omega025(nABR: number, expected: number): number {
  const omegaPoint = omega(nABR, expected);
  const n = nABR + 0.5;
  return omegaPoint - 3.3 * n ** -0.5 - 2 * n ** -1;
}

/**
 * Proportional Reporting Ratio (PRR) for the drug-pair-as-exposure 2x2
 * contingency table, comparing reports of reaction R among pair-AB reports
 * vs. reports of reaction R among all *other* (non-AB) reports.
 *
 * The classic pharmacovigilance 2x2 table is:
 *
 *              reaction R      not R
 *   exposed (AB)   a=nABR        b=nAB-nABR
 *   not exposed    c=nR-nABR     d=N-nAB-(nR-nABR)
 *
 *   PRR = [a / (a+b)] / [c / (c+d)]
 *
 * PRR > 1 means reaction R is reported proportionally more often among
 * AB-exposed reports than among all other reports.
 *
 * RETURNS null (not a number) for degenerate tables — these are external
 * openFDA counts and must be validated at the boundary rather than allowed
 * to produce NaN/Infinity silently:
 *   - nAB <= 0     => no exposed reports at all (a+b = 0), rate undefined.
 *   - (N - nAB) <= 0 => no unexposed reports (c+d = 0), rate undefined.
 *   - c = (nR - nABR) <= 0 => zero unexposed-with-R reports, so the
 *     unexposed rate is 0 and PRR would be +Infinity; report null instead.
 *
 * DOC NOTE (stability convention): the standard signal-of-disproportionate-
 * reporting rule of thumb is to trust a PRR only when a = nABR >= 3 AND the
 * 2x2 chi-square (Yates-corrected) exceeds 4. This module returns the raw
 * PRR (or null) and leaves that a>=3 && chi2>4 gating to the caller /
 * Phase-1 review; it is documented here so the convention is not lost.
 *
 * LIMITATION: like the crude Omega baseline, PRR is confounded by
 * co-prescription and channeling bias — a screening statistic, not evidence
 * of interaction.
 */
export function prr(
  nABR: number,
  nAB: number,
  nR: number,
  N: number,
): number | null {
  const c = nR - nABR;
  if (nAB <= 0 || N - nAB <= 0 || c <= 0) {
    return null;
  }
  const a = nABR;
  const b = nAB - nABR;
  const d = N - nAB - c;
  const exposedRate = a / (a + b);
  const unexposedRate = c / (c + d);
  return exposedRate / unexposedRate;
}

/**
 * Multiplicative interaction ratio: observed co-report rate of reaction R
 * among pair-AB reports, divided by the rate predicted if A and B
 * contributed independently on a MULTIPLICATIVE scale to R's background rate.
 *
 * interactionRatio = P(R|A,B) / [ P(R|A) * P(R|B) / P(R) ]
 *
 * A ratio near 1 means the pair's reaction rate is well explained by each
 * drug's individual rate acting independently; far above 1 looks
 * synergistic; far below 1 looks sub-additive.
 *
 * RETURNS null for degenerate inputs (external data, validate don't corrupt):
 *   - pR <= 0            => background rate zero, expectation undefined.
 *   - pR_A * pR_B <= 0   => at least one single-drug rate is 0, so the
 *     multiplicative expectation is 0 and the ratio would be +Infinity.
 *
 * IMPORTANT — pure-emergent case: when pR_A = 0 AND pR_B = 0 but pR_AB > 0
 * (neither drug alone co-reports R, yet the PAIR does), the multiplicative
 * expectation is exactly 0, so this ratio is genuinely undefined and would
 * blow up to +Infinity. We return null here rather than +Infinity. That
 * emergent-only pattern IS captured correctly by interactionExcess instead,
 * where it evaluates to a finite, positive value (see interactionExcess).
 *
 * LIMITATION: over-penalizes high-baseline drugs (multiplicative scale) —
 * see the module doc comment; interactionExcess is the additive complement.
 */
export function interactionRatio(
  pR_AB: number,
  pR_A: number,
  pR_B: number,
  pR: number,
): number | null {
  if (pR <= 0 || pR_A * pR_B <= 0) {
    return null;
  }
  const independenceExpectation = (pR_A * pR_B) / pR;
  return pR_AB / independenceExpectation;
}

/**
 * Additive interaction excess (RERI-style, on the reporting-rate scale):
 *
 *   interactionExcess = P(R|A,B) - ( P(R|A) + P(R|B) - P(R) )
 *
 * The subtracted term is the additive-independence expectation for the
 * pair's reaction rate: each drug's individual excess over background,
 * summed onto background. A value:
 *   > 0  => super-additive: the pair co-reports R MORE than the sum of the
 *           two single-drug excesses predicts (excess co-reporting).
 *   ~ 0  => additive: fully explained by the two single-drug rates.
 *   < 0  => sub-additive: less than the additive prediction.
 *
 * WHY ADDITIVE MATTERS (warfarin + aspirin): because the single-drug rates
 * are SUBTRACTED (not multiplied), a high individual reaction rate does not
 * inflate the expectation the way it does for interactionRatio. This is why
 * the additive contrast correctly handles pairs of already-risky,
 * commonly-co-prescribed drugs where the multiplicative interactionRatio
 * (0.38 for warfarin+aspirin) UNDER-flags a genuine bleeding interaction.
 *
 * PURE-EMERGENT CASE (finite here, unlike interactionRatio): if pR_A = 0 and
 * pR_B = 0 but pR_AB > 0, this reduces to pR_AB - (0 + 0 - pR) = pR_AB + pR,
 * which is finite and strictly positive — exactly the "emergent" signal we
 * want to keep, and the reason interactionRatio's +Infinity there is
 * represented as null while this stays well-defined.
 *
 * LIMITATION: an additive-scale reporting contrast on spontaneous-report
 * proportions — a screening heuristic, not a formal RERI on incidence and
 * not evidence of causation.
 */
export function interactionExcess(
  pR_AB: number,
  pR_A: number,
  pR_B: number,
  pR: number,
): number {
  return pR_AB - (pR_A + pR_B - pR);
}

/**
 * Human-readable label for a signal tier, for UI/logging. Deliberately never
 * calls a "coReporting" tier an "interaction" — co-reporting is a
 * disproportionality pattern, not a demonstrated drug interaction.
 */
export function tierLabel(tier: SignalTier): string {
  switch (tier) {
    case "none":
      return "No signal";
    case "coReporting":
      return "Co-reporting signal";
    case "interactionPattern":
      return "Interaction-pattern signal";
  }
}

/** Guards that a raw SignalCells object from openFDA is internally consistent. */
function assertValidCells(reaction: string, cells: SignalCells): void {
  const { N, nA, nB, nAB, nR, nAR, nBR, nABR } = cells;
  const problems: string[] = [];

  for (const [name, value] of Object.entries(cells)) {
    if (!Number.isFinite(value) || value < 0) {
      problems.push(`${name}=${value} (must be a finite non-negative number)`);
    }
  }
  if (nABR > nAB) problems.push(`nABR (${nABR}) > nAB (${nAB})`);
  if (nABR > nR) problems.push(`nABR (${nABR}) > nR (${nR})`);
  if (nAB > N) problems.push(`nAB (${nAB}) > N (${N})`);
  if (nR > N) problems.push(`nR (${nR}) > N (${N})`);
  if (nA > N) problems.push(`nA (${nA}) > N (${N})`);
  if (nB > N) problems.push(`nB (${nB}) > N (${N})`);
  if (nAR > nA) problems.push(`nAR (${nAR}) > nA (${nA})`);
  if (nBR > nB) problems.push(`nBR (${nBR}) > nB (${nB})`);

  if (problems.length > 0) {
    throw new Error(
      `Invalid SignalCells for reaction "${reaction}": ${problems.join("; ")}. ` +
        `Bad upstream openFDA data must fail loudly in the offline precompute, ` +
        `not silently corrupt the signal.`,
    );
  }
}

/**
 * Classifies a cell into a two-tier signal category from its Omega_0.025
 * disproportionality bound, its raw co-report volume, and its additive
 * interaction excess:
 *
 *   "none"               : omega025 <= OMEGA_THRESHOLD OR nABR < MIN_COREPORTS.
 *   "coReporting"        : omega025 > OMEGA_THRESHOLD AND nABR >= MIN_COREPORTS.
 *                          A disproportionality / co-reporting signal —
 *                          NEVER call this an "interaction".
 *   "interactionPattern" : coReporting AND interactionExcess > INT_ADD_TOL.
 *                          Earns the interaction-pattern label because the
 *                          pair exceeds the ADDITIVE single-drug expectation by
 *                          a MEANINGFUL margin (INT_ADD_TOL = 0.015, not merely
 *                          the sign of a near-zero number), so a coincidental
 *                          +0.00x co-reporting wobble on a confounded
 *                          background reaction does NOT reach this tier. This
 *                          is deliberately the RARE, conservative tier — see
 *                          INT_ADD_TOL for the empirical calibration and its
 *                          honest trade-offs.
 *
 * Uses omega025 and interactionExcess, both of which are always finite, so a
 * null prr / interactionRatio never affects tier assignment.
 */
export function classifyTier(
  omega025Value: number,
  nABR: number,
  interactionExcessValue: number,
): SignalTier {
  const isCoReporting = omega025Value > OMEGA_THRESHOLD && nABR >= MIN_COREPORTS;
  if (!isCoReporting) {
    return "none";
  }
  return interactionExcessValue > INT_ADD_TOL ? "interactionPattern" : "coReporting";
}

/**
 * Computes the full ReactionSignal (all derived statistics) from raw
 * SignalCells for one (drug pair, reaction) cell.
 *
 * Boundary validation runs first: bad upstream openFDA counts (e.g.
 * nABR > nAB) throw a clear Error so the offline precompute fails loudly
 * rather than emitting a corrupt signal.
 *
 * The cell is then classified into a `tier` (see classifyTier):
 *   - "none": below the significance cut or the volume floor.
 *   - "coReporting": a disproportionality/co-reporting signal (NOT an
 *     interaction).
 *   - "interactionPattern": co-reporting AND super-additive on the additive
 *     interaction-excess scale.
 *
 * `isSignal` is kept for backward compatibility and is simply
 * (tier !== "none"). `prr` and `interactionRatio` may be null for degenerate
 * cells; tier logic does not depend on them (it uses omega025 +
 * interactionExcess, which stay finite), so nulls never break classification.
 */
export function computeReactionSignal(
  reaction: string,
  cells: SignalCells,
): ReactionSignal {
  assertValidCells(reaction, cells);

  const { N, nA, nB, nAB, nR, nAR, nBR, nABR } = cells;

  const expected = expectedCrude(nAB, nR, N);
  const omegaValue = omega(nABR, expected);
  const omega025Value = omega025(nABR, expected);
  const prrValue = prr(nABR, nAB, nR, N);

  const pR_AB = nAB > 0 ? nABR / nAB : 0;
  const pR_A = nA > 0 ? nAR / nA : 0;
  const pR_B = nB > 0 ? nBR / nB : 0;
  const pR = N > 0 ? nR / N : 0;
  const interactionRatioValue = interactionRatio(pR_AB, pR_A, pR_B, pR);
  const interactionExcessValue = interactionExcess(pR_AB, pR_A, pR_B, pR);

  const tier = classifyTier(omega025Value, nABR, interactionExcessValue);
  const isSignal = tier !== "none";

  return {
    reaction,
    nABR,
    nA,
    nB,
    nAB,
    nR,
    N,
    omega: omegaValue,
    omega025: omega025Value,
    prr: prrValue,
    interactionRatio: interactionRatioValue,
    interactionExcess: interactionExcessValue,
    tier,
    isSignal,
  };
}
