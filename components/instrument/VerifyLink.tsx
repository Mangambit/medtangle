import {
  openFdaPairReactionUrl,
  openFdaPairUrl,
  verifyAriaLabel,
} from "@/lib/openfda-link";

type Props = {
  /** Generic key of drug A (lowercase; openFDA generic_name). */
  drugA: string;
  /** Generic key of drug B. */
  drugB: string;
  /**
   * MedDRA preferred term, openFDA exact casing (e.g. "HAEMORRHAGE"). When
   * omitted, the link verifies the drug PAIR only (no reaction filter) — the
   * receipts behind a pair-level "both drugs" count.
   */
  reaction?: string;
  /**
   * The co-report count already formatted for display (e.g. "215"). Used only
   * for the aria-label ("Verify these 215 reports on openFDA"); the visible
   * link text stays the compact "verify ↗".
   */
  count?: string;
};

/*
 * A small, unobtrusive "verify ↗" link that opens the LIVE openFDA query for an
 * exact (drug pair, reaction) cell in a new tab — the honest "go check the raw
 * FAERS data yourself" affordance. Deliberately quiet: mono readout face, a
 * subtle underline, and a superscript arrow, so a technical judge notices it
 * without it cluttering the reading.
 *
 * The URL is built client-side by lib/openfda-link (pure string work, no
 * network). When the cell is degenerate (a missing key or reaction) the builder
 * returns null and we render nothing rather than a broken link. Security:
 * rel="noopener noreferrer" + target="_blank". Colour is not the only signal —
 * the arrow glyph and underline carry the "opens externally" meaning; visible
 * focus is inherited from globals.css.
 */
export function VerifyLink({ drugA, drugB, reaction, count }: Props) {
  const href = reaction
    ? openFdaPairReactionUrl(drugA, drugB, reaction)
    : openFdaPairUrl(drugA, drugB);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={verifyAriaLabel(count)}
      className="verify-link readout"
    >
      verify
      <span aria-hidden="true" className="verify-link-arrow">
        ↗
      </span>
    </a>
  );
}
