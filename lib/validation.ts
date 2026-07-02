/**
 * lib/validation.ts
 *
 * MedTangle's self-validation: "does it actually work?"
 *
 * This checks how many well-established, TEXTBOOK drug–drug interactions
 * (lib/known-interactions.ts — a curated ground-truth set) MedTangle
 * independently recovers as signals from the raw FAERS co-reporting data in
 * lib/data/signals.json — with NO interaction rules built in anywhere. It is a
 * recall measurement against known medicine, misses included, so the number is
 * honest rather than flattering.
 *
 * The classification is deliberately conservative and mirrors the exact tier
 * vocabulary the rest of the app uses (see lib/schema.ts SignalTier):
 *   - "interactionPattern": MedTangle flagged the hallmark reaction at the
 *     rarer super-additive tier.
 *   - "coReporting": MedTangle surfaced it as a disproportionality signal.
 *   - "missed": the pair is absent, the hallmark reaction was never scored on
 *     the pair, or it scored below threshold (tier "none"). A miss is a false
 *     NEGATIVE — MedTangle prefers silence to a false alarm.
 *
 * Pure and deterministic: a fold over the two static inputs, no network, no
 * randomness. Pair lookup reuses findPair() so the "either order" rule lives in
 * exactly one place. Nothing about any specific drug, pair, tier, or threshold
 * is hardcoded here — the counts are computed from the data every time.
 */

import type { PairSignal, SignalTier } from "@/lib/schema";
import {
  KNOWN_INTERACTIONS,
  type KnownInteraction,
} from "@/lib/known-interactions";
import { findPair } from "@/components/instrument/pairLogic";

/**
 * The recovery status of one known interaction. "interactionPattern" and
 * "coReporting" mirror the two signal tiers; "missed" folds together every way
 * MedTangle can fail to surface the hallmark reaction (no pair, reaction not
 * scored, or scored but below threshold).
 */
export type RecoveryStatus = "interactionPattern" | "coReporting" | "missed";

/** True when a status counts as a recovery (surfaced at either signal tier). */
export function isRecovered(status: RecoveryStatus): boolean {
  return status === "interactionPattern" || status === "coReporting";
}

/**
 * One evaluated known interaction: the curated ground-truth entry, MedTangle's
 * verdict on its hallmark reaction, and (when the reaction was scored) the
 * omega025 strength and co-report count behind that verdict. `omega025`/`nABR`
 * are omitted for a true miss where the reaction was never scored on the pair.
 */
export type ValidationRow = KnownInteraction & {
  status: RecoveryStatus;
  /** Peak-of-cell omega025 for the hallmark reaction, when it was scored. */
  omega025?: number;
  /** Co-report count (nABR) behind the hallmark reaction, when it was scored. */
  nABR?: number;
};

/**
 * Headline counts for the scoreboard. `recovered` = interactionPattern +
 * coReporting; the three tier counts always sum to `total`.
 */
export type ValidationSummary = {
  total: number;
  /** interactionPattern + coReporting. */
  recovered: number;
  interactionPattern: number;
  coReporting: number;
  missed: number;
};

/** Map a scored cell's tier onto a recovery status. `none` -> missed. */
function statusFromTier(tier: SignalTier): RecoveryStatus {
  if (tier === "interactionPattern") return "interactionPattern";
  if (tier === "coReporting") return "coReporting";
  return "missed";
}

/**
 * Evaluate a single known interaction against the precomputed pairs: look up
 * the pair (either order), find the cell for its hallmark reaction, and derive
 * the status + evidence. A missing pair or unscored reaction is a clean miss
 * with no omega025/nABR attached.
 */
function evaluate(
  known: KnownInteraction,
  pairs: PairSignal[],
): ValidationRow {
  const pair = findPair(pairs, known.drugA, known.drugB);
  const cell =
    pair?.reactions.find((r) => r.reaction === known.reaction) ?? null;

  if (!cell) {
    return { ...known, status: "missed" };
  }

  return {
    ...known,
    status: statusFromTier(cell.tier),
    omega025: cell.omega025,
    nABR: cell.nABR,
  };
}

/**
 * The full self-validation result: every known interaction evaluated against
 * the precomputed pairs, plus the summary counts. Rows preserve the curated
 * order of KNOWN_INTERACTIONS — callers order/group for display.
 */
export type ValidationResult = {
  rows: ValidationRow[];
  summary: ValidationSummary;
};

/**
 * Run MedTangle's self-validation over a set of precomputed pairs.
 *
 * Defaults to the curated KNOWN_INTERACTIONS ground truth; the list is
 * injectable so the logic is unit-testable against fixtures. Pure: same inputs
 * always yield the same result.
 */
export function validateKnownInteractions(
  pairs: PairSignal[],
  known: readonly KnownInteraction[] = KNOWN_INTERACTIONS,
): ValidationResult {
  const rows = known.map((k) => evaluate(k, pairs));

  const interactionPattern = rows.filter(
    (r) => r.status === "interactionPattern",
  ).length;
  const coReporting = rows.filter((r) => r.status === "coReporting").length;
  const missed = rows.filter((r) => r.status === "missed").length;

  return {
    rows,
    summary: {
      total: rows.length,
      recovered: interactionPattern + coReporting,
      interactionPattern,
      coReporting,
      missed,
    },
  };
}
