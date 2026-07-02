/**
 * components/instrument/pairLogic.ts
 *
 * Pure, data-driven helpers over the SignalsBundle. No hardcoded pairs or
 * values — everything derives from the imported bundle at runtime, so this
 * stays correct as lib/data/signals.json is regenerated. Types come from the
 * canonical contract in lib/schema.ts (never redefined here).
 */

import type {
  DrugMeta,
  PairSignal,
  ReactionSignal,
} from "@/lib/schema";

/** A drug identity key: the lowercase generic used to match pair.drugA/drugB. */
export type DrugKey = string;

/**
 * Per-reaction co-report count (nABR) at or below which a signal is annotated
 * as resting on a small evidence base. Omega_0.025 already PENALISES small
 * counts (it is a Bayesian-shrinkage lower bound), so this changes nothing
 * about the statistic or the tier — it only makes the thin evidence VISIBLE so
 * a reader weighs the estimate honestly. Chosen at 20: in the shipped bundle
 * roughly the lowest fifth of signalled reactions fall below it, which is the
 * band where the shrinkage penalty is doing the most work.
 */
export const LOW_SAMPLE_NABR = 20;

/** True when a reaction's co-report count is small enough to flag as thin evidence. */
export function isLowSample(nABR: number): boolean {
  return nABR < LOW_SAMPLE_NABR;
}

/** Build a generic -> DrugMeta lookup for display resolution. */
export function indexDrugs(drugs: DrugMeta[]): Map<DrugKey, DrugMeta> {
  return new Map(drugs.map((d) => [d.generic, d]));
}

/**
 * Find the signal for an unordered pair. Pairs match drugA/drugB in EITHER
 * order (the bundle stores them unordered), so we test both orientations.
 * Returns null when the two keys are equal or no pair exists.
 */
export function findPair(
  pairs: PairSignal[],
  a: DrugKey | null,
  b: DrugKey | null,
): PairSignal | null {
  if (!a || !b || a === b) return null;
  return (
    pairs.find(
      (p) =>
        (p.drugA === a && p.drugB === b) || (p.drugA === b && p.drugB === a),
    ) ?? null
  );
}

/**
 * The reactions worth showing: tier !== "none", sorted by omega025 desc.
 * (The empty state handles the case where this array is empty.)
 */
export function signalReactions(pair: PairSignal): ReactionSignal[] {
  return pair.reactions
    .filter((r) => r.tier !== "none")
    .sort((x, y) => y.omega025 - x.omega025);
}

/** Does this pair carry the rare interactionPattern tier anywhere? */
export function hasFlag(pair: PairSignal): boolean {
  return pair.reactions.some((r) => r.tier === "interactionPattern");
}

/**
 * Pick a strong featured pair to show before the user selects anything:
 * the pair with the highest maxOmega025 that actually has visible signals.
 * Falls back to the first pair. Purely data-driven — no named pair baked in.
 */
export function featuredPair(pairs: PairSignal[]): PairSignal | null {
  if (pairs.length === 0) return null;
  const withSignals = pairs.filter((p) => signalReactions(p).length > 0);
  const pool = withSignals.length > 0 ? withSignals : pairs;
  return pool.reduce((best, p) =>
    p.maxOmega025 > best.maxOmega025 ? p : best,
  );
}

/** Resolve a generic key to its Title Case display name, with a fallback. */
export function displayName(
  index: Map<DrugKey, DrugMeta>,
  key: DrugKey,
): string {
  return index.get(key)?.display ?? key;
}
