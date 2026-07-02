"use client";

import { useId, useMemo, useState } from "react";
import type { DrugMeta, PairSignal } from "@/lib/schema";
import { formatCount, formatOmega, tierLabel } from "@/lib/format";
import {
  buildChordLayout,
  ribbonTouches,
  type RibbonLink,
} from "@/lib/chord-layout";

type Props = {
  drugs: DrugMeta[];
  pairs: PairSignal[];
  /** Current selection, so the atlas mirrors the DrugSlots below. */
  drugA: string | null;
  drugB: string | null;
  /** Select a resolved pair (a ribbon click) — drives the shared readout. */
  onSelectPair: (aKey: string, bKey: string) => void;
  /** Select a single drug (an arc click) — fills the next empty slot. */
  onSelectDrug: (key: string) => void;
  /**
   * Regimen spotlight: when non-empty, ONLY these drug keys and the ribbons
   * running BETWEEN them stay lit; everything else dims. Turns the whole-atlas
   * hero into "here is your regimen inside the tangle". Undefined/empty = the
   * normal single-pair behaviour (hover + selection spotlight).
   */
  spotlightKeys?: Set<string>;
};

/*
 * ChordAtlas — the MedTangle "tangle" hero. A radial chord diagram of every
 * tracked drug (arcs) and every SIGNALLED pair (ribbons). It is the visual
 * anchor of the page and an alternate way to drive the SAME selection state the
 * DrugSlots use: clicking a ribbon selects that pair; clicking an arc fills the
 * next empty slot. Hover an arc to spotlight its ribbons.
 *
 * Honest encoding (see lib/chord-layout.ts): ribbon THICKNESS + heat COLOUR
 * both track maxOmega025 on the fixed 0.5..6 domain; the reserved violet flag
 * paints on top for any pair with an interactionPattern reaction. Non-signalled
 * pairs draw nothing.
 *
 * Motion: ribbons stroke-dash reveal in staged order, the needle-style settle
 * easing, all gated behind prefers-reduced-motion (static when reduced).
 * A11y: the SVG is role="img" with a summarising label; the ranked readout +
 * DrugSlots below remain the full keyboard path, and tier meaning is surfaced
 * as text on hover/selection — never colour alone.
 */
export function ChordAtlas({
  drugs,
  pairs,
  drugA,
  drugB,
  onSelectPair,
  onSelectDrug,
  spotlightKeys,
}: Props) {
  const titleId = useId();
  const layout = useMemo(
    () => buildChordLayout(drugs, pairs),
    [drugs, pairs],
  );
  const { arcs, ribbons, geometry, summary } = layout;
  const { size, cx, cy, ringRadius } = geometry;

  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [hoverRibbon, setHoverRibbon] = useState<string | null>(null);

  const selectedId =
    drugA && drugB ? [drugA, drugB].sort().join("|") : null;

  // Regimen spotlight is active only when at least two drugs are listed (a
  // single drug has no threads to trace). When active it overrides the
  // hover/selection spotlight so the picture reads as "your regimen".
  const spotlightActive = Boolean(spotlightKeys && spotlightKeys.size >= 2);
  const inSpotlight = (key: string): boolean =>
    spotlightActive ? spotlightKeys!.has(key) : false;

  // Which drug is "active" for spotlighting: hovered arc, else a selected drug.
  const activeKey = hoverKey ?? (drugA && !drugB ? drugA : null);

  const summaryLabel =
    `Signal atlas: ${summary.drugCount} drugs, ` +
    `${summary.signalledPairCount} signalled pairs, ` +
    `${summary.flaggedPairCount} with an interaction pattern. ` +
    `Ribbon thickness and colour show co-reporting signal strength; ` +
    `violet marks the rarer interaction-pattern pairs.`;

  // Degenerate fallback: nothing to draw. The parent still renders the ranked
  // readout + slots, so we simply render nothing here.
  if (arcs.length === 0 || ribbons.length === 0) return null;

  /*
   * REST-STATE RULE (de-hairball): at rest — no regimen spotlight, no selection,
   * nothing hovered — the ring draws ONLY the interaction-pattern ribbons (the
   * ~114 violet threads). That is the meaningful, categorically-distinct
   * structure; the ~90 co-reporting threads stay HIDDEN so the 3-second glance
   * lands on the focal story, not an even mush. Hovering a drug arc reveals its
   * FULL thread set (co-reporting included); the ≥2-drug regimen spotlight is
   * unchanged. All ribbons stay in the DOM so the staged draw-in and the
   * opacity transitions still play (hovered co-reporting threads fade in).
   */
  function ribbonState(
    link: RibbonLink,
  ): "active" | "dim" | "rest" | "hidden" {
    // Regimen spotlight wins: only threads whose BOTH ends are in the regimen
    // stay lit; a hovered regimen ribbon still reads as fully active.
    if (spotlightActive) {
      if (hoverRibbon && link.id === hoverRibbon) return "active";
      return inSpotlight(link.aKey) && inSpotlight(link.bKey) ? "active" : "dim";
    }
    if (selectedId && link.id === selectedId) return "active";
    if (hoverRibbon && link.id === hoverRibbon) return "active";
    if (activeKey) return ribbonTouches(link, activeKey) ? "active" : "dim";
    if (selectedId || hoverRibbon) return "dim";
    // True rest: interaction-pattern threads read; co-reporting threads hide.
    return link.hasFlag ? "rest" : "hidden";
  }

  const totalRibbons = ribbons.length;

  return (
    <figure
      style={{
        margin: 0,
        display: "grid",
        gap: "0.9rem",
        justifyItems: "center",
      }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        role="img"
        aria-labelledby={titleId}
        style={{
          maxWidth: "min(100%, 34rem)",
          height: "auto",
          overflow: "visible",
          touchAction: "manipulation",
        }}
        onMouseLeave={() => {
          setHoverKey(null);
          setHoverRibbon(null);
        }}
      >
        <title id={titleId}>{summaryLabel}</title>

        {/* RIBBONS — painted weakest-first, flags on top (see layout sort).
            Draw-in + hover fade are pure CSS (.atlas-ribbon in globals.css),
            gated by the global reduced-motion rule; opacity is set per-state so
            hovering a drug spotlights its threads and dims the rest. */}
        <g fill="none" strokeLinecap="round">
          {ribbons.map((link, i) => {
            const state = ribbonState(link);
            const opacity =
              state === "active"
                ? 0.96
                : state === "dim"
                  ? 0.08
                  : state === "hidden"
                    ? 0
                    : 0.62;
            // Hidden (co-reporting at rest) threads are invisible AND inert, so
            // the only rest-state hover/click targets are the violet threads
            // that are actually drawn. Incident co-reporting threads still light
            // up via the ARC hover (which flips them to "active").
            const inert = state === "hidden";
            const dashLen = 2 * (size + ringRadius);
            // Each ribbon draws in slightly later for a staged reveal.
            const delay = `${120 + Math.round((i / totalRibbons) * 620)}ms`;
            return (
              <path
                key={link.id}
                className="atlas-ribbon"
                d={link.path}
                stroke={link.color}
                strokeWidth={link.width}
                strokeDasharray={dashLen}
                opacity={opacity}
                style={
                  {
                    "--ribbon-dash": `${dashLen}`,
                    animationDelay: delay,
                    pointerEvents: inert ? "none" : undefined,
                  } as React.CSSProperties
                }
                onMouseEnter={() => setHoverRibbon(link.id)}
                onMouseLeave={() => setHoverRibbon(null)}
                onClick={() => onSelectPair(link.aKey, link.bKey)}
              >
                <title>{`${link.aDisplay} + ${link.bDisplay} — ${tierLabel(link.tier)}, peak omega 0.025 ${formatOmega(link.maxOmega025)}, ${pluralize(link.signalCount, "reaction")} above threshold`}</title>
              </path>
            );
          })}
        </g>

        {/* ARCS — one per drug. Hover to spotlight incident ribbons; when a
            regimen is active, the regimen's arcs stay lit and the rest dim. */}
        <g>
          {arcs.map((arc) => {
            const inReg = inSpotlight(arc.key);
            const isActive = spotlightActive
              ? inReg
              : activeKey === arc.key;
            const isSelected = spotlightActive
              ? inReg
              : arc.key === drugA || arc.key === drugB;
            const dim = spotlightActive
              ? !inReg
              : Boolean(activeKey) && !isActive && !isSelected;
            const strokeColor = arc.hasFlag
              ? "var(--flag)"
              : "var(--line-strong)";
            return (
              <g key={arc.key}>
                <path
                  className="atlas-arc"
                  d={arc.path}
                  fill="none"
                  stroke={
                    isActive || isSelected ? "var(--ink)" : strokeColor
                  }
                  strokeWidth={isActive || isSelected ? 9 : 6}
                  strokeLinecap="butt"
                  opacity={dim ? 0.3 : 1}
                  onMouseEnter={() => setHoverKey(arc.key)}
                  onMouseLeave={() => setHoverKey(null)}
                  onClick={() => onSelectDrug(arc.key)}
                >
                  <title>{`${arc.display} — ${pluralize(arc.signalDegree, "signalled pair")}${arc.hasFlag ? ", carries an interaction pattern" : ""}. Click to add to the selection.`}</title>
                </path>
                <text
                  className="readout atlas-arc-label"
                  x={arc.label.x}
                  y={arc.label.y}
                  transform={`rotate(${arc.label.rotation} ${arc.label.x} ${arc.label.y})`}
                  textAnchor={arc.label.anchor}
                  dominantBaseline="middle"
                  fill={
                    dim
                      ? "var(--ink-faint)"
                      : isActive || isSelected
                        ? "var(--ink)"
                        : "var(--ink-soft)"
                  }
                  style={{
                    fontSize: labelFontSize(arcs.length),
                    fontWeight: isActive || isSelected ? 700 : 500,
                    letterSpacing: "0.02em",
                  }}
                >
                  {truncateLabel(arc.display, arcs.length)}
                </text>
              </g>
            );
          })}
        </g>

        {/* Quiet centre mark — a still instrument hub. */}
        <circle cx={cx} cy={cy} r={2.4} fill="var(--ink-faint)" />
      </svg>

      <figcaption
        className="readout"
        aria-hidden="true"
        style={{
          fontSize: "var(--text-caption)",
          color: "var(--ink-faint)",
          textAlign: "center",
          letterSpacing: "0.04em",
          maxWidth: "40ch",
          lineHeight: 1.5,
        }}
      >
        {hoverRibbon
          ? ribbonCaption(ribbons, hoverRibbon)
          : spotlightActive
            ? "Your regimen’s threads spotlit · hover a drug to trace its full signal set"
            : activeKey
              ? "Tracing every signal on this drug · click a thread to read the pair"
              : `Showing ${formatCount(summary.flaggedPairCount)} interaction-pattern threads · hover a drug for all its signals`}
      </figcaption>
    </figure>
  );
}

/** Caption text for a hovered ribbon — tier meaning as text, never colour alone. */
function ribbonCaption(ribbons: RibbonLink[], id: string): string {
  const link = ribbons.find((r) => r.id === id);
  if (!link) return "";
  return (
    `${link.aDisplay} + ${link.bDisplay} · ${tierLabel(link.tier)} · ` +
    `peak omega 0.025 ${formatOmega(link.maxOmega025)}`
  );
}

/**
 * "N noun" with correct singular/plural — "1 reaction", "13 reactions".
 * Adds a plain "s" unless an explicit plural form is given (keeps the shared
 * formatCount for the number itself, so counts stay comma-grouped).
 */
function pluralize(count: number, singular: string, plural?: string): string {
  const noun = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${formatCount(count)} ${noun}`;
}

/** Font size scales down as the ring gets crowded (12 -> ~50 drugs). */
function labelFontSize(count: number): string {
  if (count <= 16) return "15px";
  if (count <= 28) return "12px";
  if (count <= 40) return "10px";
  return "8.5px";
}

/** Shorten labels on a crowded ring so they stay legible without overlap. */
function truncateLabel(display: string, count: number): string {
  if (count <= 20) return display;
  const max = count <= 34 ? 10 : 7;
  return display.length > max ? `${display.slice(0, max - 1)}…` : display;
}
