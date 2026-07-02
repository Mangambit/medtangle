/**
 * lib/openfda-link.ts
 *
 * Pure, client-safe URL builders for "verify on openFDA" links — the honest
 * "go check the raw data yourself" move. These do NO network work: they only
 * assemble the public openFDA drug/event query URL for an exact
 * (drug A, drug B, reaction) cell so a user (or a technical judge) can open the
 * LIVE FAERS data behind any number MedTangle shows, in a new tab.
 *
 * WHY THIS IS SAFE TO SHIP. The app itself never calls openFDA at runtime (all
 * signals are precomputed into lib/data/signals.json). These helpers only build
 * a string that the browser opens on click, so they add no runtime dependency
 * on openFDA's availability and cannot break the demo.
 *
 * The query mirrors the exact fields the precompute pipeline used
 * (lib/openfda.ts): drugs match `patient.drug.openfda.generic_name` (lowercase
 * generic), the reaction matches `patient.reaction.reactionmeddrapt.exact`
 * (MedDRA preferred term, openFDA's UPPERCASE casing). No API key is needed for
 * openFDA's public rate-limited tier.
 *
 * No app/React imports — importable from server or client components.
 */

/** openFDA public drug/event search endpoint. No key required (rate-limited). */
const OPENFDA_EVENT_ENDPOINT = "https://api.fda.gov/drug/event.json";

/** Small default page size — enough to eyeball real reports, not a bulk pull. */
const DEFAULT_LIMIT = 5;

/**
 * Wrap a value in double quotes and percent-encode it for a `search=` term.
 * openFDA phrase matching needs the quotes; encodeURIComponent handles spaces
 * (e.g. "acute kidney injury"), quotes, and other reserved characters so a
 * multi-word generic or MedDRA term stays a single exact phrase.
 */
function encodePhrase(value: string): string {
  return encodeURIComponent(`"${value}"`);
}

/**
 * Build the LIVE openFDA query URL for a (drug A, drug B, reaction) cell.
 *
 * Drugs are lowercased (openFDA generic_name is stored lowercase); the reaction
 * is sent verbatim (it is already the exact stored MedDRA PT casing). The three
 * terms are AND-ed. The `+AND+` joiners and the pre-encoded quoted phrases are
 * assembled by hand rather than via URLSearchParams so the literal openFDA
 * `search=a+AND+b` grammar is preserved (URLSearchParams would percent-encode
 * the `+` and the `AND` spacing into something openFDA does not parse).
 *
 * Returns null when any argument is missing/blank so callers can skip rendering
 * a broken link rather than emit a malformed URL.
 */
export function openFdaPairReactionUrl(
  drugA: string,
  drugB: string,
  reaction: string,
  limit: number = DEFAULT_LIMIT,
): string | null {
  const a = drugA?.trim().toLowerCase();
  const b = drugB?.trim().toLowerCase();
  const r = reaction?.trim();
  if (!a || !b || !r) return null;

  const search =
    `patient.drug.openfda.generic_name:${encodePhrase(a)}` +
    `+AND+patient.drug.openfda.generic_name:${encodePhrase(b)}` +
    `+AND+patient.reaction.reactionmeddrapt.exact:${encodePhrase(r)}`;

  return `${OPENFDA_EVENT_ENDPOINT}?search=${search}&limit=${limit}`;
}

/**
 * Build the LIVE openFDA query URL for a drug PAIR only (no reaction filter) —
 * the receipts behind a pair-level "reports mentioning both drugs" count. Same
 * grammar and encoding as the per-reaction builder, just the two drug terms
 * AND-ed. Returns null when either drug is missing/blank.
 */
export function openFdaPairUrl(
  drugA: string,
  drugB: string,
  limit: number = DEFAULT_LIMIT,
): string | null {
  const a = drugA?.trim().toLowerCase();
  const b = drugB?.trim().toLowerCase();
  if (!a || !b) return null;

  const search =
    `patient.drug.openfda.generic_name:${encodePhrase(a)}` +
    `+AND+patient.drug.openfda.generic_name:${encodePhrase(b)}`;

  return `${OPENFDA_EVENT_ENDPOINT}?search=${search}&limit=${limit}`;
}

/**
 * The accessible label for a verify link, e.g.
 * "Verify these 215 reports on openFDA". `count` is the co-report count already
 * formatted for display (a string, so it can carry thousands separators). When
 * no count is supplied, falls back to a generic phrasing.
 */
export function verifyAriaLabel(count?: string): string {
  return count
    ? `Verify these ${count} reports on openFDA`
    : "Verify these reports on openFDA in a new tab";
}
