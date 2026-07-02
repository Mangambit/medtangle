import type { ReactionSignal } from "@/lib/schema";
import { formatOmega, formatCount, formatRatio } from "@/lib/format";
import { VerifyLink } from "./VerifyLink";
import { isLowSample } from "./pairLogic";

type Props = {
  signal: ReactionSignal;
  /** Generic key of drug A on this pair — used to build the openFDA verify link. */
  drugA: string;
  /** Generic key of drug B on this pair. */
  drugB: string;
};

/*
 * The "why this tier" panel — makes the STATISTICS visible so the engine reads
 * as an engine, not a lookup. For the given reaction it surfaces the real
 * schema fields (omega025, nABR, prr) in mono, plus the tier-specific decisive
 * quantity:
 *   - interactionPattern: the additive interactionExcess, framed honestly as
 *     "+X.XXX beyond each drug alone" (the RERI-style super-additive excess).
 *   - coReporting: a note that the excess stays WITHIN single-drug rates — a
 *     disproportionality signal, not a super-additive one.
 * Small and elegant, never a data dump; the honest framing (co-reporting vs
 * interaction-pattern) is preserved verbatim.
 */
export function StatDetail({ signal, drugA, drugB }: Props) {
  const isFlag = signal.tier === "interactionPattern";
  const lowSample = isLowSample(signal.nABR);
  const excess = signal.interactionExcess;
  const excessStr = `${excess >= 0 ? "+" : "−"}${Math.abs(excess).toFixed(3)}`;

  return (
    <div
      style={{
        display: "grid",
        gap: "0.7rem",
        paddingTop: "0.9rem",
        borderTop: "1px dashed var(--line)",
      }}
    >
      <dl
        className="readout"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(7.5rem, 1fr))",
          gap: "0.7rem 1.4rem",
          margin: 0,
        }}
      >
        <Metric
          term="omega 0.025"
          value={formatOmega(signal.omega025)}
          hint="conservative disproportionality lower bound"
        />
        <Metric
          term="co-reports (nABR)"
          value={formatCount(signal.nABR)}
          hint={
            lowSample
              ? "reports with both drugs + this reaction — a small sample; omega 0.025 already shrinks for it"
              : "reports with both drugs + this reaction"
          }
          footer={
            <VerifyLink
              drugA={drugA}
              drugB={drugB}
              reaction={signal.reaction}
              count={formatCount(signal.nABR)}
            />
          }
        />
        <Metric
          term="PRR"
          value={formatRatio(signal.prr)}
          hint="proportional reporting ratio"
        />
      </dl>

      {/* The decisive, tier-specific line — honest framing. */}
      <p
        className="readout"
        style={{
          margin: 0,
          fontSize: "var(--text-small)",
          lineHeight: 1.5,
          color: isFlag ? "var(--flag-ink)" : "var(--ink-soft)",
        }}
      >
        {isFlag ? (
          <>
            Interaction-pattern tier: co-reporting sits{" "}
            <strong style={{ fontWeight: 700 }}>{excessStr}</strong> on the
            additive scale — that much{" "}
            <em className="display-italic">beyond what each drug shows alone</em>
            . A super-additive screening pattern.
          </>
        ) : (
          <>
            Co-reporting tier: the reaction is over-represented with this pair,
            but the excess stays{" "}
            <strong style={{ fontWeight: 700 }}>within</strong> what each drug
            reports on its own (additive excess {excessStr}). A
            disproportionality signal, confounded by co-prescription.
          </>
        )}
      </p>
    </div>
  );
}

function Metric({
  term,
  value,
  hint,
  footer,
}: {
  term: string;
  value: string;
  hint: string;
  /** Optional trailing slot (e.g. a "verify on openFDA" link under the count). */
  footer?: React.ReactNode;
}) {
  return (
    <div style={{ display: "grid", gap: "0.1rem", minWidth: 0 }}>
      <dt
        style={{
          fontSize: "var(--text-caption)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--ink-faint)",
        }}
      >
        {term}
      </dt>
      <dd
        style={{
          margin: 0,
          fontSize: "var(--text-lead)",
          fontWeight: 700,
          color: "var(--ink)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </dd>
      <dd
        style={{
          margin: 0,
          fontSize: "var(--text-caption)",
          color: "var(--ink-faint)",
          lineHeight: 1.4,
        }}
      >
        {hint}
      </dd>
      {footer && <dd style={{ margin: "0.15rem 0 0" }}>{footer}</dd>}
    </div>
  );
}
