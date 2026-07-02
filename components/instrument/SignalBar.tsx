import type { ReactionSignal } from "@/lib/schema";
import { signalPosition, signalColor, signalBand } from "@/lib/signal-color";
import { formatOmega, formatCount, formatReaction } from "@/lib/format";
import { TierBadge } from "./TierBadge";
import { StatDetail } from "./StatDetail";
import { ReactionExplainer } from "./ReactionExplainer";
import { isLowSample, LOW_SAMPLE_NABR } from "./pairLogic";

type Props = {
  signal: ReactionSignal;
  /** Reveal stagger index — later bars settle in slightly later. */
  index: number;
  /** Generic key of drug A on this pair — used to build the openFDA verify link. */
  drugA: string;
  /** Generic key of drug B on this pair. */
  drugB: string;
};

/*
 * One reaction rendered as a horizontal signal-strength bar. Width AND colour
 * both encode omega025 (via lib/signal-color), but the reading never depends
 * on hue: the reaction term, the numeric omega025, the strength band word, and
 * the text tier badge all carry the meaning independently. Long MedDRA terms
 * wrap rather than overflow. The bar SETTLES into place (scaleX 0 -> 1,
 * transform-only) and the whole animation is gated by prefers-reduced-motion
 * in globals.css.
 */
export function SignalBar({ signal, index, drugA, drugB }: Props) {
  const pos = signalPosition(signal.omega025);
  const color = signalColor(signal.omega025);
  const band = signalBand(signal.omega025);
  const isFlag = signal.tier === "interactionPattern";
  const lowSample = isLowSample(signal.nABR);
  const widthPct = Math.max(4, pos * 100); // floor so tiny signals stay visible
  const delay = `${Math.min(index, 8) * 55}ms`;

  return (
    <li
      style={{
        listStyle: "none",
        borderBottom: "1px solid var(--line)",
        animation: `settle-in var(--dur-normal) var(--ease-settle) both`,
        animationDelay: delay,
      }}
    >
      {/*
       * The reaction NAME is its own tappable lay-explainer, kept OUTSIDE the
       * <summary> below (a <button> may not nest inside <summary>). It carries
       * the plain-language "what's this?" view; the summary carries the technical
       * "why this tier?" stats — two independent affordances, one per reaction.
       */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "1rem",
          flexWrap: "wrap",
          paddingTop: "0.85rem",
        }}
      >
        <span
          style={{
            fontSize: "var(--text-small)",
            color: "var(--ink)",
            fontWeight: 700,
            minWidth: 0,
            flex: "1 1 12rem",
          }}
        >
          <ReactionExplainer
            reaction={signal.reaction}
            labelStyle={{ fontSize: "var(--text-small)" }}
          />
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <TierBadge tier={signal.tier} size="sm" />
          <span
            className="readout"
            aria-label={`omega 0.025 lower bound ${formatOmega(signal.omega025)}, ${band} signal`}
            style={{
              fontSize: "var(--text-lead)",
              fontWeight: 700,
              color: "var(--ink)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatOmega(signal.omega025)}
          </span>
        </span>
      </div>

      <details className="signal-bar-details">
        <summary
          className="signal-bar-summary"
          aria-label={`${formatReaction(signal.reaction)}: omega 0.025 ${formatOmega(signal.omega025)}, ${band}, from ${formatCount(signal.nABR)} co-reports${lowSample ? " (small sample)" : ""} — expand for the statistics behind the tier`}
        >
      {/* The strength rail + fill. Rail is a sunken track; fill grows from left. */}
      <div
        role="img"
        aria-label={`Signal strength ${band}, omega 0.025 ${formatOmega(signal.omega025)} on a 0.5 to 6 scale`}
        style={{
          position: "relative",
          height: "0.5rem",
          marginTop: "0.55rem",
          borderRadius: "999px",
          background: "var(--ground-sunken)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            width: `${widthPct}%`,
            transformOrigin: "left center",
            borderRadius: "999px",
            background: color,
            boxShadow: isFlag
              ? "inset 0 0 0 1.5px var(--flag)"
              : "none",
            animation: `bar-grow var(--dur-slow) var(--ease-settle) both`,
            animationDelay: delay,
          }}
        />
      </div>

      <div
        className="readout"
        style={{
          marginTop: "0.45rem",
          fontSize: "var(--text-caption)",
          color: "var(--ink-faint)",
          display: "flex",
          gap: "1.2rem",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span>{formatCount(signal.nABR)} co-reports</span>
        {lowSample && (
          <span
            title={`Fewer than ${LOW_SAMPLE_NABR} co-reports — the omega 0.025 lower bound already shrinks toward the noise floor to account for this`}
            style={{
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--ink-faint)",
              border: "1px solid var(--line-strong)",
              borderRadius: "2px",
              padding: "0.05rem 0.35rem",
            }}
          >
            small sample
          </span>
        )}
        {isFlag && (
          <span style={{ color: "var(--flag-ink)" }}>
            excess beyond each drug alone
          </span>
        )}
        <span
          className="signal-bar-cue"
          aria-hidden="true"
          style={{ marginLeft: "auto", color: "var(--ink-faint)" }}
        >
          why this tier
        </span>
      </div>
        </summary>

        <div style={{ padding: "0 0 0.85rem" }}>
          <StatDetail signal={signal} drugA={drugA} drugB={drugB} />
        </div>
      </details>
    </li>
  );
}
