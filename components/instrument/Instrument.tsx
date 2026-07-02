"use client";

import { useCallback, useMemo, useState } from "react";
import type { DrugMeta, PairSignal } from "@/lib/schema";
import { DrugSlot } from "./DrugSlot";
import { SignalReadout } from "./SignalReadout";
import { ChordAtlas } from "@/components/atlas/ChordAtlas";
import { AtlasLegend } from "@/components/atlas/AtlasLegend";
import {
  indexDrugs,
  findPair,
  featuredPair,
} from "./pairLogic";

type Props = {
  drugs: DrugMeta[];
  pairs: PairSignal[];
};

/*
 * The interactive instrument. Owns the two-slot selection state, resolves the
 * unordered pair, and swaps in the readout. Before the user picks two drugs it
 * shows a strong FEATURED pair (data-driven — highest maxOmega025) so the
 * interface is never blank, with a quiet prompt to choose your own.
 */
export function Instrument({ drugs, pairs }: Props) {
  const index = useMemo(() => indexDrugs(drugs), [drugs]);
  const featured = useMemo(() => featuredPair(pairs), [pairs]);

  const [drugA, setDrugA] = useState<string | null>(null);
  const [drugB, setDrugB] = useState<string | null>(null);

  // A ribbon click selects a whole pair — drives the SAME readout as the slots.
  const handleSelectPair = useCallback((aKey: string, bKey: string) => {
    setDrugA(aKey);
    setDrugB(bKey);
  }, []);

  // An arc click fills the next empty slot, toggles a chosen drug off, and
  // restarts a fresh pair once both are full. One place, read top to bottom.
  const handleSelectDrug = useCallback(
    (key: string) => {
      if (key === drugA) {
        setDrugA(null); // toggle A off
      } else if (key === drugB) {
        setDrugB(null); // toggle B off
      } else if (drugA === null) {
        setDrugA(key); // fill A
      } else if (drugB === null) {
        setDrugB(key); // fill B -> completes the pair
      } else {
        setDrugA(key); // both full: restart from this drug
        setDrugB(null);
      }
    },
    [drugA, drugB],
  );

  const selectedPair = findPair(pairs, drugA, drugB);
  const bothChosen = Boolean(drugA && drugB);
  // Show the selected pair, else the featured pair as a live example.
  const shownPair: PairSignal | null = selectedPair ?? (bothChosen ? null : featured);
  const isExample = !selectedPair && Boolean(featured);

  const featuredA = featured ? index.get(featured.drugA)?.display ?? featured.drugA : "";
  const featuredB = featured ? index.get(featured.drugB)?.display ?? featured.drugB : "";

  return (
    <section aria-label="Signal explorer" style={{ display: "grid", gap: "clamp(1.6rem, 1rem + 2.5vw, 3rem)" }}>
      {/* The tangle hero: every drug as an arc, every signalled pair as a
          ribbon. Interactive but decorative — the slots + readout below are the
          full keyboard path and the accessible fallback. */}
      <div
        style={{
          display: "grid",
          gap: "clamp(1.2rem, 0.8rem + 2vw, 2.4rem)",
          alignItems: "center",
          gridTemplateColumns: "minmax(0, 1fr)",
        }}
        className="atlas-stage"
      >
        <ChordAtlas
          drugs={drugs}
          pairs={pairs}
          drugA={drugA}
          drugB={drugB}
          onSelectPair={handleSelectPair}
          onSelectDrug={handleSelectDrug}
        />
        <AtlasLegend
          drugCount={drugs.length}
          signalledPairCount={pairs.filter((p) => p.reactions.some((r) => r.tier !== "none")).length}
          flaggedPairCount={pairs.filter((p) => p.reactions.some((r) => r.tier === "interactionPattern")).length}
        />
      </div>

      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          aria-label="Choose two drugs to read their co-reporting signal"
        >
          <div className="slot-grid">
            <DrugSlot
              label="Drug A"
              drugs={drugs}
              value={drugA}
              otherValue={drugB}
              onChange={setDrugA}
            />
            <div
              aria-hidden="true"
              className="display-italic"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "var(--text-h3)",
                color: "var(--ink-faint)",
                paddingBottom: "0.55rem",
              }}
            >
              +
            </div>
            <DrugSlot
              label="Drug B"
              drugs={drugs}
              value={drugB}
              otherValue={drugA}
              onChange={setDrugB}
            />
          </div>
        </form>
      </search>

      {bothChosen && !selectedPair && (
        <p
          role="status"
          style={{
            fontSize: "var(--text-base)",
            color: "var(--ink-soft)",
            margin: 0,
          }}
        >
          No precomputed signal for that combination in this demo bundle. Try
          another pair from the list.
        </p>
      )}

      {shownPair && (
        <div>
          {isExample && (
            <p
              className="readout"
              style={{
                fontSize: "var(--text-caption)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
                margin: "0 0 0.4rem",
              }}
            >
              Example reading · {featuredA} + {featuredB} · pick two drugs above
              to explore
            </p>
          )}
          {/* key forces remount per pair so reveal animations replay */}
          <SignalReadout
            key={`${shownPair.drugA}|${shownPair.drugB}`}
            pair={shownPair}
            index={index}
          />
        </div>
      )}
    </section>
  );
}
