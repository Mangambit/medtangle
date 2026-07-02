"use client";

import type { DrugMeta } from "@/lib/schema";
import type { RegimenPair } from "@/lib/regimen";
import { formatOmega, formatCount } from "@/lib/format";
import { signalColor, signalBand } from "@/lib/signal-color";
import { TierBadge } from "@/components/instrument/TierBadge";
import { SignalReadout } from "@/components/instrument/SignalReadout";
import { ReactionExplainer } from "@/components/instrument/ReactionExplainer";
import { signalReactions, isLowSample } from "@/components/instrument/pairLogic";

type Props = {
  row: RegimenPair;
  index: Map<string, DrugMeta>;
  /** Rank position (1-based) for the leading index numeral. */
  rank: number;
  /** Whether this row is expanded to show the full readout. */
  open: boolean;
  onToggle: (id: string) => void;
};

/*
 * One row in the ranked watch-list. Collapsed, it is a scannable line: rank
 * numeral, the drug pair, the top signalled reaction, a tier badge (reused),
 * and a small heat rail with the peak omega025. Expanded, it reveals the FULL
 * existing SignalReadout for that pair (gauge, reading, bars) — the exact same
 * unit the two-drug flow shows, so the watch-list is a lens onto the readout,
 * not a reimplementation.
 *
 * Built on a real <button> summary + region for keyboard + screen-reader
 * support (aria-expanded / aria-controls). Colour is never the only channel:
 * every row carries the tier label text, the numeric omega025, and the strength
 * band word. "quiet"/"unknown" rows read calmly and cannot be expanded into a
 * gauge (there is nothing above threshold to show) — they state that plainly.
 */
export function WatchListRow({ row, index, rank, open, onToggle }: Props) {
  const aDisplay = index.get(row.aKey)?.display ?? row.aKey;
  const bDisplay = index.get(row.bKey)?.display ?? row.bKey;
  const hasSignal =
    row.klass === "interactionPattern" || row.klass === "coReporting";
  const bandWord = hasSignal ? signalBand(row.maxOmega025) : null;
  const railColor = hasSignal ? signalColor(row.maxOmega025) : "var(--line-strong)";
  const widthPct = hasSignal
    ? Math.max(6, Math.min(100, ((row.maxOmega025 - 0.5) / (6 - 0.5)) * 100))
    : 0;

  const regionId = `watch-${row.id.replace(/[^a-z0-9]/gi, "-")}`;
  const canExpand = hasSignal && row.pair !== null;

  // Co-report count (nABR) backing the peak signal, surfaced compactly so a
  // scanning reader sees the evidence base beside the strength. signalReactions
  // sorts by omega025 desc, so [0] is the reaction the peak omega025 reflects.
  const topReactionSignal =
    hasSignal && row.pair ? (signalReactions(row.pair)[0] ?? null) : null;
  const topNABR = topReactionSignal ? topReactionSignal.nABR : null;
  const topLowSample = topNABR !== null && isLowSample(topNABR);

  const tier =
    row.klass === "interactionPattern"
      ? "interactionPattern"
      : row.klass === "coReporting"
        ? "coReporting"
        : "none";

  return (
    <li
      style={{
        listStyle: "none",
        borderBottom: "1px solid var(--line)",
      }}
    >
      <button
        type="button"
        aria-expanded={canExpand ? open : undefined}
        aria-controls={canExpand ? regionId : undefined}
        disabled={!canExpand}
        onClick={() => canExpand && onToggle(row.id)}
        className="watch-row-summary"
        aria-label={
          `${aDisplay} and ${bDisplay}: ` +
          (hasSignal
            ? `${tierText(tier)}, peak omega 0.025 ${formatOmega(row.maxOmega025)}, ${bandWord}${topNABR !== null ? `, from ${formatCount(topNABR)} co-reports${topLowSample ? " (small sample)" : ""}` : ""}${canExpand ? " — expand for the full readout" : ""}`
            : row.klass === "quiet"
              ? "no co-reporting signal above threshold"
              : "no precomputed signal in this demo bundle")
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
           * For quiet / unknown rows there is no reaction to explain, so the
           * placeholder text stays inside the button as plain context. The
           * SIGNALLED reaction name is rendered as its own lay-explainer button
           * BELOW this button (buttons cannot nest) — see .watch-row-reaction-line.
           */}
          {!hasSignal && (
            <span className="watch-row-reaction">
              {row.klass === "quiet"
                ? "No reaction above threshold"
                : "Not in this demo bundle"}
            </span>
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
              color: hasSignal ? "var(--ink)" : "var(--ink-faint)",
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}
          >
            {hasSignal ? formatOmega(row.maxOmega025) : "—"}
          </span>
        </span>

        {canExpand && (
          <span className="watch-row-cue readout" aria-hidden="true">
            {open ? "−" : "+"}
          </span>
        )}
      </button>

      {hasSignal && row.topReaction && (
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

      {canExpand && open && row.pair && (
        <div
          id={regionId}
          role="region"
          aria-label={`Full signal readout for ${aDisplay} and ${bDisplay}`}
          style={{ padding: "0 0 1.4rem" }}
        >
          <SignalReadout pair={row.pair} index={index} />
        </div>
      )}
    </li>
  );
}

/** Text for the tier, for the row's aria-label. */
function tierText(
  tier: "none" | "coReporting" | "interactionPattern",
): string {
  if (tier === "interactionPattern") return "interaction-pattern signal";
  if (tier === "coReporting") return "co-reporting signal";
  return "no signal";
}
