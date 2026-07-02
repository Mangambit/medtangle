import { describe, it, expect } from "vitest";
import type { PairSignal, ReactionSignal, SignalTier } from "@/lib/schema";
import type { KnownInteraction } from "@/lib/known-interactions";
import {
  validateKnownInteractions,
  isRecovered,
} from "@/lib/validation";
import rawSignals from "@/lib/data/signals.json";
import { SignalsBundleSchema } from "@/lib/schema";

/*
 * validateKnownInteractions is the "does it actually work?" recall check. These
 * tests pin the classification rules against small fixtures (so the meaning of
 * each status is locked), then assert the invariants that must hold on the real
 * shipped bundle (counts sum, recovered = IP + coReporting) without hardcoding
 * the exact recall — that is a property of the data and is computed, not fixed.
 */

/** Minimal ReactionSignal fixture with only the fields the validator reads. */
function reaction(
  name: string,
  tier: SignalTier,
  omega025 = 3,
  nABR = 100,
): ReactionSignal {
  return {
    reaction: name,
    nABR,
    nA: 0,
    nB: 0,
    nAB: 0,
    nR: 0,
    N: 0,
    omega: omega025,
    omega025,
    prr: null,
    interactionRatio: null,
    interactionExcess: 0,
    tier,
    isSignal: tier !== "none",
  };
}

function pair(
  drugA: string,
  drugB: string,
  reactions: ReactionSignal[],
): PairSignal {
  const signals = reactions.filter((r) => r.tier !== "none");
  const top = signals.slice().sort((a, b) => b.omega025 - a.omega025)[0] ?? null;
  return {
    drugA,
    drugB,
    nAB: 0,
    reactions,
    topSignalReaction: top?.reaction ?? null,
    maxOmega025: top?.omega025 ?? 0,
  };
}

const known = (
  drugA: string,
  drugB: string,
  rx: string,
): KnownInteraction => ({
  drugA,
  drugB,
  reaction: rx,
  mechanism: "test mechanism",
});

describe("validateKnownInteractions — classification", () => {
  it("classifies a hallmark reaction at interactionPattern tier as recovered (IP)", () => {
    const pairs = [pair("a", "b", [reaction("RHABDOMYOLYSIS", "interactionPattern", 5.5, 300)])];
    const { rows, summary } = validateKnownInteractions(pairs, [
      known("a", "b", "RHABDOMYOLYSIS"),
    ]);
    expect(rows[0].status).toBe("interactionPattern");
    expect(rows[0].omega025).toBe(5.5);
    expect(rows[0].nABR).toBe(300);
    expect(summary.interactionPattern).toBe(1);
    expect(summary.recovered).toBe(1);
  });

  it("classifies a coReporting-tier hallmark reaction as recovered (co-reporting)", () => {
    const pairs = [pair("a", "b", [reaction("HYPERKALAEMIA", "coReporting", 4, 60)])];
    const { rows, summary } = validateKnownInteractions(pairs, [
      known("a", "b", "HYPERKALAEMIA"),
    ]);
    expect(rows[0].status).toBe("coReporting");
    expect(summary.coReporting).toBe(1);
    expect(summary.recovered).toBe(1);
  });

  it("counts tier 'none' on the hallmark reaction as a miss, carrying its evidence", () => {
    const pairs = [pair("a", "b", [reaction("HAEMORRHAGE", "none", -0.2, 6)])];
    const { rows, summary } = validateKnownInteractions(pairs, [
      known("a", "b", "HAEMORRHAGE"),
    ]);
    expect(rows[0].status).toBe("missed");
    // A below-threshold cell was still scored, so its numbers are attached.
    expect(rows[0].omega025).toBe(-0.2);
    expect(rows[0].nABR).toBe(6);
    expect(summary.missed).toBe(1);
    expect(summary.recovered).toBe(0);
  });

  it("counts an unscored hallmark reaction as a clean miss (no omega025/nABR)", () => {
    const pairs = [pair("a", "b", [reaction("SOMETHING ELSE", "coReporting")])];
    const { rows } = validateKnownInteractions(pairs, [
      known("a", "b", "RHABDOMYOLYSIS"),
    ]);
    expect(rows[0].status).toBe("missed");
    expect(rows[0].omega025).toBeUndefined();
    expect(rows[0].nABR).toBeUndefined();
  });

  it("counts a missing pair as a miss", () => {
    const { rows } = validateKnownInteractions([], [
      known("a", "b", "RHABDOMYOLYSIS"),
    ]);
    expect(rows[0].status).toBe("missed");
  });

  it("matches the pair in either drug order", () => {
    const pairs = [pair("b", "a", [reaction("RHABDOMYOLYSIS", "interactionPattern")])];
    const { rows } = validateKnownInteractions(pairs, [
      known("a", "b", "RHABDOMYOLYSIS"),
    ]);
    expect(rows[0].status).toBe("interactionPattern");
  });

  it("preserves the known-interaction fields on each row", () => {
    const pairs = [pair("a", "b", [reaction("RHABDOMYOLYSIS", "interactionPattern")])];
    const { rows } = validateKnownInteractions(pairs, [
      known("a", "b", "RHABDOMYOLYSIS"),
    ]);
    expect(rows[0].drugA).toBe("a");
    expect(rows[0].drugB).toBe("b");
    expect(rows[0].mechanism).toBe("test mechanism");
  });
});

describe("validateKnownInteractions — invariants on the shipped bundle", () => {
  const bundle = SignalsBundleSchema.parse(rawSignals);
  const result = validateKnownInteractions(bundle.pairs);

  it("evaluates every known interaction exactly once", () => {
    expect(result.rows.length).toBe(result.summary.total);
    expect(result.summary.total).toBeGreaterThan(0);
  });

  it("keeps the tier counts summing to the total", () => {
    const { interactionPattern, coReporting, missed, total } = result.summary;
    expect(interactionPattern + coReporting + missed).toBe(total);
  });

  it("defines recovered as interactionPattern + coReporting", () => {
    const { interactionPattern, coReporting, recovered } = result.summary;
    expect(recovered).toBe(interactionPattern + coReporting);
    const countedRecovered = result.rows.filter((r) => isRecovered(r.status)).length;
    expect(countedRecovered).toBe(recovered);
  });

  it("recovers a majority of the textbook set (real signal, not noise)", () => {
    // Not pinned to an exact number (that is a property of the data), but the
    // whole point of the artifact is that recall is clearly better than chance.
    expect(result.summary.recovered).toBeGreaterThan(result.summary.missed);
  });
});
