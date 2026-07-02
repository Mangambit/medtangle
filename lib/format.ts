/**
 * lib/format.ts
 *
 * Small, pure display formatters for the MedTangle instrument readout.
 * All numeric output is meant to render in the mono "readout" typeface, so
 * these keep fixed decimals / thousands separators for a stable, tabular look.
 * No app or React imports — safe to use in server or client components.
 */

/** Omega_0.025 and similar unit-scale scores: two decimals, always signed digits. */
export function formatOmega(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

/** Whole report counts with locale thousands separators (e.g. 13,534). */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("en-US");
}

/**
 * A nullable derived ratio (prr / interactionRatio can be null for degenerate
 * contingency tables). Render null as an em dash, not "NaN" / "null".
 */
export function formatRatio(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value >= 100) return Math.round(value).toLocaleString("en-US");
  return value.toFixed(2);
}

/**
 * MedDRA preferred terms arrive in openFDA UPPERCASE (e.g.
 * "INTERNATIONAL NORMALISED RATIO INCREASED"). Sentence-case them for reading
 * while preserving the clinical term. Uppercase tokens that look like acronyms
 * (INR, GI) are left alone.
 */
export function formatReaction(term: string): string {
  const lower = term.toLowerCase();
  const sentence = lower.charAt(0).toUpperCase() + lower.slice(1);
  // Restore common short all-caps acronyms that sentence-casing would flatten.
  return sentence
    .replace(/\binr\b/gi, "INR")
    .replace(/\bgi\b/gi, "GI")
    .replace(/\bcns\b/gi, "CNS");
}

/** Title-case a lowercase generic drug name as a fallback when no display exists. */
export function formatDrugName(generic: string): string {
  return generic
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** Format an ISO timestamp as a short, human date for provenance lines. */
export function formatGeneratedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Human label for a tier value. */
export function tierLabel(
  tier: "none" | "coReporting" | "interactionPattern",
): string {
  switch (tier) {
    case "interactionPattern":
      return "interaction pattern";
    case "coReporting":
      return "co-reporting signal";
    default:
      return "no signal";
  }
}
