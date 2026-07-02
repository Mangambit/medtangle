/**
 * lib/regimen.ts
 *
 * Pure, data-driven helpers for MEDICATION-LIST / REGIMEN mode: the
 * polypharmacy scenario MedTangle's name promises. Given a list of N drug
 * keys, it enumerates all C(N,2) intra-regimen pairs, looks each one up in the
 * precomputed bundle (matching drugA/drugB in EITHER order — the bundle stores
 * pairs unordered), and returns them ranked worst-first for the watch-list.
 *
 * No new data, no statistics: this is pure client-side lookup + sort over the
 * pairs already computed in lib/data/signals.json. Types come from the
 * canonical contract in lib/schema.ts; pair matching reuses findPair() from
 * pairLogic.ts so the "either order" rule lives in exactly one place. Nothing
 * about specific drugs, pairs, or thresholds is hardcoded here.
 */

import type { PairSignal } from "@/lib/schema";
import { findPair, hasFlag, signalReactions } from "@/components/instrument/pairLogic";

/** The smallest / largest regimen we let the user build. */
export const REGIMEN_MIN = 2;
export const REGIMEN_MAX = 12;

/**
 * A realistic elderly polypharmacy list used for the "try a sample regimen"
 * button. These are generic keys that MUST exist in the bundle's drugs[]; the
 * loader filters out any that don't so this never breaks if the drug set
 * changes. Chosen because every pair among them carries a signal (several are
 * interaction-pattern), so the watch-list lights up on first load — the honest
 * demo of what the tool is for.
 */
export const SAMPLE_REGIMEN: readonly string[] = [
  "warfarin",
  "aspirin",
  "simvastatin",
  "amiodarone",
  "digoxin",
  "metformin",
] as const;

/**
 * The coarse "worry class" of a pair inside a regimen, worst-first:
 *   - "interactionPattern": carries the rarer super-additive tier somewhere.
 *   - "coReporting": has at least one co-reporting signal, but no flag.
 *   - "quiet": appears in the bundle but no reaction is above threshold.
 *   - "unknown": the pair isn't in the bundle at all (no precomputed lookup).
 * This drives the primary sort bucket for the ranked watch-list.
 */
export type PairClass =
  | "interactionPattern"
  | "coReporting"
  | "quiet"
  | "unknown";

/** Sort rank for each class — lower sorts earlier (worst-first). */
const CLASS_RANK: Record<PairClass, number> = {
  interactionPattern: 0,
  coReporting: 1,
  quiet: 2,
  unknown: 3,
};

/**
 * One resolved row in the ranked watch-list: the unordered drug pair (by key),
 * the pair signal if one exists, its worry class, and the sort key fields. Keys
 * are always the two regimen keys in stable sorted order so the row id is
 * deterministic regardless of the order the pair was enumerated.
 */
export type RegimenPair = {
  /** Stable id: the two keys sorted and joined "a|b". */
  id: string;
  aKey: string;
  bKey: string;
  /** The precomputed signal for this pair, or null if not in the bundle. */
  pair: PairSignal | null;
  klass: PairClass;
  /** Peak omega025 for the pair (0 when quiet/unknown) — secondary sort key. */
  maxOmega025: number;
  /** Number of reactions above threshold on this pair. */
  signalCount: number;
  /** Top signalled reaction PT for the pair, or null. */
  topReaction: string | null;
};

/**
 * Add a drug to a regimen immutably, de-duplicating and capping at REGIMEN_MAX.
 * Returns the SAME array reference when the key is already present or the list
 * is full, so callers can skip a redundant state update if they wish.
 */
export function addToRegimen(regimen: string[], key: string): string[] {
  if (regimen.includes(key)) return regimen;
  if (regimen.length >= REGIMEN_MAX) return regimen;
  return [...regimen, key];
}

/** Remove a drug from a regimen immutably. */
export function removeFromRegimen(regimen: string[], key: string): string[] {
  return regimen.filter((k) => k !== key);
}

/** Toggle a drug in/out of the regimen (used by atlas arc clicks). */
export function toggleInRegimen(regimen: string[], key: string): string[] {
  return regimen.includes(key)
    ? removeFromRegimen(regimen, key)
    : addToRegimen(regimen, key);
}

/** Classify a looked-up pair into its worry class. */
function classify(pair: PairSignal | null): PairClass {
  if (!pair) return "unknown";
  if (hasFlag(pair)) return "interactionPattern";
  if (signalReactions(pair).length > 0) return "coReporting";
  return "quiet";
}

/**
 * Enumerate every unordered pair within the regimen and resolve each against
 * the bundle. Order-independent: the two keys are sorted for the id and for the
 * aKey/bKey fields, so re-adding drugs in a different order yields identical
 * rows. Returns rows UNSORTED (caller sorts) — but see rankRegimenPairs.
 */
export function regimenPairs(
  regimen: string[],
  pairs: PairSignal[],
): RegimenPair[] {
  const rows: RegimenPair[] = [];
  for (let i = 0; i < regimen.length; i += 1) {
    for (let j = i + 1; j < regimen.length; j += 1) {
      const [aKey, bKey] = [regimen[i], regimen[j]].sort();
      const pair = findPair(pairs, aKey, bKey);
      const klass = classify(pair);
      rows.push({
        id: `${aKey}|${bKey}`,
        aKey,
        bKey,
        pair,
        klass,
        maxOmega025: pair ? pair.maxOmega025 : 0,
        signalCount: pair ? signalReactions(pair).length : 0,
        topReaction: pair?.topSignalReaction ?? null,
      });
    }
  }
  return rows;
}

/**
 * The ranked WATCH-LIST: all intra-regimen pairs sorted worst-first —
 * interaction-pattern pairs first (by peak omega025), then co-reporting, then
 * quiet, then unknown. Within a class, stronger peak signal sorts first; ties
 * break on the pair id so the order is stable across renders.
 */
export function rankRegimenPairs(
  regimen: string[],
  pairs: PairSignal[],
): RegimenPair[] {
  return regimenPairs(regimen, pairs).sort((x, y) => {
    const byClass = CLASS_RANK[x.klass] - CLASS_RANK[y.klass];
    if (byClass !== 0) return byClass;
    if (y.maxOmega025 !== x.maxOmega025) return y.maxOmega025 - x.maxOmega025;
    return x.id.localeCompare(y.id);
  });
}

/**
 * Headline counts for the one-line summary above the watch-list. `drugsInSignal`
 * is the count of DISTINCT regimen drugs that appear in at least one pair
 * carrying a signal (tier !== "none") — the honest "N of your M medications
 * form a pair worth asking about" number.
 */
export type RegimenSummary = {
  drugCount: number;
  pairCount: number;
  /** Pairs with an interactionPattern tier. */
  flaggedPairs: number;
  /** Pairs with any signal (co-reporting or interaction pattern). */
  signalledPairs: number;
  /** Distinct regimen drugs that participate in at least one signalled pair. */
  drugsInSignal: number;
  /** The single strongest row (worst pair), or null if the regimen is empty. */
  worst: RegimenPair | null;
};

export function summarizeRegimen(
  regimen: string[],
  pairs: PairSignal[],
): RegimenSummary {
  const ranked = rankRegimenPairs(regimen, pairs);
  const signalled = ranked.filter(
    (r) => r.klass === "interactionPattern" || r.klass === "coReporting",
  );
  const inSignal = new Set<string>();
  for (const r of signalled) {
    inSignal.add(r.aKey);
    inSignal.add(r.bKey);
  }
  return {
    drugCount: regimen.length,
    pairCount: ranked.length,
    flaggedPairs: ranked.filter((r) => r.klass === "interactionPattern").length,
    signalledPairs: signalled.length,
    drugsInSignal: inSignal.size,
    worst: ranked[0] ?? null,
  };
}
