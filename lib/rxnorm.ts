/**
 * lib/rxnorm.ts
 *
 * RxNorm/RxNav helper functions used to resolve display/cross-reference
 * metadata (rxcui, canonical ingredient name) for drugs in DRUG_ALLOWLIST.
 *
 * These are independent of the openFDA query path: MedTangle queries FAERS
 * exclusively by `generic_name` (see lib/openfda.ts's doc comment on why
 * rxcui is not queryable there). RxNorm/RxNav is used only to enrich
 * DrugMeta.rxcui for UI display and potential future cross-linking (e.g. to
 * DailyMed or other RxNorm-keyed resources) — never as an openFDA filter.
 *
 * Pure functions, no import-time network calls. Both functions perform a
 * single fetch and return best-effort results (null on any failure or
 * missing data), since RxNorm enrichment is non-critical metadata.
 */

const RXNAV_BASE = "https://rxnav.nlm.nih.gov/REST";

/** Result of an RxNav approximate-match lookup for a free-text drug name. */
export interface ApproximateTermResult {
  rxcui: string | null;
  score: number;
}

/** Shape of RxNav's `/approximateTerm.json` response. */
interface RxNavApproximateTermResponse {
  approximateGroup?: {
    candidate?: Array<{ rxcui?: string; score?: string }>;
  };
}

/**
 * Looks up the best-matching RxNorm concept (rxcui) for a free-text drug
 * name via RxNav's approximate-match endpoint.
 *
 * Returns `{ rxcui: null, score: 0 }` if RxNav has no candidate, if the
 * request fails, or if the response is malformed — callers should treat
 * this as "enrichment unavailable," not a fatal error.
 */
export async function approximateTerm(name: string): Promise<ApproximateTermResult> {
  const url = `${RXNAV_BASE}/approximateTerm.json?term=${encodeURIComponent(name)}&maxEntries=1`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return { rxcui: null, score: 0 };
    }

    const body = (await response.json()) as RxNavApproximateTermResponse;
    const bestCandidate = body.approximateGroup?.candidate?.[0];
    if (!bestCandidate?.rxcui) {
      return { rxcui: null, score: 0 };
    }

    const score = bestCandidate.score ? Number.parseFloat(bestCandidate.score) : 0;
    return { rxcui: bestCandidate.rxcui, score: Number.isNaN(score) ? 0 : score };
  } catch {
    return { rxcui: null, score: 0 };
  }
}

/** Shape of RxNav's `/rxcui/{rxcui}/properties.json` response. */
interface RxNavPropertiesResponse {
  properties?: {
    name?: string;
  };
}

/**
 * Resolves an rxcui back to its best-effort canonical ingredient/generic
 * name via RxNav's `/rxcui/{rxcui}/properties.json` endpoint.
 *
 * Returns null if the rxcui is unknown to RxNav, the request fails, or the
 * response is malformed.
 */
export async function rxcuiToGenericName(rxcui: string): Promise<string | null> {
  const url = `${RXNAV_BASE}/rxcui/${encodeURIComponent(rxcui)}/properties.json`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as RxNavPropertiesResponse;
    return body.properties?.name ?? null;
  } catch {
    return null;
  }
}
