"use client";

import type { RingleaderInsight } from "@/lib/regimen-insight";
import { formatCount } from "@/lib/format";

type Props = {
  insight: RingleaderInsight;
  /** Display name resolver for the ringleader's generic key. */
  display: string;
  /** Total flagged pairs in the regimen (the "N of your M" denominator). */
  totalPairs: number;
};

/*
 * RingleaderCallout — the single actionability insight above the ranked
 * watch-list: the one medication in the most SIGNALLED pairs, i.e. the drug
 * driving the most of this regimen's signals. It answers "so what, now what":
 * of everything below, this is the one to raise with a pharmacist first.
 *
 * On-brand + NOT alarming: a quiet raised panel with the reserved violet flag
 * as a left rail (the same violet grammar the interaction-pattern tier uses),
 * a small "start here" eyebrow, the drug name in the mono readout face, and the
 * real counts. Framing is a SCREENING SIGNAL throughout — "ask about" / "raise
 * with", never "stop", "change", or "dangerous". Colour is never the only
 * channel: the eyebrow text + the counts carry the meaning without hue.
 */
export function RingleaderCallout({ insight, display, totalPairs }: Props) {
  const { ringleader } = insight;
  const flaggedIn = ringleader.signalledPairs;
  const ipCount = ringleader.interactionPatternPairs;

  // A precise, honest fragment about WHICH kind of pairs, only when it adds
  // information (all-IP or some-IP). Pure co-reporting hubs skip it.
  let patternNote: React.ReactNode = null;
  if (ipCount > 0 && ipCount === flaggedIn) {
    patternNote = (
      <>
        {" "}
        — every one of them the rarer{" "}
        <span style={{ color: "var(--flag-ink)", fontWeight: 700 }}>
          interaction pattern
        </span>
      </>
    );
  } else if (ipCount > 0) {
    patternNote = (
      <>
        {" "}
        —{" "}
        <span style={{ color: "var(--flag-ink)", fontWeight: 700 }}>
          {formatCount(ipCount)} of them the rarer interaction pattern
        </span>
      </>
    );
  }

  return (
    <aside
      aria-label="Where to start"
      style={{
        display: "grid",
        gap: "0.5rem",
        padding: "0.95rem 1.05rem",
        background: "var(--ground-raised)",
        border: "1px solid var(--line-strong)",
        borderLeft: "3px solid var(--flag)",
        borderRadius: "8px",
        maxWidth: "62ch",
      }}
    >
      <p
        className="readout"
        style={{
          margin: 0,
          fontSize: "var(--text-caption)",
          fontWeight: 700,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "var(--flag-ink)",
        }}
      >
        Where to start
      </p>
      <p
        style={{
          margin: 0,
          fontSize: "var(--text-base)",
          lineHeight: 1.5,
          color: "var(--ink)",
        }}
      >
        <span className="readout" style={{ fontWeight: 700 }}>
          {display}
        </span>{" "}
        is in{" "}
        <strong style={{ fontWeight: 700 }}>
          {formatCount(flaggedIn)} of your {formatCount(totalPairs)} flagged
          pairs
        </strong>
        {patternNote} — the single medication driving the most signals in this
        regimen. A sensible first one to{" "}
        <strong style={{ fontWeight: 700 }}>ask a pharmacist about</strong>.
      </p>
    </aside>
  );
}
