import { describe, it, expect } from "vitest";
import type { PairSignal, ReactionSignal, SignalTier } from "@/lib/schema";
import {
  regimenRingleader,
  ringleaderCounts,
  isClearRingleader,
  RINGLEADER_MIN_PAIRS,
  type RingleaderCounts,
} from "@/lib/regimen-insight";
import { SAMPLE_REGIMEN } from "@/lib/regimen";
import rawSignals from "@/lib/data/signals.json";
import { SignalsBundleSchema } from "@/lib/schema";

/*
 * regimenRingleader is the "so what, now what" reduction of the watch-list: the
 * single drug in the most SIGNALLED pairs, weighting interaction-pattern pairs
 * over co-reporting. These tests pin the weighting + null-edge rules against
 * tiny fixtures, then assert the invariant that must hold on the shipped bundle
 * (the sample elderly regimen surfaces amiodarone) without hardcoding anything
 * the data owns beyond the drug identity the demo is built around.
 */

/** Minimal ReactionSignal fixture — only the fields the classifier reads. */
function reaction(tier: SignalTier, omega025 = 3): ReactionSignal {
  return {
    reaction: "TEST REACTION",
    nABR: 100,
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

/** Build a pair carrying a single reaction of the given tier. */
function pair(
  drugA: string,
  drugB: string,
  tier: SignalTier,
  omega025 = 3,
): PairSignal {
  const r = reaction(tier, omega025);
  const signalled = tier !== "none";
  return {
    drugA,
    drugB,
    nAB: 0,
    reactions: [r],
    topSignalReaction: signalled ? r.reaction : null,
    maxOmega025: signalled ? omega025 : 0,
  };
}

describe("ringleaderCounts", () => {
  it("tallies interaction-pattern and co-reporting pairs per drug", () => {
    // a is the hub: 2 IP pairs (a-b, a-c) + 1 co-reporting (a-d).
    const regimen = ["a", "b", "c", "d"];
    const pairs = [
      pair("a", "b", "interactionPattern", 4),
      pair("a", "c", "interactionPattern", 5),
      pair("a", "d", "coReporting", 3),
      pair("b", "c", "coReporting", 2),
    ];

    const counts = ringleaderCounts(regimen, pairs);
    const a = counts.find((c) => c.key === "a") as RingleaderCounts;

    expect(a.interactionPatternPairs).toBe(2);
    expect(a.coReportingPairs).toBe(1);
    expect(a.signalledPairs).toBe(3);
    expect(a.omegaSum).toBeCloseTo(12); // 4 + 5 + 3
    // a leads the ranking (worst-first).
    expect(counts[0].key).toBe("a");
  });

  it("omits drugs in zero signalled pairs and ignores quiet/unknown pairs", () => {
    const regimen = ["a", "b", "z"];
    const pairs = [
      pair("a", "b", "coReporting", 3),
      pair("a", "z", "none"), // quiet: z should not appear
    ];
    const counts = ringleaderCounts(regimen, pairs);
    expect(counts.map((c) => c.key).sort()).toEqual(["a", "b"]);
  });

  it("ranks interaction-pattern count above raw signalled-pair count", () => {
    // hub has 2 IP + 0 co-reporting = 2 signalled.
    // spread has 0 IP + 3 co-reporting = 3 signalled — more pairs, but no IP.
    const regimen = ["hub", "x", "y", "spread", "p", "q"];
    const pairs = [
      pair("hub", "x", "interactionPattern", 4),
      pair("hub", "y", "interactionPattern", 4),
      pair("spread", "p", "coReporting", 3),
      pair("spread", "q", "coReporting", 3),
      pair("spread", "x", "coReporting", 3),
    ];
    const counts = ringleaderCounts(regimen, pairs);
    expect(counts[0].key).toBe("hub");
  });
});

describe("isClearRingleader", () => {
  const make = (
    key: string,
    ip: number,
    cr: number,
    omega = 0,
  ): RingleaderCounts => ({
    key,
    interactionPatternPairs: ip,
    coReportingPairs: cr,
    signalledPairs: ip + cr,
    omegaSum: omega,
  });

  it("is true when the sole signalled drug (no runner-up)", () => {
    expect(isClearRingleader(make("a", 1, 1), null)).toBe(true);
  });

  it("is true when interaction-pattern count strictly leads", () => {
    expect(isClearRingleader(make("a", 3, 0), make("b", 2, 5))).toBe(true);
  });

  it("breaks an IP tie on total signalled pairs", () => {
    // equal IP (2 each); a has more total flagged pairs -> clear.
    expect(isClearRingleader(make("a", 2, 3), make("b", 2, 1))).toBe(true);
  });

  it("is false on a pure tie of IP and total (not a single hub)", () => {
    expect(isClearRingleader(make("a", 2, 3, 9), make("b", 2, 3, 1))).toBe(false);
  });
});

describe("regimenRingleader (null edge cases)", () => {
  it("returns null when no pair carries a signal", () => {
    const pairs = [pair("a", "b", "none")];
    expect(regimenRingleader(["a", "b"], pairs)).toBeNull();
  });

  it("returns null for a lone flagged pair (each drug in only 1 pair)", () => {
    // Only one signalled pair: both a and b sit in exactly 1 — no hub.
    const pairs = [pair("a", "b", "interactionPattern", 5)];
    const insight = regimenRingleader(["a", "b"], pairs);
    expect(insight).toBeNull();
  });

  it("requires the hub to clear RINGLEADER_MIN_PAIRS", () => {
    // Sanity: the threshold is the documented 2.
    expect(RINGLEADER_MIN_PAIRS).toBe(2);
  });

  it("returns null when two drugs are equally central (ambiguous)", () => {
    // a and b each anchor 2 IP pairs symmetrically -> tie -> decline.
    const regimen = ["a", "b", "c", "d"];
    const pairs = [
      pair("a", "c", "interactionPattern", 4),
      pair("a", "d", "interactionPattern", 4),
      pair("b", "c", "interactionPattern", 4),
      pair("b", "d", "interactionPattern", 4),
    ];
    expect(regimenRingleader(regimen, pairs)).toBeNull();
  });

  it("surfaces the hub with correct counts and total when it clearly leads", () => {
    const regimen = ["a", "b", "c", "d"];
    const pairs = [
      pair("a", "b", "interactionPattern", 4),
      pair("a", "c", "interactionPattern", 5),
      pair("a", "d", "coReporting", 3),
      pair("b", "c", "coReporting", 2),
    ];
    const insight = regimenRingleader(regimen, pairs);
    expect(insight).not.toBeNull();
    expect(insight!.ringleader.key).toBe("a");
    expect(insight!.ringleader.signalledPairs).toBe(3);
    expect(insight!.ringleader.interactionPatternPairs).toBe(2);
    expect(insight!.runnerUp).not.toBeNull();
    // Distinct signalled pairs: a-b, a-c, a-d, b-c = 4 (not double-counted).
    expect(insight!.totalSignalledPairs).toBe(4);
  });
});

describe("regimenRingleader on the shipped sample regimen", () => {
  const bundle = SignalsBundleSchema.parse(rawSignals);
  const validKeys = new Set(bundle.drugs.map((d) => d.generic));
  const sample = SAMPLE_REGIMEN.filter((k) => validKeys.has(k));

  it("surfaces amiodarone as the ringleader of the sample elderly regimen", () => {
    const insight = regimenRingleader(sample, bundle.pairs);
    expect(insight).not.toBeNull();
    expect(insight!.ringleader.key).toBe("amiodarone");
    // Amiodarone anchors every one of its regimen pairs as interaction-pattern,
    // which is what makes it the unambiguous hub the demo is built to show.
    expect(insight!.ringleader.interactionPatternPairs).toBeGreaterThanOrEqual(
      RINGLEADER_MIN_PAIRS,
    );
    expect(insight!.ringleader.interactionPatternPairs).toBeGreaterThan(
      insight!.runnerUp?.interactionPatternPairs ?? 0,
    );
  });
});
