/**
 * lib/top-signals.ts
 *
 * Pure ranking of the STRONGEST signals across the whole atlas — the payload the
 * empty landing leads with, so the first three seconds land on a striking,
 * ranked list instead of an empty "build your list" prompt.
 *
 * The rule, worst-first:
 *   1. INTERACTION-PATTERN pairs (the rarer super-additive tier — the violet
 *      story), sorted by peak omega025 descending.
 *   2. If fewer than `limit` interaction-pattern pairs exist, fill the rest with
 *      the strongest CO-REPORTING-only pairs, also by peak omega025 descending.
 *
 * No new data and no statistics: this is a pure sort/slice over the pairs
 * already computed in lib/data/signals.json, reusing the exact "class" logic the
 * regimen watch-list uses (hasFlag / signalReactions from pairLogic) so a row
 * here means precisely what the same pair means in the watch-list. Nothing about
 * any specific drug, pair, or threshold is hardcoded.
 */

import type { PairSignal } from "@/lib/schema";
import { hasFlag, signalReactions } from "@/components/instrument/pairLogic";

/** How many rows the landing hero shows by default. */
export const TOP_SIGNALS_LIMIT = 8;

/** The class of a top-signals row — mirrors the watch-list vocabulary. */
export type TopSignalClass = "interactionPattern" | "coReporting";

/**
 * One resolved row in the ranked hero: the unordered drug pair (keys in stable
 * sorted order so the row id is deterministic), the pair itself (always present
 * here — every row is a real signalled pair), its class, peak omega025, and the
 * top signalled reaction PT. Shaped to feed a WatchListRow-style presentation
 * without any re-derivation at render time.
 */
export type TopSignal = {
  /** Stable id: the two keys sorted and joined "a|b". */
  id: string;
  aKey: string;
  bKey: string;
  /** The precomputed signal for this pair (never null — only signalled pairs qualify). */
  pair: PairSignal;
  klass: TopSignalClass;
  /** Peak omega025 for the pair — the metric the heat rail + numeral show. */
  maxOmega025: number;
  /** Top signalled reaction PT for the pair (openFDA casing), or null. */
  topReaction: string | null;
};

/** Build a stable, order-independent id + sorted keys for a pair. */
function toRow(pair: PairSignal, klass: TopSignalClass): TopSignal {
  const [aKey, bKey] = [pair.drugA, pair.drugB].sort();
  return {
    id: `${aKey}|${bKey}`,
    aKey,
    bKey,
    pair,
    klass,
    maxOmega025: pair.maxOmega025,
    topReaction: pair.topSignalReaction,
  };
}

/** Strongest peak signal first; ties break on id so the order is stable. */
function byStrength(x: TopSignal, y: TopSignal): number {
  if (y.maxOmega025 !== x.maxOmega025) return y.maxOmega025 - x.maxOmega025;
  return x.id.localeCompare(y.id);
}

/**
 * The ranked top-signals list across ALL pairs: interaction-pattern pairs first
 * (by peak omega025 desc), then — only if we still have room under `limit` —
 * the strongest co-reporting-only pairs. Pairs with no signal at all never
 * appear. Returns at most `limit` rows.
 */
export function topSignals(
  pairs: PairSignal[],
  limit: number = TOP_SIGNALS_LIMIT,
): TopSignal[] {
  const flagged: TopSignal[] = [];
  const coReporting: TopSignal[] = [];

  for (const pair of pairs) {
    if (hasFlag(pair)) {
      flagged.push(toRow(pair, "interactionPattern"));
    } else if (signalReactions(pair).length > 0) {
      coReporting.push(toRow(pair, "coReporting"));
    }
  }

  flagged.sort(byStrength);
  coReporting.sort(byStrength);

  // Interaction-pattern pairs lead; co-reporting only fills the remainder.
  return [...flagged, ...coReporting].slice(0, Math.max(0, limit));
}
