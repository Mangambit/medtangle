import type { DrugMeta, PairSignal } from "@/lib/schema";
import { formatCount } from "@/lib/format";
import { signalReactions, hasFlag } from "./pairLogic";
import { SignalBar } from "./SignalBar";
import { SignalGauge } from "./SignalGauge";
import { ReadingLine } from "./ReadingLine";
import { EmptyReadout } from "./EmptyReadout";
import { VerifyLink } from "./VerifyLink";

type Props = {
  pair: PairSignal;
  index: Map<string, DrugMeta>;
};

/*
 * The instrument's hero unit for one selected pair: the settling signal gauge
 * (maxOmega025), the plain-language reading, supporting co-report counts, and
 * the sorted signal-strength bars. When the pair has no signals above
 * threshold, the designed EmptyReadout takes over instead.
 *
 * `key` on this component (set by the parent to the pair identity) forces a
 * fresh mount per pair so the gauge/bar reveal animations replay on change.
 */
export function SignalReadout({ pair, index }: Props) {
  const reactions = signalReactions(pair);
  const drugADisplay = index.get(pair.drugA)?.display ?? pair.drugA;
  const drugBDisplay = index.get(pair.drugB)?.display ?? pair.drugB;
  const flagged = hasFlag(pair);
  const topSignal = reactions[0] ?? null;

  if (reactions.length === 0) {
    return (
      <EmptyReadout
        drugADisplay={drugADisplay}
        drugBDisplay={drugBDisplay}
        nAB={pair.nAB}
      />
    );
  }

  return (
    <output
      aria-label={`Signal readout for ${drugADisplay} and ${drugBDisplay}`}
      style={{ display: "block" }}
    >
      {/* Reading + gauge: instrument face on the right at wide widths. */}
      <div
        style={{
          display: "grid",
          gap: "clamp(1.5rem, 1rem + 3vw, 3.5rem)",
          gridTemplateColumns: "minmax(0, 1fr)",
          alignItems: "center",
          borderTop: "1px solid var(--line)",
          paddingTop: "clamp(1.5rem, 1rem + 2vw, 2.5rem)",
        }}
        className="readout-head"
      >
        <div style={{ display: "grid", gap: "1.1rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "0.6rem",
              flexWrap: "wrap",
            }}
          >
            <h2
              className="display"
              style={{
                fontSize: "var(--text-h2)",
                margin: 0,
                color: "var(--ink)",
              }}
            >
              <span className="readout" style={{ fontWeight: 700 }}>
                {drugADisplay}
              </span>{" "}
              <span
                className="display-italic"
                style={{ color: "var(--ink-faint)" }}
              >
                &amp;
              </span>{" "}
              <span className="readout" style={{ fontWeight: 700 }}>
                {drugBDisplay}
              </span>
            </h2>
            {flagged && (
              <span
                className="readout"
                style={{
                  fontSize: "var(--text-caption)",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--flag-ink)",
                  background: "var(--flag-soft)",
                  border: "1px solid var(--flag)",
                  padding: "0.2rem 0.5rem",
                  borderRadius: "2px",
                }}
              >
                interaction pattern present
              </span>
            )}
          </div>

          <ReadingLine
            drugADisplay={drugADisplay}
            drugBDisplay={drugBDisplay}
            topSignal={topSignal}
          />

          <dl
            className="readout"
            style={{
              display: "flex",
              gap: "2rem",
              flexWrap: "wrap",
              margin: "0.3rem 0 0",
              fontSize: "var(--text-small)",
            }}
          >
            <div>
              <dt style={{ color: "var(--ink-faint)", fontSize: "var(--text-caption)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Co-reports (both drugs)
              </dt>
              <dd style={{ margin: 0, fontWeight: 700, color: "var(--ink)", fontSize: "var(--text-lead)" }}>
                {formatCount(pair.nAB)}
              </dd>
              <dd style={{ margin: "0.2rem 0 0" }}>
                <VerifyLink
                  drugA={pair.drugA}
                  drugB={pair.drugB}
                  count={formatCount(pair.nAB)}
                />
              </dd>
            </div>
            <div>
              <dt style={{ color: "var(--ink-faint)", fontSize: "var(--text-caption)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Reactions above threshold
              </dt>
              <dd style={{ margin: 0, fontWeight: 700, color: "var(--ink)", fontSize: "var(--text-lead)" }}>
                {formatCount(reactions.length)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="readout-gauge">
          <SignalGauge
            value={pair.maxOmega025}
            label={topSignal ? topSignal.reaction : ""}
            nAB={pair.nAB}
          />
        </div>
      </div>

      {/* Signal-strength bars, strongest first. */}
      <div style={{ marginTop: "clamp(1.5rem, 1rem + 2vw, 2.5rem)" }}>
        <h3
          style={{
            fontSize: "var(--text-caption)",
            textTransform: "uppercase",
            letterSpacing: "0.14em",
            color: "var(--ink-faint)",
            fontWeight: 600,
            margin: "0 0 0.4rem",
          }}
        >
          Reactions by signal strength (omega 0.025)
        </h3>
        <ul style={{ margin: 0, padding: 0, borderTop: "1px solid var(--line)" }}>
          {reactions.map((r, i) => (
            <SignalBar
              key={r.reaction}
              signal={r}
              index={i}
              drugA={pair.drugA}
              drugB={pair.drugB}
            />
          ))}
        </ul>
      </div>
    </output>
  );
}
