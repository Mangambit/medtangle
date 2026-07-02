/**
 * lib/schema.ts
 *
 * Canonical zod (v4) schemas + inferred TypeScript types for MedTangle's
 * signal-detection pipeline.
 *
 * MedTangle mines FDA FAERS adverse-event reports (via openFDA) to surface
 * *statistical signals* that a drug PAIR is co-reported with a serious
 * reaction more than expected. This is a data-driven second look, NOT a
 * validated drug interaction and NOT medical advice.
 *
 * Assumption (zod v4 API): this project pins "zod": "^4.4.3" in package.json.
 * The v4 API used below (z.object/z.string/z.number/z.array/z.boolean/
 * z.enum/z.nullable/z.infer) is stable across the zod v3 -> v4 migration for
 * these primitives, so this file works whether the resolved version is the
 * "zod/v4" classic export or the new top-level v4 default export. No
 * v4-only syntax (e.g. z.interface, top-level string formats like
 * z.email()) is relied upon, to stay maximally portable across the ^4.4.3
 * range until node_modules is installed and this can be verified against
 * the real package.
 */

import { z } from "zod";

/**
 * Metadata for a single drug tracked by MedTangle.
 *
 * - `rxcui`: RxNorm concept unique identifier, when resolved via RxNav.
 *   NOTE: rxcui is NEVER queryable against openFDA directly (see
 *   lib/openfda.ts) — it is carried here purely for cross-referencing /
 *   display / future linkage, not as a FAERS query key.
 * - `generic`: the canonical lowercase generic name used as the literal
 *   value in openFDA `patient.drug.openfda.generic_name` queries.
 * - `display`: Title Case name for UI rendering.
 */
export const DrugMetaSchema = z.object({
  rxcui: z.string().nullable(),
  generic: z.string().min(1),
  display: z.string().min(1),
});
export type DrugMeta = z.infer<typeof DrugMetaSchema>;

/**
 * Two-tier classification of a (drug pair, reaction) cell — see
 * lib/stats/omega.ts classifyTier() for the exact rule. Ordered from weakest
 * to strongest:
 *   - "none": below the Omega_0.025 significance cut OR below the co-report
 *     volume floor. Not a signal.
 *   - "coReporting": a disproportionality / co-reporting signal. Deliberately
 *     NOT called an "interaction" — it only says R is over-represented with
 *     this co-reported pair, which is confounded by co-prescription.
 *   - "interactionPattern": co-reporting AND super-additive on the additive
 *     interaction-excess scale — earns the interaction-pattern label.
 */
export const SignalTierSchema = z.enum(["none", "coReporting", "interactionPattern"]);
export type SignalTier = z.infer<typeof SignalTierSchema>;

/**
 * The statistical signal computed for one (drug pair, reaction) cell.
 *
 * All `n*` fields are raw FAERS report counts (2x2-style contingency cells)
 * pulled from openFDA counts, and `omega`/`omega025`/`prr`/`interactionRatio`/
 * `interactionExcess` are derived statistics — see lib/stats/omega.ts for
 * exact definitions and limitations. These numbers describe *reporting*
 * patterns in a spontaneous adverse-event database, not clinical risk.
 *
 * `prr` and `interactionRatio` are NULLABLE: they are undefined for degenerate
 * contingency tables (e.g. zero unexposed-with-R reports, or a zero
 * single-drug rate) and are reported as null rather than NaN/Infinity. The
 * `tier`/`isSignal` decision never depends on them — it uses omega025 and
 * interactionExcess, both of which are always finite.
 */
export const ReactionSignalSchema = z.object({
  /** MedDRA preferred term, openFDA exact casing (e.g. "HAEMORRHAGE"). */
  reaction: z.string().min(1),
  /** Reports mentioning drug A AND drug B AND this reaction. */
  nABR: z.number().int().nonnegative(),
  /** Reports mentioning drug A (any reaction). */
  nA: z.number().int().nonnegative(),
  /** Reports mentioning drug B (any reaction). */
  nB: z.number().int().nonnegative(),
  /** Reports mentioning drug A AND drug B (any reaction). */
  nAB: z.number().int().nonnegative(),
  /** Reports mentioning this reaction (any drug). */
  nR: z.number().int().nonnegative(),
  /** Total reports in the FAERS database (denominator). */
  N: z.number().int().nonnegative(),
  /** Crude Bayesian-shrinkage log2 disproportionality score (Omega). */
  omega: z.number(),
  /** Lower 2.5% credibility bound of Omega (Omega_0.025). */
  omega025: z.number(),
  /** Proportional reporting ratio for this cell, or null for a degenerate 2x2 table. */
  prr: z.number().nullable(),
  /**
   * Observed co-reporting rate vs. MULTIPLICATIVE single-drug expectation, or
   * null when undefined (e.g. a zero single-drug rate / pure-emergent case).
   */
  interactionRatio: z.number().nullable(),
  /**
   * Observed co-reporting rate minus the ADDITIVE single-drug expectation
   * (RERI-style). > 0 = super-additive excess co-reporting. Always finite.
   */
  interactionExcess: z.number(),
  /** Two-tier classification of this cell (none / coReporting / interactionPattern). */
  tier: SignalTierSchema,
  /** Backward-compatible boolean; true exactly when tier !== "none". */
  isSignal: z.boolean(),
});
export type ReactionSignal = z.infer<typeof ReactionSignalSchema>;

/**
 * All computed reaction signals for one ordered drug pair, plus the
 * strongest ("top") signal for quick display/sorting.
 */
export const PairSignalSchema = z.object({
  drugA: z.string().min(1),
  drugB: z.string().min(1),
  /** Reports mentioning both drugA and drugB (any reaction). */
  nAB: z.number().int().nonnegative(),
  reactions: z.array(ReactionSignalSchema),
  /** Reaction PT with the highest omega025 among signals, or null if none. */
  topSignalReaction: z.string().nullable(),
  /** Highest omega025 across all reactions for this pair (for sorting). */
  maxOmega025: z.number(),
});
export type PairSignal = z.infer<typeof PairSignalSchema>;

/**
 * Top-level precomputed artifact consumed by the app: every tracked drug
 * plus every computed pair signal, with provenance metadata.
 */
export const SignalsBundleSchema = z.object({
  /** ISO-8601 timestamp of when this bundle was generated. */
  generatedAt: z.string(),
  /** Human-readable data source description (e.g. "openFDA drug/event"). */
  source: z.string(),
  drugs: z.array(DrugMetaSchema),
  pairs: z.array(PairSignalSchema),
});
export type SignalsBundle = z.infer<typeof SignalsBundleSchema>;
