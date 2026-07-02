import type { ReactionSignal } from "@/lib/schema";
import { formatReaction } from "@/lib/format";
import { signalBand } from "@/lib/signal-color";

type Props = {
  drugADisplay: string;
  drugBDisplay: string;
  /** The top signal reaction for this pair (already resolved), if any. */
  topSignal: ReactionSignal | null;
};

/*
 * The one-line, plain-language reading for a pair — honest framing, from the
 * user's side. It states what the strongest signal IS (a screening co-report
 * pattern), never "risk"/"safe"/"dangerous"/"interaction detector". The
 * interactionPattern tier gets its distinct, still-honest phrasing.
 */
export function ReadingLine({
  drugADisplay,
  drugBDisplay,
  topSignal,
}: Props) {
  if (!topSignal) return null;

  const reaction = formatReaction(topSignal.reaction);
  const band = signalBand(topSignal.omega025);
  const strength =
    band === "strong"
      ? "far more than expected"
      : band === "elevated"
        ? "more than expected"
        : "somewhat more than expected";

  const isFlag = topSignal.tier === "interactionPattern";

  return (
    <p
      style={{
        fontSize: "var(--text-lead)",
        lineHeight: 1.5,
        color: "var(--ink)",
        maxWidth: "58ch",
        margin: 0,
      }}
    >
      <span className="readout" style={{ fontWeight: 700 }}>
        {drugADisplay}
      </span>{" "}
      +{" "}
      <span className="readout" style={{ fontWeight: 700 }}>
        {drugBDisplay}
      </span>{" "}
      are co-reported with{" "}
      <span className="readout" style={{ fontWeight: 700 }}>
        {reaction}
      </span>{" "}
      {strength}
      {isFlag ? (
        <>
          {" "}
          — and the excess sits{" "}
          <em className="display-italic" style={{ color: "var(--flag-ink)" }}>
            beyond what each drug shows alone
          </em>
          , the rarer interaction pattern.
        </>
      ) : (
        "."
      )}{" "}
      This is a screening signal from spontaneous FAERS reports, not a validated
      interaction, a measure of risk, or medical advice.
    </p>
  );
}
