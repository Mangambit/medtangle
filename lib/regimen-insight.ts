/**
 * lib/regimen-insight.ts
 *
 * One pure, actionability-focused derivation on top of the regimen's pairs: the
 * "ringleader" — the single medication that participates in the MOST signalled
 * pairs within the regimen, so a reader knows the one drug to raise with a
 * pharmacist first.
 *
 * This is the "so what, now what" reduction of the watch-list. The watch-list
 * ranks PAIRS; this ranks DRUGS by how central they are to the regimen's
 * signals. It reuses the exact pair-lookup + tier classification already in
 * lib/regimen.ts (regimenPairs / PairClass) — nothing about pairs, thresholds,
 * or "either order" matching is duplicated or re-derived here.
 *
 * Weighting (worst-first, deterministic):
 *   1. count of INTERACTION-PATTERN pairs the drug is in  (primary)
 *   2. count of CO-REPORTING pairs the drug is in         (tie-break)
 *   3. summed peak omega025 across its signalled pairs    (final tie-break)
 *   4. drug key, ascending                                (stable last resort)
 * The interaction-pattern count leads because that tier is the rarer,
 * super-additive one the whole instrument reserves the violet flag for.
 *
 * No React, no app imports — safe in server or client components, and shaped so
 * the ringleader can be unit-tested against fixtures or the shipped bundle.
 */

import type { PairSignal } from "@/lib/schema";
import { regimenPairs, type PairClass } from "@/lib/regimen";

/**
 * The minimum number of SIGNALLED pairs a drug must be in before it can be
 * called a hub. A drug in a single flagged pair is just "one of the pair", not
 * a ringleader — surfacing it would over-claim. Two is the smallest count where
 * "the drug tying several signals together" is an honest description.
 */
export const RINGLEADER_MIN_PAIRS = 2;

/** Per-drug tallies over the regimen's signalled pairs. */
export type RingleaderCounts = {
  /** The drug's generic key (matches PairSignal.drugA/drugB casing). */
  key: string;
  /** Pairs with the rarer interaction-pattern tier this drug appears in. */
  interactionPatternPairs: number;
  /** Pairs with a co-reporting-only signal this drug appears in. */
  coReportingPairs: number;
  /** interactionPatternPairs + coReportingPairs — total flagged pairs it's in. */
  signalledPairs: number;
  /** Summed peak omega025 across those signalled pairs (final tie-break). */
  omegaSum: number;
};

/**
 * The resolved ringleader insight, or null when there is no meaningful hub.
 * `runnerUp` is the next drug down, kept so the surface can decide whether the
 * ringleader "clearly leads" (see isClearRingleader) without recomputing.
 */
export type RingleaderInsight = {
  ringleader: RingleaderCounts;
  /** The second-ranked drug, or null when only one drug carries signals. */
  runnerUp: RingleaderCounts | null;
  /** Total signalled pairs in the regimen (the "N of your M flagged pairs" denominator). */
  totalSignalledPairs: number;
};

/** Is this pair class one that counts as a signal (tier !== "none")? */
function isSignalled(klass: PairClass): boolean {
  return klass === "interactionPattern" || klass === "coReporting";
}

/**
 * Tally every regimen drug's participation across the signalled intra-regimen
 * pairs, returned worst-first by the weighting above. Drugs in zero signalled
 * pairs are omitted. Pure over the (regimen, pairs) inputs; order-independent.
 */
export function ringleaderCounts(
  regimen: string[],
  pairs: PairSignal[],
): RingleaderCounts[] {
  const byKey = new Map<string, RingleaderCounts>();

  const bump = (key: string, klass: PairClass, omega: number): void => {
    let c = byKey.get(key);
    if (!c) {
      c = {
        key,
        interactionPatternPairs: 0,
        coReportingPairs: 0,
        signalledPairs: 0,
        omegaSum: 0,
      };
      byKey.set(key, c);
    }
    if (klass === "interactionPattern") c.interactionPatternPairs += 1;
    else c.coReportingPairs += 1;
    c.signalledPairs += 1;
    c.omegaSum += omega;
  };

  for (const row of regimenPairs(regimen, pairs)) {
    if (!isSignalled(row.klass)) continue;
    bump(row.aKey, row.klass, row.maxOmega025);
    bump(row.bKey, row.klass, row.maxOmega025);
  }

  return [...byKey.values()].sort(compareRingleaders);
}

/** Worst-first comparator: IP pairs, then co-reporting pairs, then Ω sum, then key. */
function compareRingleaders(x: RingleaderCounts, y: RingleaderCounts): number {
  if (y.interactionPatternPairs !== x.interactionPatternPairs) {
    return y.interactionPatternPairs - x.interactionPatternPairs;
  }
  if (y.coReportingPairs !== x.coReportingPairs) {
    return y.coReportingPairs - x.coReportingPairs;
  }
  if (y.omegaSum !== x.omegaSum) return y.omegaSum - x.omegaSum;
  return x.key.localeCompare(y.key);
}

/**
 * Does the top drug CLEARLY lead the field — i.e. is naming it as "the one to
 * ask about first" honest rather than arbitrary? True when its interaction-
 * pattern count strictly beats the runner-up's, OR (when those tie) its total
 * signalled-pair count strictly beats the runner-up's. A pure tie on both is
 * NOT a clear ringleader: two drugs equally central is not a single hub, so we
 * decline rather than pick one on an omega-sum hair.
 */
export function isClearRingleader(
  top: RingleaderCounts,
  runnerUp: RingleaderCounts | null,
): boolean {
  if (!runnerUp) return true; // sole signalled drug — trivially the hub
  if (top.interactionPatternPairs !== runnerUp.interactionPatternPairs) {
    return top.interactionPatternPairs > runnerUp.interactionPatternPairs;
  }
  return top.signalledPairs > runnerUp.signalledPairs;
}

/**
 * The single actionability insight, or null when there is no meaningful hub.
 *
 * Returns null when:
 *   - no drug is in any signalled pair (nothing to raise), or
 *   - the top drug is in fewer than RINGLEADER_MIN_PAIRS signalled pairs (it is
 *     just one half of one pair — not a hub), or
 *   - the top drug does not clearly lead the runner-up (a tie is not a single
 *     ringleader; surfacing one would over-claim).
 *
 * When non-null, the surface can state honestly: "<drug> is in N of your M
 * flagged pairs — the single medication driving the most signals in this
 * regimen. A sensible first one to ask a pharmacist about."
 */
export function regimenRingleader(
  regimen: string[],
  pairs: PairSignal[],
): RingleaderInsight | null {
  const ranked = ringleaderCounts(regimen, pairs);
  if (ranked.length === 0) return null;

  const ringleader = ranked[0];
  const runnerUp = ranked[1] ?? null;

  if (ringleader.signalledPairs < RINGLEADER_MIN_PAIRS) return null;
  if (!isClearRingleader(ringleader, runnerUp)) return null;

  const totalSignalledPairs = ranked.reduce(
    (sum, c) => sum + c.signalledPairs,
    0,
  ) / 2; // each signalled pair is counted once per endpoint above

  return { ringleader, runnerUp, totalSignalledPairs };
}
