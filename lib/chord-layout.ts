/**
 * lib/chord-layout.ts
 *
 * Pure geometry + data derivation for the ChordAtlas "tangle" hero. No React,
 * no DOM, no hardcoded pairs or values — everything is computed from the
 * SignalsBundle passed in, so the layout stays correct as lib/data/signals.json
 * is regenerated (and as the drug set grows from 12 to ~50).
 *
 * WHAT THE ATLAS ENCODES (kept honest and consistent with the rest of the app):
 *   - One ARC per drug, evenly spaced around a ring.
 *   - One RIBBON per drug PAIR that carries a signal (tier !== "none"). Pairs
 *     with no signal draw NO ribbon — that is what keeps the picture from being
 *     a hairball.
 *   - Ribbon COLOR: the reserved --flag violet (FLAG_COLOR) for any pair that
 *     has an interactionPattern reaction; otherwise the heat colour of the
 *     pair's maxOmega025 via signal-color.ts. Flag ribbons are ordered LAST so
 *     they paint on top and the rare strong interactions pop.
 *   - Ribbon THICKNESS: encodes maxOmega025 (signal strength), mapped through
 *     the SAME fixed 0.5..6 heat domain as every other readout, so a thick
 *     ribbon means the same thing as a hot bar or a high gauge. We deliberately
 *     do NOT scale thickness by nAB (raw co-report volume): nAB spans three
 *     orders of magnitude and is dominated by co-prescription popularity, which
 *     would drown the signal the instrument is actually about.
 *
 * Angles are in DEGREES, 0 = straight up (12 o'clock), increasing CLOCKWISE —
 * matching the SignalGauge's polar() convention so both instruments read the
 * same way. All emitted coordinates are rounded to 2dp so the SVG strings are
 * byte-identical between server and client render (no hydration mismatch).
 */

import type { PairSignal, SignalTier } from "@/lib/schema";
import {
  signalColor,
  signalPosition,
  FLAG_COLOR,
} from "@/lib/signal-color";

/** Ribbon stroke width in viewBox units at the weak/strong ends of the domain. */
export const RIBBON_MIN_WIDTH = 1.1;
export const RIBBON_MAX_WIDTH = 7;
/** Gap between adjacent arc segments, in degrees. */
const ARC_GAP_DEG = 2.2;
/** Curviness of a ribbon: how far its control point is pulled toward centre. */
const RIBBON_PULL = 0.62;

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Point on a circle. deg: 0 = up (12 o'clock), increasing clockwise. */
export function polarPoint(
  cx: number,
  cy: number,
  r: number,
  deg: number,
): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: round2(cx + r * Math.cos(rad)), y: round2(cy + r * Math.sin(rad)) };
}

/** SVG arc path (outer stroke of a drug segment) from startDeg to endDeg. */
export function arcSegmentPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarPoint(cx, cy, r, startDeg);
  const end = polarPoint(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweep = endDeg > startDeg ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} ${sweep} ${end.x} ${end.y}`;
}

/** One labelled drug segment around the ring. */
export type ArcNode = {
  /** generic key (matches pair.drugA / pair.drugB). */
  key: string;
  /** Title-case display label. */
  display: string;
  /** Segment angular span, degrees (0 = up, clockwise). */
  startDeg: number;
  endDeg: number;
  /** Midpoint angle — where the label and ribbon endpoints anchor. */
  midDeg: number;
  /** How many signalled ribbons touch this drug (for hover summaries / sizing). */
  signalDegree: number;
  /** True if any incident pair carries an interactionPattern reaction. */
  hasFlag: boolean;
  /** Precomputed segment stroke path. */
  path: string;
  /** Label anchor point (just outside the ring) + whether to flip it upright. */
  label: {
    x: number;
    y: number;
    /** rotation to lay the label tangent-ish/radial and never upside-down. */
    rotation: number;
    anchor: "start" | "end";
  };
};

/** One ribbon between two signalled drugs. */
export type RibbonLink = {
  /** Stable id: sorted "a|b". */
  id: string;
  aKey: string;
  bKey: string;
  aDisplay: string;
  bDisplay: string;
  /** Strongest tier on the pair, for legend text. */
  tier: SignalTier;
  hasFlag: boolean;
  maxOmega025: number;
  nAB: number;
  /** Number of reactions above threshold on this pair. */
  signalCount: number;
  /** Stroke colour (heat or flag violet). */
  color: string;
  /** Stroke width in viewBox units (encodes maxOmega025). */
  width: number;
  /** Quadratic Bézier path connecting the two arc endpoints through centre. */
  path: string;
  /** 0..1 signal position — used for stagger ordering + opacity. */
  position: number;
};

export type ChordLayout = {
  arcs: ArcNode[];
  ribbons: RibbonLink[];
  /** Ring geometry, so the component and callers agree on the viewBox. */
  geometry: {
    size: number;
    cx: number;
    cy: number;
    ringRadius: number;
    labelRadius: number;
  };
  summary: {
    drugCount: number;
    signalledPairCount: number;
    flaggedPairCount: number;
  };
};

/** Map maxOmega025 -> ribbon stroke width across the fixed heat domain. */
function ribbonWidth(maxOmega025: number): number {
  const t = signalPosition(maxOmega025); // 0..1 on the same 0.5..6 domain
  return round2(RIBBON_MIN_WIDTH + t * (RIBBON_MAX_WIDTH - RIBBON_MIN_WIDTH));
}

/** True when a pair carries the rare interactionPattern tier anywhere. */
function pairHasFlag(pair: PairSignal): boolean {
  return pair.reactions.some((r) => r.tier === "interactionPattern");
}

/** Reactions above threshold on a pair. */
function pairSignalCount(pair: PairSignal): number {
  return pair.reactions.reduce((n, r) => (r.tier !== "none" ? n + 1 : n), 0);
}

/**
 * Therapeutic-class clustering order for the ring. Adjacent CLASSES share an
 * interaction theme, so a strong pair's ribbon stays SHORT and the picture reads
 * as clusters instead of an even crisscross: the bleeding group (anticoagulants
 * / antiplatelets / NSAIDs) flows into the CYP-inhibitor antimicrobials that
 * potentiate warfarin & statins, then the statin/lipid group, then the
 * cardiac / QT / electrolyte group, then the serotonergic CNS group, then the
 * metabolic outliers. Purely a DISPLAY order — no data, stat, or threshold
 * changes. Any generic not listed keeps its original relative position and is
 * appended after the known ones, so this stays correct as the drug set grows.
 */
const CLASS_ORDER: readonly string[] = [
  // Anticoagulants / antiplatelets (bleeding cluster)
  "warfarin",
  "apixaban",
  "aspirin",
  "clopidogrel",
  // NSAIDs (bleeding-adjacent)
  "ibuprofen",
  "naproxen",
  // CYP inhibitors / antimicrobials (potentiate warfarin + statins)
  "clarithromycin",
  "fluconazole",
  "trimethoprim",
  // Statins / lipid (rhabdomyolysis cluster)
  "simvastatin",
  "atorvastatin",
  "gemfibrozil",
  // Cardiac / QT + electrolyte
  "amiodarone",
  "digoxin",
  "ondansetron",
  "spironolactone",
  "lisinopril",
  // Serotonergic / CNS
  "sertraline",
  "linezolid",
  "tramadol",
  // Metabolic / antimetabolite outliers
  "metformin",
  "methotrexate",
] as const;

/**
 * Reorder drugs into therapeutic-class clusters for the ring (see CLASS_ORDER).
 * Stable and total: known generics take their class position; any unknown
 * generic keeps its incoming relative order and is appended after the known
 * ones. Pure — returns a new array, never mutates the input.
 */
export function orderDrugsByClass<T extends { generic: string }>(
  drugs: T[],
): T[] {
  const rank = new Map(CLASS_ORDER.map((g, i) => [g, i]));
  const known: T[] = [];
  const unknown: T[] = [];
  for (const d of drugs) {
    (rank.has(d.generic) ? known : unknown).push(d);
  }
  known.sort((a, b) => rank.get(a.generic)! - rank.get(b.generic)!);
  return [...known, ...unknown];
}

/**
 * Build the full atlas layout from the drug list + pair signals.
 *
 * Drugs are placed around the ring in THERAPEUTIC-CLASS order (see
 * orderDrugsByClass / CLASS_ORDER) so related drugs sit adjacent and strong
 * ribbons cluster; this is display-only and does not touch any data. Only pairs
 * with at least one signal produce a ribbon. Everything else is derived — no
 * pair or value is baked in.
 */
export function buildChordLayout(
  drugsInput: { generic: string; display: string }[],
  pairs: PairSignal[],
  size = 720,
): ChordLayout {
  const drugs = orderDrugsByClass(drugsInput);
  const cx = size / 2;
  const cy = size / 2;
  const ringRadius = round2(size * 0.375);
  const labelRadius = round2(ringRadius + size * 0.028);

  const n = drugs.length;
  const step = n > 0 ? 360 / n : 360;

  // Signalled degree + flag per drug, derived from the pairs.
  const degree = new Map<string, number>();
  const flag = new Map<string, boolean>();
  const displayOf = new Map(drugs.map((d) => [d.generic, d.display]));

  const signalledPairs = pairs.filter((p) => pairSignalCount(p) > 0);
  for (const p of signalledPairs) {
    degree.set(p.drugA, (degree.get(p.drugA) ?? 0) + 1);
    degree.set(p.drugB, (degree.get(p.drugB) ?? 0) + 1);
    if (pairHasFlag(p)) {
      flag.set(p.drugA, true);
      flag.set(p.drugB, true);
    }
  }

  const arcMid = new Map<string, number>();
  const arcs: ArcNode[] = drugs.map((d, i) => {
    const startDeg = round2(i * step + ARC_GAP_DEG / 2);
    const endDeg = round2((i + 1) * step - ARC_GAP_DEG / 2);
    const midDeg = round2((startDeg + endDeg) / 2);
    arcMid.set(d.generic, midDeg);

    const labelPt = polarPoint(cx, cy, labelRadius, midDeg);
    // Never upside-down: on the left half (mid between 180..360) flip 180deg
    // and anchor from the end so text reads outward-left.
    const onLeft = midDeg > 180;
    const rotation = round2(onLeft ? midDeg + 90 : midDeg - 90);

    return {
      key: d.generic,
      display: d.display,
      startDeg,
      endDeg,
      midDeg,
      signalDegree: degree.get(d.generic) ?? 0,
      hasFlag: flag.get(d.generic) ?? false,
      path: arcSegmentPath(cx, cy, ringRadius, startDeg, endDeg),
      label: {
        x: labelPt.x,
        y: labelPt.y,
        rotation,
        anchor: onLeft ? "end" : "start",
      },
    };
  });

  // Ribbons: one per signalled pair. Endpoints sit on the inner edge of the
  // ring at each drug's mid-angle; the curve is pulled toward centre.
  const innerR = round2(ringRadius - RIBBON_MAX_WIDTH * 0.75);
  const ribbons: RibbonLink[] = signalledPairs.map((p) => {
    const aMid = arcMid.get(p.drugA) ?? 0;
    const bMid = arcMid.get(p.drugB) ?? 0;
    const a = polarPoint(cx, cy, innerR, aMid);
    const b = polarPoint(cx, cy, innerR, bMid);
    // Control point: midpoint of the two anchors pulled toward the centre, so
    // chords bow inward. Near-diameter chords pass close to centre (long, rare
    // reach); short chords stay near the rim (local clusters).
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ctrlX = round2(cx + (mx - cx) * (1 - RIBBON_PULL));
    const ctrlY = round2(cy + (my - cy) * (1 - RIBBON_PULL));
    const flagged = pairHasFlag(p);

    return {
      id: [p.drugA, p.drugB].sort().join("|"),
      aKey: p.drugA,
      bKey: p.drugB,
      aDisplay: displayOf.get(p.drugA) ?? p.drugA,
      bDisplay: displayOf.get(p.drugB) ?? p.drugB,
      tier: flagged ? "interactionPattern" : "coReporting",
      hasFlag: flagged,
      maxOmega025: p.maxOmega025,
      nAB: p.nAB,
      signalCount: pairSignalCount(p),
      color: flagged ? FLAG_COLOR : signalColor(p.maxOmega025),
      width: ribbonWidth(p.maxOmega025),
      path: `M ${a.x} ${a.y} Q ${ctrlX} ${ctrlY} ${b.x} ${b.y}`,
      position: round2(signalPosition(p.maxOmega025)),
    };
  });

  // Paint order: weakest first, flags last (on top), so the rare strong
  // interaction ribbons are never buried under heat ribbons.
  ribbons.sort((x, y) => {
    if (x.hasFlag !== y.hasFlag) return x.hasFlag ? 1 : -1;
    return x.position - y.position;
  });

  return {
    arcs,
    ribbons,
    geometry: { size, cx, cy, ringRadius, labelRadius },
    summary: {
      drugCount: n,
      signalledPairCount: signalledPairs.length,
      flaggedPairCount: signalledPairs.filter(pairHasFlag).length,
    },
  };
}

/** Does this pair touch the given drug key? (hover highlight helper) */
export function ribbonTouches(link: RibbonLink, drugKey: string): boolean {
  return link.aKey === drugKey || link.bKey === drugKey;
}
