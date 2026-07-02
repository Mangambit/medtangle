/**
 * scripts/verify-reference.ts
 *
 * Standalone, no-network sanity check: recomputes the Phase-0 tripwire
 * numbers (warfarin + aspirin -> HAEMORRHAGE) directly from
 * lib/stats/omega.ts and prints them next to the out-of-band Python
 * reference values, so a human reviewer can eyeball agreement without
 * running the test suite.
 *
 * Run with: npm run verify:ref  (tsx scripts/verify-reference.ts)
 */

import {
  expectedCrude,
  interactionRatio,
  omega,
  omega025,
} from "../lib/stats/omega";

// Verified, real, live-pulled openFDA cells for warfarin+aspirin -> HAEMORRHAGE.
const N = 20_328_575;
const nA = 126_794; // warfarin
const nB = 552_493; // aspirin
const nAB = 13_534; // warfarin AND aspirin
const nR = 101_630; // haemorrhage (any drug)
const nAR = 4_071; // warfarin AND haemorrhage
const nBR = 6_000; // aspirin AND haemorrhage
const nABR = 360; // warfarin AND aspirin AND haemorrhage

const REFERENCE = {
  expected: 67.66,
  omega: 2.4,
  omega025: 2.22,
  interactionRatio: 0.38,
};

function formatRow(label: string, computed: number, reference: number): string {
  const diff = computed - reference;
  return [
    label.padEnd(20),
    `computed=${computed.toFixed(4).padStart(10)}`,
    `reference≈${reference.toFixed(4).padStart(8)}`,
    `diff=${diff.toFixed(4)}`,
  ].join("  ");
}

function main(): void {
  const expected = expectedCrude(nAB, nR, N);
  const omegaValue = omega(nABR, expected);
  const omega025Value = omega025(nABR, expected);

  const pR_AB = nABR / nAB;
  const pR_A = nAR / nA;
  const pR_B = nBR / nB;
  const pR = nR / N;
  const interactionRatioValue = interactionRatio(pR_AB, pR_A, pR_B, pR);

  console.log("MedTangle Phase-0 tripwire: warfarin + aspirin -> HAEMORRHAGE");
  console.log("Input cells:", { N, nA, nB, nAB, nR, nAR, nBR, nABR });
  console.log("");
  console.log(formatRow("expectedCrude (E)", expected, REFERENCE.expected));
  console.log(formatRow("omega", omegaValue, REFERENCE.omega));
  console.log(formatRow("omega025", omega025Value, REFERENCE.omega025));
  console.log(
    formatRow("interactionRatio", interactionRatioValue ?? NaN, REFERENCE.interactionRatio),
  );
}

main();
