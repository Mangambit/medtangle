"use client";

import type { DrugMeta } from "@/lib/schema";
import type { TopSignal } from "@/lib/top-signals";
import { formatCount, formatOmega } from "@/lib/format";
import { signalColor, signalBand, signalPosition } from "@/lib/signal-color";
import { TierBadge } from "@/components/instrument/TierBadge";
import { ReactionExplainer } from "@/components/instrument/ReactionExplainer";
import { signalReactions, isLowSample } from "@/components/instrument/pairLogic";

type Props = {
  /** Ranked rows across the whole atlas (already sliced to the top N). */
  rows: TopSignal[];
  index: Map<string, DrugMeta>;
  /** Total interaction-pattern pairs in the atlas, for the honest eyebrow. */
  flaggedPairCount: number;
  /** Total drugs in the atlas, for the honest eyebrow. */
  drugCount: number;
  /** Load a pair into the regimen — reuses the existing selection handler. */
  onSelectPair: (aKey: string, bKey: string) => void;
};

/*
 * TopSignalsHero — the empty-landing payload (the 3-second wow, zero clicks).
 *
 * A ranked list of the strongest INTERACTION-PATTERN pairs across the whole
 * 22-drug atlas (interaction-pattern first, co-reporting only as filler), each
 * row wearing the SAME visual language as the regimen WatchListRow: a rank
 * numeral, the drug pair in mono, its top signalled reaction, a reused TierBadge,
 * and the peak omega025 with a heat rail (reused signal-color). Every row is a
 * real <button>: clicking it loads that pair as the regimen via the existing
 * selection handler, so it flows straight into the watch-list / readout.
 *
 * Colour is never the only channel: every row carries the tier label text, the
 * numeric omega025, and the strength-band word (in the aria-label). Reuses the
 * watch-row grid classes from globals.css so the layout stays overflow-free at
 * 375px (the metric block drops under the body on narrow screens).
 */
export function TopSignalsHero({
  rows,
  index,
  flaggedPairCount,
  drugCount,
  onSelectPair,
}: Props) {
  if (rows.length === 0) return null;

  return (
    <section aria-label="Strongest signals in the atlas" style={{ display: "grid", gap: "1.1rem" }}>
      <div style={{ display: "grid", gap: "0.5rem", maxWidth: "62ch" }}>
        <p
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            margin: 0,
          }}
        >
          Strongest signals in the {formatCount(drugCount)}-drug atlas
        </p>
        <p
          style={{
            fontSize: "var(--text-lead)",
            lineHeight: 1.5,
            color: "var(--ink)",
            margin: 0,
          }}
        >
          The {formatCount(flaggedPairCount)} pairs carrying the rarer{" "}
          <span style={{ color: "var(--flag-ink)", fontWeight: 700 }}>
            interaction pattern
          </span>{" "}
          lead the ranking. Click any to explore it, or list your own medications
          above.
        </p>
      </div>

      <ul
        style={{
          margin: 0,
          padding: 0,
          listStyle: "none",
          borderTop: "1px solid var(--line)",
        }}
      >
        {rows.map((row, i) => (
          <TopSignalRow
            key={row.id}
            row={row}
            index={index}
            rank={i + 1}
            onSelectPair={onSelectPair}
          />
        ))}
      </ul>

      <p
        style={{
          fontSize: "var(--text-caption)",
          color: "var(--ink-faint)",
          margin: 0,
          maxWidth: "60ch",
          lineHeight: 1.5,
        }}
      >
        These are screening signals from spontaneous FAERS reports — confounded by
        co-prescription, not measures of risk, causation, or incidence, and not
        medical advice.
      </p>
    </section>
  );
}

/*
 * One ranked row. A real <button> (whole row is the click target) that loads the
 * pair into the regimen. Mirrors the collapsed WatchListRow line so the two
 * surfaces read as one instrument, but its action is "load", not "expand".
 */
function TopSignalRow({
  row,
  index,
  rank,
  onSelectPair,
}: {
  row: TopSignal;
  index: Map<string, DrugMeta>;
  rank: number;
  onSelectPair: (aKey: string, bKey: string) => void;
}) {
  const aDisplay = index.get(row.aKey)?.display ?? row.aKey;
  const bDisplay = index.get(row.bKey)?.display ?? row.bKey;
  const band = signalBand(row.maxOmega025);
  const railColor = signalColor(row.maxOmega025);
  const widthPct = Math.max(6, Math.min(100, signalPosition(row.maxOmega025) * 100));

  const tier =
    row.klass === "interactionPattern" ? "interactionPattern" : "coReporting";
  const tierWord =
    tier === "interactionPattern"
      ? "interaction-pattern signal"
      : "co-reporting signal";

  // Co-report count (nABR) behind the peak signal — surfaced compactly beside
  // the reaction so the strength number always carries its evidence base.
  const topReactionSignal = signalReactions(row.pair)[0] ?? null;
  const topNABR = topReactionSignal ? topReactionSignal.nABR : null;
  const topLowSample = topNABR !== null && isLowSample(topNABR);

  return (
    <li style={{ listStyle: "none", borderBottom: "1px solid var(--line)" }}>
      <button
        type="button"
        onClick={() => onSelectPair(row.aKey, row.bKey)}
        className="watch-row-summary"
        aria-label={
          `${aDisplay} and ${bDisplay}: ${tierWord}, ` +
          `peak omega 0.025 ${formatOmega(row.maxOmega025)}, ${band}` +
          (topNABR !== null
            ? `, from ${formatCount(topNABR)} co-reports${topLowSample ? " (small sample)" : ""}`
            : "") +
          ` — load this pair`
        }
      >
        <span className="watch-row-rank readout" aria-hidden="true">
          {rank}
        </span>

        <span className="watch-row-body">
          <span className="watch-row-line1">
            <span
              className="readout"
              style={{
                fontSize: "var(--text-base)",
                fontWeight: 700,
                color: "var(--ink)",
                overflowWrap: "anywhere",
              }}
            >
              {aDisplay}{" "}
              <span
                className="display-italic"
                style={{ color: "var(--ink-faint)", fontWeight: 400 }}
              >
                &amp;
              </span>{" "}
              {bDisplay}
            </span>
            <TierBadge tier={tier} size="sm" />
          </span>

          {/*
           * No reaction name to explain in the rare no-top-reaction case: keep
           * the plain fallback inside the button. The reaction NAME (when present)
           * is its own lay-explainer button rendered BELOW this row button — a
           * <button> cannot nest inside another <button>.
           */}
          {!row.topReaction && (
            <span className="watch-row-reaction">Signal above threshold</span>
          )}
        </span>

        <span className="watch-row-metric">
          <span
            role="img"
            aria-hidden="true"
            style={{
              position: "relative",
              display: "block",
              height: "0.4rem",
              width: "100%",
              borderRadius: "999px",
              background: "var(--ground-sunken)",
              overflow: "hidden",
            }}
          >
            <span
              style={{
                position: "absolute",
                insetBlock: 0,
                left: 0,
                width: `${widthPct}%`,
                borderRadius: "999px",
                background: railColor,
              }}
            />
          </span>
          <span
            className="readout"
            style={{
              fontSize: "var(--text-lead)",
              fontWeight: 700,
              color: "var(--ink)",
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}
          >
            {formatOmega(row.maxOmega025)}
          </span>
        </span>

        <span className="watch-row-cue readout" aria-hidden="true">
          {"›"}
        </span>
      </button>

      {row.topReaction && (
        <div className="watch-row-reaction-line">
          <ReactionExplainer
            reaction={row.topReaction}
            labelFont="body"
            labelStyle={{ fontSize: "var(--text-caption)" }}
          />
          {topNABR !== null && (
            <span
              className="readout"
              style={{
                marginLeft: "0.5rem",
                fontVariantNumeric: "tabular-nums",
                color: topLowSample ? "var(--ink-faint)" : "var(--ink-soft)",
              }}
            >
              n={formatCount(topNABR)}
              {topLowSample && (
                <span style={{ color: "var(--ink-faint)" }}> · small</span>
              )}
            </span>
          )}
        </div>
      )}
    </li>
  );
}
