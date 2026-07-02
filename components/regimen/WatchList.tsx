"use client";

import { useState } from "react";
import type { DrugMeta, PairSignal } from "@/lib/schema";
import {
  rankRegimenPairs,
  summarizeRegimen,
  type RegimenPair,
} from "@/lib/regimen";
import { regimenRingleader } from "@/lib/regimen-insight";
import { formatCount } from "@/lib/format";
import { WatchListRow } from "./WatchListRow";
import { RingleaderCallout } from "./RingleaderCallout";

type Props = {
  regimen: string[];
  pairs: PairSignal[];
  index: Map<string, DrugMeta>;
};

/*
 * The ranked WATCH-LIST — regimen mode's payoff. It computes every intra-
 * regimen pair (pure lookup, no new data), ranks them worst-first (interaction
 * pattern → co-reporting → quiet), leads with one honest, plain-language
 * summary line, and lists each pair as an expandable row that opens into the
 * full existing SignalReadout.
 *
 * Framing stays a SCREENING SIGNAL throughout — never "dangerous"/"risk". When
 * nothing in the regimen carries a signal, a calm designed empty state takes
 * over instead of an empty table.
 */
export function WatchList({ regimen, pairs, index }: Props) {
  const ranked = rankRegimenPairs(regimen, pairs);
  const summary = summarizeRegimen(regimen, pairs);

  // The "so what, now what" reduction: the one drug in the most flagged pairs.
  // Null unless there is a clear hub (≥2 flagged pairs, clearly leads) — so a
  // 2-drug or diffuse regimen shows nothing spurious. Pure derivation.
  const ringleader = regimenRingleader(regimen, pairs);

  // Auto-open the single worst row so the readout is visible without a click;
  // the user can collapse it or open others. Keyed by pair id.
  const [openId, setOpenId] = useState<string | null>(
    summary.worst && summary.worst.klass !== "quiet" && summary.worst.klass !== "unknown"
      ? summary.worst.id
      : null,
  );

  const toggle = (id: string) =>
    setOpenId((cur) => (cur === id ? null : id));

  const noSignals = summary.signalledPairs === 0;

  return (
    <section aria-label="Regimen watch-list" style={{ display: "grid", gap: "1.4rem" }}>
      <SummaryLine summary={summary} noSignals={noSignals} />

      {ringleader && (
        <RingleaderCallout
          insight={ringleader}
          display={
            index.get(ringleader.ringleader.key)?.display ??
            ringleader.ringleader.key
          }
          totalPairs={summary.signalledPairs}
        />
      )}

      {noSignals ? (
        <CalmEmptyState pairCount={summary.pairCount} />
      ) : (
        <div>
          <div
            className="readout"
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: "1rem",
              flexWrap: "wrap",
              marginBottom: "0.2rem",
            }}
          >
            <h3
              style={{
                fontSize: "var(--text-caption)",
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                color: "var(--ink-faint)",
                fontWeight: 600,
                margin: 0,
              }}
            >
              Pairs by signal strength · worst first
            </h3>
            <span
              style={{
                fontSize: "var(--text-caption)",
                color: "var(--ink-faint)",
              }}
            >
              {formatCount(summary.pairCount)} pairs
            </span>
          </div>
          <ul
            style={{
              margin: 0,
              padding: 0,
              borderTop: "1px solid var(--line)",
            }}
          >
            {ranked.map((row, i) => (
              <WatchListRow
                key={row.id}
                row={row}
                index={index}
                rank={i + 1}
                open={openId === row.id}
                onToggle={toggle}
              />
            ))}
          </ul>
        </div>
      )}

      <p
        style={{
          fontSize: "var(--text-caption)",
          color: "var(--ink-faint)",
          margin: 0,
          maxWidth: "60ch",
          lineHeight: 1.5,
        }}
      >
        These are screening signals from spontaneous FAERS reports — confounded
        by co-prescription, not measures of risk, causation, or incidence, and
        not medical advice. Absence of a signal is not evidence of safety.
      </p>
    </section>
  );
}

/*
 * The honest one-line summary. Reads like "3 of your 6 medications form pairs
 * with an interaction-pattern signal worth asking a pharmacist about." Falls
 * back through co-reporting-only and no-signal phrasings. Never says
 * "dangerous"/"risk".
 */
function SummaryLine({
  summary,
  noSignals,
}: {
  summary: ReturnType<typeof summarizeRegimen>;
  noSignals: boolean;
}) {
  const { drugCount, drugsInSignal, flaggedPairs, signalledPairs } = summary;

  let lead: React.ReactNode;
  if (noSignals) {
    lead = (
      <>
        None of your {formatCount(drugCount)} medications form a pair with a
        co-reporting signal in this bundle.
      </>
    );
  } else if (flaggedPairs > 0) {
    lead = (
      <>
        <strong style={{ fontWeight: 700 }}>
          {formatCount(drugsInSignal)} of your {formatCount(drugCount)}{" "}
          medications
        </strong>{" "}
        form pairs with a signal —{" "}
        <span style={{ color: "var(--flag-ink)", fontWeight: 700 }}>
          {formatCount(flaggedPairs)}{" "}
          {flaggedPairs === 1 ? "pair carries" : "pairs carry"} the rarer
          interaction pattern
        </span>{" "}
        worth asking a pharmacist about.
      </>
    );
  } else {
    lead = (
      <>
        <strong style={{ fontWeight: 700 }}>
          {formatCount(drugsInSignal)} of your {formatCount(drugCount)}{" "}
          medications
        </strong>{" "}
        form{" "}
        {signalledPairs === 1
          ? "a pair with a co-reporting signal"
          : `${formatCount(signalledPairs)} pairs with a co-reporting signal`}{" "}
        worth a closer look.
      </>
    );
  }

  return (
    <p
      style={{
        fontSize: "var(--text-lead)",
        lineHeight: 1.5,
        color: "var(--ink)",
        maxWidth: "60ch",
        margin: 0,
      }}
    >
      {lead}
    </p>
  );
}

/*
 * Calm, designed empty state for a regimen whose pairs are all quiet — spoken
 * in the instrument's own voice, not an error. Still honest: absence of a
 * signal is not safety.
 */
function CalmEmptyState({ pairCount }: { pairCount: number }) {
  return (
    <div
      style={{
        borderTop: "1px solid var(--line)",
        paddingTop: "1.6rem",
        display: "grid",
        gap: "0.7rem",
        maxWidth: "56ch",
      }}
    >
      <p
        className="display"
        style={{ fontSize: "var(--text-h3)", color: "var(--ink)", margin: 0 }}
      >
        No co-reporting signal across these pairs.
      </p>
      <p
        style={{
          fontSize: "var(--text-base)",
          color: "var(--ink-soft)",
          margin: 0,
        }}
      >
        Across the {formatCount(pairCount)}{" "}
        {pairCount === 1 ? "pair" : "pairs"} in this list, no reaction stands out
        beyond what the database&rsquo;s noise would produce. That is not a
        clean bill of health — spontaneous-report signals miss much, and absence
        of a signal is not evidence of safety. Add or swap a medication to
        explore further.
      </p>
    </div>
  );
}

export type { RegimenPair };
