"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DrugMeta, PairSignal } from "@/lib/schema";
import { ChordAtlas } from "@/components/atlas/ChordAtlas";
import { AtlasLegend } from "@/components/atlas/AtlasLegend";
import { SignalReadout } from "@/components/instrument/SignalReadout";
import { indexDrugs, findPair } from "@/components/instrument/pairLogic";
import {
  SAMPLE_REGIMEN,
  REGIMEN_MAX,
  addToRegimen,
  removeFromRegimen,
  toggleInRegimen,
  summarizeRegimen,
} from "@/lib/regimen";
import { regimenRingleader } from "@/lib/regimen-insight";
import { buildMedsQuery, regimenFromSearch } from "@/lib/regimen-url";
import { topSignals } from "@/lib/top-signals";
import { formatCount } from "@/lib/format";
import { MedicationInput } from "./MedicationInput";
import { MedicationChips } from "./MedicationChips";
import { WatchList } from "./WatchList";
import { TopSignalsHero } from "./TopSignalsHero";
import { CopyLink } from "./CopyLink";
import { ValidationPanel } from "@/components/ValidationPanel";

type Props = {
  drugs: DrugMeta[];
  pairs: PairSignal[];
};

/*
 * RegimenInstrument — the unified MedTangle experience.
 *
 * The user's MEDICATION LIST is the single source of truth. One "add
 * medication" typeahead grows a chip list; the readout below adapts to how many
 * drugs are listed:
 *   0 drugs → an empty prompt + "try a sample elderly regimen", with a live
 *             FEATURED pair as a never-blank example (mirrors the old landing).
 *   1 drug  → a prompt to add another (a pair needs two).
 *   2 drugs → the familiar single-pair SignalReadout — the two-drug flow, now
 *             just the smallest regimen (nothing about it is broken or lost).
 *   3–12    → the ranked WATCH-LIST across all C(N,2) intra-regimen pairs.
 *
 * The ChordAtlas is shared: whenever ≥2 drugs are listed it SPOTLIGHTS only the
 * regimen's arcs + the threads among them, dimming the rest — the tangle made
 * personal. Clicking an arc toggles that drug in/out of the regimen; clicking a
 * thread adds both its drugs. All state lives here; the pieces stay pure.
 */
export function RegimenInstrument({ drugs, pairs }: Props) {
  const index = useMemo(() => indexDrugs(drugs), [drugs]);

  // The empty-landing payload: the strongest interaction-pattern pairs across
  // the whole atlas, ranked. Pure derivation over the static bundle.
  const topRows = useMemo(() => topSignals(pairs), [pairs]);
  const flaggedPairCount = useMemo(
    () =>
      pairs.filter((p) =>
        p.reactions.some((r) => r.tier === "interactionPattern"),
      ).length,
    [pairs],
  );

  // Only sample keys that actually exist in the bundle (future-proof).
  const validDrugKeys = useMemo(
    () => new Set(drugs.map((d) => d.generic)),
    [drugs],
  );
  const sample = useMemo(
    () => SAMPLE_REGIMEN.filter((k) => validDrugKeys.has(k)),
    [validDrugKeys],
  );

  const [regimen, setRegimen] = useState<string[]>([]);

  /*
   * URL <-> regimen sync (the shareable / deep-link surface).
   *
   * Read once on mount from window.location so app/page.tsx stays a static
   * server component (no useSearchParams, so no Suspense bailout). We then write
   * regimen changes back with history.replaceState — a shallow update that the
   * Next router integrates with, so it never triggers a navigation/reload.
   *
   * `hydrated` gates the write-back effect: without it the first render (empty
   * regimen, pre-hydration) would replaceState an empty URL and clobber an
   * incoming ?meds= before we ever read it.
   */
  const hydrated = useRef(false);

  useEffect(() => {
    const fromUrl = regimenFromSearch(
      window.location.search,
      validDrugKeys,
      REGIMEN_MAX,
    );
    if (fromUrl.length > 0) setRegimen(fromUrl);
    hydrated.current = true;
    // validDrugKeys is derived from the static bundle prop — stable for the
    // component's life; intentionally a mount-only effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const query = buildMedsQuery(regimen);
    const next = `${window.location.pathname}${query}${window.location.hash}`;
    // Only touch history when the query actually changed, so we don't spam the
    // history entry on unrelated re-renders.
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) {
      window.history.replaceState(null, "", next);
    }
  }, [regimen]);

  const handleAdd = useCallback(
    (key: string) => setRegimen((r) => addToRegimen(r, key)),
    [],
  );
  const handleRemove = useCallback(
    (key: string) => setRegimen((r) => removeFromRegimen(r, key)),
    [],
  );
  const handleClear = useCallback(() => setRegimen([]), []);
  const loadSample = useCallback(() => setRegimen([...sample]), [sample]);

  // Atlas arc click toggles membership; ribbon click adds both endpoints.
  const handleSelectDrug = useCallback(
    (key: string) => setRegimen((r) => toggleInRegimen(r, key)),
    [],
  );
  const handleSelectPair = useCallback(
    (aKey: string, bKey: string) =>
      setRegimen((r) => addToRegimen(addToRegimen(r, aKey), bKey)),
    [],
  );

  const summary = useMemo(
    () => summarizeRegimen(regimen, pairs),
    [regimen, pairs],
  );

  // Drugs that participate in a signalled pair — chips mark these.
  const signalKeys = useMemo(() => {
    const s = new Set<string>();
    for (const key of regimen) {
      for (const other of regimen) {
        if (other === key) continue;
        const p = findPair(pairs, key, other);
        if (p && p.reactions.some((r) => r.tier !== "none")) {
          s.add(key);
          break;
        }
      }
    }
    return s;
  }, [regimen, pairs]);

  const spotlightKeys = useMemo(() => new Set(regimen), [regimen]);

  const count = regimen.length;
  const isFull = count >= REGIMEN_MAX;

  // The regimen's "ringleader": the drug in the most flagged pairs, when a clear
  // one exists. Gated to ≥3 drugs so it only marks the chip when the watch-list
  // (which carries the matching "Where to start" callout) is on screen — the two
  // stay in agreement, and the 2-drug readout is never annotated.
  const ringleaderKey = useMemo(() => {
    if (count < 3) return null;
    return regimenRingleader(regimen, pairs)?.ringleader.key ?? null;
  }, [count, regimen, pairs]);

  // The single-pair readout for exactly two drugs (the natural 2-drug case).
  const twoDrugPair =
    count === 2 ? findPair(pairs, regimen[0], regimen[1]) : null;

  return (
    <section
      aria-label="Medication regimen explorer"
      style={{ display: "grid", gap: "clamp(1.6rem, 1rem + 2.5vw, 3rem)" }}
    >
      <div className="regimen-stage">
        {/* The tangle hero, spotlighting the regimen once ≥2 drugs are listed. */}
        <div style={{ display: "grid", gap: "clamp(1rem, 0.6rem + 1.5vw, 1.8rem)" }}>
          <ChordAtlas
            drugs={drugs}
            pairs={pairs}
            drugA={null}
            drugB={null}
            onSelectPair={handleSelectPair}
            onSelectDrug={handleSelectDrug}
            spotlightKeys={spotlightKeys}
          />
          {count >= 2 && (
            <p
              role="status"
              className="readout"
              style={{
                fontSize: "var(--text-caption)",
                color: "var(--ink-faint)",
                textAlign: "center",
                margin: 0,
                letterSpacing: "0.04em",
                maxWidth: "44ch",
                marginInline: "auto",
                lineHeight: 1.5,
              }}
            >
              Your {formatCount(count)} medications spotlit in the atlas ·{" "}
              {summary.signalledPairs > 0
                ? `${formatCount(summary.signalledPairs)} of ${formatCount(summary.pairCount)} pairs carry a signal`
                : "no signalled threads among them"}
            </p>
          )}
        </div>

        {/* Controls: the growing med-list + the reading key. */}
        <div style={{ display: "grid", gap: "1.4rem", alignContent: "start" }}>
          <MedicationInput
            drugs={drugs}
            selected={regimen}
            onAdd={handleAdd}
            disabled={isFull}
          />
          <MedicationChips
            regimen={regimen}
            index={index}
            onRemove={handleRemove}
            onClear={handleClear}
            signalKeys={signalKeys}
            ringleaderKey={ringleaderKey}
          />
          {count >= 1 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.7rem",
                flexWrap: "wrap",
              }}
            >
              <CopyLink />
              <span
                style={{
                  fontSize: "var(--text-caption)",
                  color: "var(--ink-faint)",
                  lineHeight: 1.4,
                }}
              >
                Shareable link to this regimen
              </span>
            </div>
          )}
          <AtlasLegend
            drugCount={drugs.length}
            signalledPairCount={
              pairs.filter((p) => p.reactions.some((r) => r.tier !== "none"))
                .length
            }
            flaggedPairCount={
              pairs.filter((p) =>
                p.reactions.some((r) => r.tier === "interactionPattern"),
              ).length
            }
          />
        </div>
      </div>

      {/* The readout region adapts to the regimen size. */}
      {count === 0 && (
        <EmptyRegimenPrompt
          onLoadSample={loadSample}
          sampleSize={sample.length}
          topRows={topRows}
          flaggedPairCount={flaggedPairCount}
          drugCount={drugs.length}
          index={index}
          onSelectPair={handleSelectPair}
          drugs={drugs}
          pairs={pairs}
        />
      )}

      {count === 1 && <OneDrugPrompt display={index.get(regimen[0])?.display ?? regimen[0]} />}

      {count === 2 && (
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: "0.4rem" }}>
          {twoDrugPair ? (
            <SignalReadout
              key={`${twoDrugPair.drugA}|${twoDrugPair.drugB}`}
              pair={twoDrugPair}
              index={index}
            />
          ) : (
            <p
              role="status"
              style={{
                fontSize: "var(--text-base)",
                color: "var(--ink-soft)",
                margin: "1.4rem 0 0",
              }}
            >
              No precomputed signal for that pair in this demo bundle. Remove one
              and try another medication.
            </p>
          )}
        </div>
      )}

      {count >= 3 && (
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: "clamp(1.4rem, 1rem + 2vw, 2.4rem)" }}>
          <WatchList regimen={regimen} pairs={pairs} index={index} />
        </div>
      )}
    </section>
  );
}

/*
 * Empty regimen (the landing state): lead with the ranked TOP-SIGNALS HERO — the
 * strongest interaction-pattern pairs across the whole atlas, clickable straight
 * into the readout — so the first three seconds land on a striking payload, not
 * a blank prompt. Keep the "try a sample elderly regimen" button underneath as
 * the one-click way to see the full multi-drug watch-list.
 */
function EmptyRegimenPrompt({
  onLoadSample,
  sampleSize,
  topRows,
  flaggedPairCount,
  drugCount,
  index,
  onSelectPair,
  drugs,
  pairs,
}: {
  onLoadSample: () => void;
  sampleSize: number;
  topRows: ReturnType<typeof topSignals>;
  flaggedPairCount: number;
  drugCount: number;
  index: Map<string, DrugMeta>;
  onSelectPair: (aKey: string, bKey: string) => void;
  drugs: DrugMeta[];
  pairs: PairSignal[];
}) {
  return (
    <div
      style={{
        borderTop: "1px solid var(--line)",
        paddingTop: "clamp(1.5rem, 1rem + 2vw, 2.5rem)",
        display: "grid",
        gap: "clamp(1.4rem, 1rem + 2vw, 2.4rem)",
      }}
    >
      <TopSignalsHero
        rows={topRows}
        index={index}
        flaggedPairCount={flaggedPairCount}
        drugCount={drugCount}
        onSelectPair={onSelectPair}
      />

      <div
        style={{
          display: "flex",
          gap: "0.8rem",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <button
          type="button"
          onClick={onLoadSample}
          className="readout"
          style={{
            fontSize: "var(--text-small)",
            fontWeight: 700,
            letterSpacing: "0.02em",
            color: "var(--ground-raised)",
            background: "var(--ink)",
            border: "1px solid var(--ink)",
            borderRadius: "999px",
            padding: "0.6rem 1.1rem",
            cursor: "pointer",
          }}
        >
          Try a sample elderly regimen
        </button>
        <span
          style={{
            fontSize: "var(--text-caption)",
            color: "var(--ink-faint)",
          }}
        >
          {formatCount(sampleSize)} common medications that light up the whole
          watch-list
        </span>
      </div>

      {/*
       * The credibility capstone — sits below the top-signals hero and above the
       * "Reading the scale" legend (in page.tsx), only on the landing state, so a
       * judge scrolling the empty landing hits the "does it actually work?" proof.
       * Reuses the same selection handler, so clicking a recovered row loads it.
       */}
      <div style={{ borderTop: "1px solid var(--line)", paddingTop: "clamp(1.4rem, 1rem + 2vw, 2.4rem)" }}>
        <ValidationPanel drugs={drugs} pairs={pairs} onSelectPair={onSelectPair} />
      </div>
    </div>
  );
}

/* One drug listed: a pair needs two. Calm, on-brand nudge. */
function OneDrugPrompt({ display }: { display: string }) {
  return (
    <div
      style={{
        borderTop: "1px solid var(--line)",
        paddingTop: "clamp(1.5rem, 1rem + 2vw, 2.5rem)",
        display: "grid",
        gap: "0.7rem",
        maxWidth: "54ch",
      }}
    >
      <p
        className="display"
        style={{ fontSize: "var(--text-h3)", color: "var(--ink)", margin: 0 }}
      >
        One medication so far.
      </p>
      <p
        style={{
          fontSize: "var(--text-base)",
          color: "var(--ink-soft)",
          margin: 0,
        }}
      >
        A co-reporting signal is a property of a <em>pair</em>. Add at least one
        more medication alongside{" "}
        <span className="readout" style={{ fontWeight: 700 }}>
          {display}
        </span>{" "}
        and MedTangle will scan the combination.
      </p>
    </div>
  );
}
