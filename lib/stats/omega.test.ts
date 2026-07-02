/**
 * lib/stats/omega.test.ts
 *
 * Tests for the load-bearing signal-detection math in lib/stats/omega.ts.
 *
 * T1 is the tripwire: it reproduces, from the code, a set of reference
 * numbers that were computed independently in Python (out-of-band) from
 * the same hard-coded FAERS cells. If T1 fails, the statistics
 * implementation has diverged from the agreed-upon math and must NOT be
 * trusted for any downstream signal.
 */

import { describe, expect, it } from "vitest";
import {
  INT_ADD_TOL,
  MIN_COREPORTS,
  OMEGA_THRESHOLD,
  classifyTier,
  computeReactionSignal,
  expectedCrude,
  interactionExcess,
  interactionRatio,
  omega,
  omega025,
  prr,
} from "./omega";

describe("T1_reference_warfarin_aspirin_haemorrhage (out-of-band tripwire)", () => {
  // Verified, real, live-pulled openFDA cells for warfarin+aspirin -> HAEMORRHAGE.
  const N = 20_328_575;
  const nA = 126_794; // warfarin
  const nB = 552_493; // aspirin
  const nAB = 13_534; // warfarin AND aspirin
  const nR = 101_630; // haemorrhage (any drug)
  const nAR = 4_071; // warfarin AND haemorrhage
  const nBR = 6_000; // aspirin AND haemorrhage
  const nABR = 360; // warfarin AND aspirin AND haemorrhage

  // Independently computed in Python from the cells above:
  //   E = nAB*nR/N ≈ 67.66
  //   Omega ≈ 2.40, Omega_0.025 ≈ 2.22
  //   interactionRatio ≈ 0.38
  const REFERENCE_EXPECTED = 67.66;
  const REFERENCE_OMEGA = 2.4;
  const REFERENCE_OMEGA025 = 2.22;
  const REFERENCE_INTERACTION_RATIO = 0.38;

  it("expectedCrude reproduces the out-of-band reference E ≈ 67.66", () => {
    const expected = expectedCrude(nAB, nR, N);
    expect(expected).toBeCloseTo(REFERENCE_EXPECTED, 1);
  });

  it("omega reproduces the out-of-band reference Omega ≈ 2.40", () => {
    const expected = expectedCrude(nAB, nR, N);
    const omegaValue = omega(nABR, expected);
    expect(omegaValue).toBeCloseTo(REFERENCE_OMEGA, 2);
  });

  it("omega025 reproduces the out-of-band reference Omega_0.025 ≈ 2.22", () => {
    const expected = expectedCrude(nAB, nR, N);
    const omega025Value = omega025(nABR, expected);
    expect(omega025Value).toBeCloseTo(REFERENCE_OMEGA025, 2);
  });

  it("interactionRatio reproduces the out-of-band reference ratio ≈ 0.38", () => {
    const pR_AB = nABR / nAB;
    const pR_A = nAR / nA;
    const pR_B = nBR / nB;
    const pR = nR / N;
    const ratio = interactionRatio(pR_AB, pR_A, pR_B, pR);
    expect(ratio).toBeCloseTo(REFERENCE_INTERACTION_RATIO, 2);
  });

  it("interactionExcess is finite and matches the value derived from the cells", () => {
    const pR_AB = nABR / nAB;
    const pR_A = nAR / nA;
    const pR_B = nBR / nB;
    const pR = nR / N;
    // Derived by hand from the cells (also reproduced in Python):
    //   pR_AB - (pR_A + pR_B - pR)
    //   = 0.02659967 - (0.03210720 + 0.01085987 - 0.00499937)
    //   ≈ -0.01136802
    const expectedExcess = pR_AB - (pR_A + pR_B - pR);
    const excess = interactionExcess(pR_AB, pR_A, pR_B, pR);

    expect(Number.isFinite(excess)).toBe(true);
    expect(excess).toBeCloseTo(expectedExcess, 10);
    expect(excess).toBeCloseTo(-0.011368, 5);
  });

  it("computeReactionSignal assembles the full signal consistently with the standalone functions", () => {
    const signal = computeReactionSignal("HAEMORRHAGE", {
      N,
      nA,
      nB,
      nAB,
      nR,
      nAR,
      nBR,
      nABR,
    });

    expect(signal.omega).toBeCloseTo(REFERENCE_OMEGA, 2);
    expect(signal.omega025).toBeCloseTo(REFERENCE_OMEGA025, 2);
    expect(signal.interactionRatio).toBeCloseTo(REFERENCE_INTERACTION_RATIO, 2);
    // omega025 (2.22) clears OMEGA_THRESHOLD and nABR (360) >= MIN_COREPORTS
    // => this cell must signal.
    expect(signal.isSignal).toBe(true);
  });

  it("warfarin+aspirin classifies as tier 'coReporting', NOT 'interactionPattern'", () => {
    const signal = computeReactionSignal("HAEMORRHAGE", {
      N,
      nA,
      nB,
      nAB,
      nR,
      nAR,
      nBR,
      nABR,
    });

    // It is unambiguously a co-reporting signal: omega025 ≈ 2.22 clears the
    // calibrated OMEGA_THRESHOLD (= log2(2) = 1.0) and nABR = 360 >>
    // MIN_COREPORTS.
    expect(signal.omega025).toBeGreaterThan(OMEGA_THRESHOLD);
    expect(signal.nABR).toBeGreaterThanOrEqual(MIN_COREPORTS);

    // It does NOT reach 'interactionPattern'. The real additive
    // interactionExcess here is NEGATIVE (≈ -0.0114), so it fails the tier gate
    // (interactionExcess > INT_ADD_TOL) under ANY non-negative tolerance,
    // including the calibrated INT_ADD_TOL = 0.015: warfarin and aspirin each
    // already report bleeding often on their own, so the pair's co-reporting
    // rate does not EXCEED the additive single-drug expectation — it falls just
    // under it. This is asserted, not forced: it is exactly the behavior that
    // motivates having an additive contrast at all (the multiplicative
    // interactionRatio of 0.38 likewise under-flags the pair; neither purely
    // rate-based contrast "proves" the clinically real interaction from
    // spontaneous-report proportions, which is why tier stops at co-reporting
    // and the interaction call is left to Phase-1 review with real controls).
    expect(signal.interactionExcess).toBeLessThanOrEqual(INT_ADD_TOL);
    expect(signal.tier).toBe("coReporting");
  });
});

describe("degenerate-case guards (external openFDA data must not yield NaN/Infinity)", () => {
  it("prr returns null when nAB = 0 (no exposed reports at all)", () => {
    const result = prr(0, 0, 100, 1_000_000);
    expect(result).toBeNull();
  });

  it("prr returns null when there are no unexposed-with-R reports (c <= 0)", () => {
    // nR - nABR = 0 => unexposed rate 0 => PRR would be +Infinity.
    const result = prr(50, 100, 50, 1_000_000);
    expect(result).toBeNull();
  });

  it("prr returns a finite positive number for a well-formed 2x2 table", () => {
    const result = prr(50, 100, 500, 1_000_000);
    expect(result).not.toBeNull();
    expect(Number.isFinite(result as number)).toBe(true);
    expect(result as number).toBeGreaterThan(0);
  });

  it("interactionRatio returns null in the pure-emergent case (nAR=0, nBR=0, nABR>0)", () => {
    // Neither drug alone co-reports R (pR_A = pR_B = 0), but the pair does.
    // The multiplicative expectation is 0, so the ratio would be +Infinity —
    // represented as null instead.
    const pR_AB = 10 / 100; // nABR=10, nAB=100
    const pR_A = 0; // nAR=0
    const pR_B = 0; // nBR=0
    const pR = 500 / 1_000_000;
    const ratio = interactionRatio(pR_AB, pR_A, pR_B, pR);
    expect(ratio).toBeNull();
  });

  it("interactionExcess stays finite AND positive in the pure-emergent case", () => {
    // The same emergent pattern is captured correctly by the additive
    // contrast: pR_AB - (0 + 0 - pR) = pR_AB + pR > 0, finite.
    const pR_AB = 10 / 100;
    const pR = 500 / 1_000_000;
    const excess = interactionExcess(pR_AB, 0, 0, pR);
    expect(Number.isFinite(excess)).toBe(true);
    expect(excess).toBeGreaterThan(0);
    expect(excess).toBeCloseTo(pR_AB + pR, 12);
  });

  it("computeReactionSignal yields null prr/interactionRatio (never NaN/Infinity) in the pure-emergent case", () => {
    // nAR=0, nBR=0, nABR>0: emergent-only co-reporting. nR-nABR must stay > 0
    // so prr is exercised on a valid 2x2 (here it is finite), while
    // interactionRatio is null. Neither is NaN or Infinity.
    const signal = computeReactionSignal("EMERGENT_REACTION", {
      N: 1_000_000,
      nA: 10_000,
      nB: 10_000,
      nAB: 100,
      nR: 500,
      nAR: 0,
      nBR: 0,
      nABR: 10,
    });

    expect(signal.interactionRatio).toBeNull();
    // prr here is a valid finite number (not one of the degenerate cases).
    expect(signal.prr).not.toBeNull();
    expect(Number.isFinite(signal.prr as number)).toBe(true);

    // Tier logic never sees a NaN/Infinity: omega025 and interactionExcess
    // are both finite.
    expect(Number.isFinite(signal.omega025)).toBe(true);
    expect(Number.isFinite(signal.interactionExcess)).toBe(true);
    expect(signal.interactionExcess).toBeGreaterThan(0);
  });
});

describe("boundary validation (bad upstream data must fail loudly)", () => {
  it("computeReactionSignal throws when nABR > nAB", () => {
    expect(() =>
      computeReactionSignal("BAD_REACTION", {
        N: 1_000_000,
        nA: 10_000,
        nB: 10_000,
        nAB: 100,
        nR: 500,
        nAR: 50,
        nBR: 50,
        nABR: 101, // nABR > nAB => impossible
      }),
    ).toThrow(/nABR .* > nAB/);
  });

  it("computeReactionSignal throws when nAB > N", () => {
    expect(() =>
      computeReactionSignal("BAD_REACTION", {
        N: 1_000,
        nA: 500,
        nB: 500,
        nAB: 2_000, // nAB > N => impossible
        nR: 100,
        nAR: 50,
        nBR: 50,
        nABR: 10,
      }),
    ).toThrow(/nAB .* > N/);
  });
});

describe("property tests", () => {
  it("omega increases as nABR rises above the expected count", () => {
    const expected = 100;
    const omegaLow = omega(90, expected);
    const omegaAtExpected = omega(100, expected);
    const omegaHigh = omega(200, expected);

    expect(omegaAtExpected).toBeGreaterThan(omegaLow);
    expect(omegaHigh).toBeGreaterThan(omegaAtExpected);
  });

  it("omega025 is always less than the point-estimate omega", () => {
    const cases: Array<{ nABR: number; expected: number }> = [
      { nABR: 5, expected: 2 },
      { nABR: 50, expected: 10 },
      { nABR: 360, expected: 67.66 },
      { nABR: 1, expected: 0.2 },
    ];

    for (const { nABR, expected } of cases) {
      const omegaValue = omega(nABR, expected);
      const omega025Value = omega025(nABR, expected);
      expect(omega025Value).toBeLessThan(omegaValue);
    }
  });

  it("MIN_COREPORTS is now a REAL, independent volume floor (unlike the old value of 3)", () => {
    // HISTORICAL NOTE (obsolete redundancy): with the Norén shrinkage
    // constants (3.3 and 2), omega025 > 0 is mathematically impossible for
    // nABR in {0,1,2}, so the OLD floor of 3 combined with an "omega025 > 0"
    // gate was inert — it added no constraint the statistical gate did not
    // already imply. MIN_COREPORTS is now 5, which IS an independent
    // constraint: a cell with nABR = 4 and an arbitrarily large omega025
    // (forced here by a vanishingly small expected) is still tier "none"
    // purely because it is below the volume floor.
    const nABR = MIN_COREPORTS - 1; // 4
    const vanishinglySmallExpected = 1e-9;

    // The statistical gate is wide open at nABR = 4: omega025 clears the
    // threshold easily.
    const omega025AtLimit = omega025(nABR, vanishinglySmallExpected);
    expect(omega025AtLimit).toBeGreaterThan(OMEGA_THRESHOLD);

    // ...yet the assembled signal is still tier "none" because nABR < floor.
    const signal = computeReactionSignal("TEST_REACTION", {
      N: 1_000_000,
      nA: 10_000,
      nB: 10_000,
      nAB: 100,
      nR: 100,
      nAR: 50,
      nBR: 50,
      nABR,
    });

    expect(signal.omega025).toBeGreaterThan(OMEGA_THRESHOLD);
    expect(signal.nABR).toBeLessThan(MIN_COREPORTS);
    expect(signal.tier).toBe("none");
    expect(signal.isSignal).toBe(false);
  });

  it("isSignal is true at MIN_COREPORTS when the disproportionality clears the threshold", () => {
    // At nABR = MIN_COREPORTS (=5), omega025 can clear OMEGA_THRESHOLD
    // provided `expected` is small enough. This confirms the statistical gate
    // is satisfiable right at the volume floor, and that computeReactionSignal
    // reports isSignal = true (tier != "none") there.
    const signal = computeReactionSignal("TEST_REACTION", {
      N: 1_000_000,
      nA: 10_000,
      nB: 10_000,
      nAB: 20,
      nR: 20,
      nAR: 5,
      nBR: 5,
      nABR: MIN_COREPORTS,
    });

    expect(signal.omega025).toBeGreaterThan(OMEGA_THRESHOLD);
    expect(signal.nABR).toBeGreaterThanOrEqual(MIN_COREPORTS);
    expect(signal.tier).not.toBe("none");
    expect(signal.isSignal).toBe(true);
  });
});

describe("Phase-1 calibration regression (T2 null controls, T3 positive controls)", () => {
  // These are the Phase-1 controls the earlier stubs deferred, now pinned as
  // regression tests. Each row is a (omega025, nABR, interactionExcess) triple
  // taken from the real precomputed openFDA cells in lib/data/signals.json, fed
  // straight through the pure classifyTier() gate — no network. If a future
  // constant change (OMEGA_THRESHOLD / INT_ADD_TOL / MIN_COREPORTS) silently
  // re-breaks the control panel, one of these will fail.
  //
  // NOTE: signals.json stores omega025 + interactionExcess (not the raw
  // nAR/nBR), so these assert on classifyTier directly rather than
  // re-deriving from raw cells; the raw-cell math is already covered by the T1
  // tripwire above. These values are what the calibrated gate must reproduce.

  describe("T2 null control: the benign interactionPattern false-positives are gone", () => {
    // atorvastatin + metformin is the canonical benign null control. Pre-
    // calibration (INT_ADD_TOL = 0) it wrongly labeled these two background
    // reactions "interactionPattern" purely from a small positive additive
    // wobble. With INT_ADD_TOL = 0.015 they must NOT reach that tier.
    it("atorvastatin+metformin CONFUSIONAL STATE is NOT interactionPattern (INT +0.0063 < TOL)", () => {
      const tier = classifyTier(1.586, 689, 0.0062856);
      expect(tier).not.toBe("interactionPattern");
      expect(tier).toBe("coReporting");
    });

    it("atorvastatin+metformin FALL is NOT interactionPattern (INT +0.0077 < TOL)", () => {
      // FALL is now also dropped from SERIOUS_REACTIONS entirely, but even if
      // it were scored, +0.0077 must not clear the 0.015 tolerance.
      const tier = classifyTier(1.58, 1368, 0.00773);
      expect(tier).not.toBe("interactionPattern");
    });
  });

  describe("T3 positive controls: famous interactions surface correctly", () => {
    it("warfarin+aspirin INR INCREASED is a strong coReporting signal (om025 5.54)", () => {
      // The strongest REAL warfarin+aspirin signal. Additive excess is negative
      // (both drugs already report bleeding alone), so it is coReporting, not
      // interactionPattern — the honest, non-forced outcome.
      const tier = classifyTier(5.539, 969, -0.012926);
      expect(tier).toBe("coReporting");
    });

    it("warfarin+aspirin GI HAEMORRHAGE is a strong coReporting signal (om025 3.35)", () => {
      const tier = classifyTier(3.345, 617, -0.00114);
      expect(tier).toBe("coReporting");
    });

    it("digoxin+amiodarone TORSADE DE POINTES surfaces as interactionPattern (INT +0.027 > TOL)", () => {
      // The canonical conduction synergy: super-additive above the tolerance.
      const tier = classifyTier(4.757, 32, 0.027106);
      expect(tier).toBe("interactionPattern");
    });

    it("digoxin+amiodarone QT PROLONGED surfaces as interactionPattern (INT +0.018 > TOL)", () => {
      const tier = classifyTier(3.524, 31, 0.01763);
      expect(tier).toBe("interactionPattern");
    });

    it("tramadol+sertraline SEROTONIN SYNDROME is (honestly) a strong coReporting signal, not interactionPattern", () => {
      // A real, famous interaction whose ADDITIVE excess (+0.0053) is genuinely
      // below the conservative tolerance, so it lands one tier down as an
      // unmistakable co-reporting signal (om025 4.05). Asserted, not forced:
      // capturing it as interactionPattern would require lowering INT_ADD_TOL
      // to ~0.005, which re-admits benign background noise. See INT_ADD_TOL doc.
      const tier = classifyTier(4.047, 38, 0.00532);
      expect(tier).toBe("coReporting");
    });
  });
});
