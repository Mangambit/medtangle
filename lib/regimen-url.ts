/**
 * lib/regimen-url.ts
 *
 * Pure helpers for encoding a regimen (a list of drug generic keys) into the
 * `?meds=` query string and decoding it back, so a finding is shareable and the
 * demo can open pre-loaded. No app/React/DOM imports — importable anywhere and
 * trivially testable.
 *
 * Design choices:
 *  - The value is a comma-joined list of lowercase generics
 *    (e.g. ?meds=warfarin,aspirin,amiodarone). Multi-word generics contain a
 *    space ("lithium carbonate", "insulin glargine"); commas never appear in a
 *    generic, so comma is a safe separator. URLSearchParams handles the
 *    percent-encoding of spaces on write; decode tolerates '+' or '%20'.
 *  - Decoding is DEFENSIVE: unknown/dropped drugs are silently filtered against
 *    the caller-supplied valid-key set, duplicates are removed, order is
 *    preserved, and the list is capped so a hand-edited URL can never build an
 *    over-long regimen or crash the app.
 */

/** The query-string key carrying the regimen. */
export const MEDS_PARAM = "meds";

/**
 * Parse a raw `?meds=` value into a clean, validated regimen.
 *
 * @param raw       the raw param value (already percent-decoded by the caller's
 *                  URLSearchParams.get, or null when absent).
 * @param validKeys the set of generics that actually exist in the bundle.
 * @param max       hard cap on regimen length (REGIMEN_MAX), so a crafted URL
 *                  cannot exceed the app's own limit.
 * @returns an array of valid, de-duplicated generic keys in first-seen order.
 */
export function parseMedsParam(
  raw: string | null | undefined,
  validKeys: ReadonlySet<string>,
  max: number,
): string[] {
  if (!raw) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    // Tolerate '+'-encoded spaces and stray whitespace; normalise to the
    // lowercase generic casing the bundle uses.
    const key = part.replace(/\+/g, " ").trim().toLowerCase();
    if (!key) continue;
    if (seen.has(key)) continue;
    if (!validKeys.has(key)) continue; // drop unknown drugs, never throw
    seen.add(key);
    out.push(key);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Build the `?meds=` query STRING (including the leading "?") for a regimen, or
 * an empty string when the regimen is empty — so callers can write a clean,
 * param-free URL when the list is cleared. Uses URLSearchParams so spaces and
 * any other reserved characters are correctly percent-encoded.
 */
export function buildMedsQuery(regimen: readonly string[]): string {
  if (regimen.length === 0) return "";
  const params = new URLSearchParams();
  params.set(MEDS_PARAM, regimen.join(","));
  return `?${params.toString()}`;
}

/**
 * Read + validate the regimen from a full URL search string (e.g.
 * window.location.search). Thin wrapper over parseMedsParam that does the
 * URLSearchParams extraction, keeping DOM/location access out of this pure
 * module (the caller passes the string in).
 */
export function regimenFromSearch(
  search: string,
  validKeys: ReadonlySet<string>,
  max: number,
): string[] {
  const params = new URLSearchParams(search);
  return parseMedsParam(params.get(MEDS_PARAM), validKeys, max);
}
