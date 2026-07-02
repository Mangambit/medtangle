import { formatCount } from "@/lib/format";

type Props = {
  drugADisplay: string;
  drugBDisplay: string;
  /** Co-report volume for the pair, shown as supporting context. */
  nAB: number;
};

/*
 * Designed empty state — shown when a chosen pair has no reaction above the
 * signal threshold. Spoken in the interface's own voice as an invitation, not
 * an error or a blank. Still carries the honest framing and the pair's
 * co-report volume so the reading is grounded.
 */
export function EmptyReadout({ drugADisplay, drugBDisplay, nAB }: Props) {
  return (
    <div
      style={{
        borderTop: "1px solid var(--line)",
        paddingTop: "2rem",
        display: "grid",
        gap: "0.8rem",
        maxWidth: "54ch",
      }}
    >
      <p
        className="display"
        style={{
          fontSize: "var(--text-h3)",
          color: "var(--ink)",
          margin: 0,
        }}
      >
        No co-reporting signal above threshold.
      </p>
      <p
        style={{
          fontSize: "var(--text-base)",
          color: "var(--ink-soft)",
          margin: 0,
        }}
      >
        <span className="readout" style={{ fontWeight: 700 }}>
          {drugADisplay}
        </span>{" "}
        and{" "}
        <span className="readout" style={{ fontWeight: 700 }}>
          {drugBDisplay}
        </span>{" "}
        appear together in{" "}
        <span className="readout" style={{ fontWeight: 700 }}>
          {formatCount(nAB)}
        </span>{" "}
        FAERS reports, but no single reaction stands out beyond what the
        database&rsquo;s noise would produce. Absence of a signal is not
        evidence of safety — try another pair.
      </p>
    </div>
  );
}
