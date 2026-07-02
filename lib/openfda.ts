/**
 * lib/openfda.ts
 *
 * Pure query-builder + fetch layer for the openFDA drug/event endpoint.
 *
 * IMPORTANT: `rxcui` is NOT a queryable field on this endpoint. openFDA's
 * drug/event records only expose `patient.drug.openfda.generic_name` (and
 * sibling `openfda.*` fields such as brand_name/substance_name) for drug
 * identity, and `patient.reaction.reactionmeddrapt.exact` for reactions.
 * Querying `rxcui` directly against api.fda.gov/drug/event.json returns an
 * HTTP 404 with `{"error":{"code":"NOT_FOUND", ...}}` — verified against
 * live traffic during Phase 0. Every search expression built here MUST use
 * generic_name / reactionmeddrapt.exact, never rxcui.
 *
 * This module only builds URLs and performs fetches. It does not decide
 * *which* pairs/reactions to query — that orchestration lives in the
 * Phase 2 precompute script, which imports fetchTotal/fetchReactionCounts
 * as primitives. Nothing in this file executes network calls at import
 * time.
 */

/** Base endpoint for openFDA's drug adverse-event search API. */
export const OPENFDA_BASE = "https://api.fda.gov/drug/event.json";

/** Max retry attempts for transient fetch failures (not for 404 NOT_FOUND). */
const MAX_RETRIES = 3;

/** Base backoff delay in ms; doubled on each retry (exponential backoff). */
const BASE_BACKOFF_MS = 300;

/**
 * In-memory cache for `fetchTotal` results, keyed by the fully-built URL.
 * Process-lifetime only — intentionally not persisted. Callers that need
 * durable caching across runs (e.g. the precompute script) should layer
 * their own on-disk cache on top of these primitives.
 */
const totalsCache = new Map<string, number>();

/**
 * One clause of an openFDA `search=` expression: a field/value pair that
 * will be rendered as `field:"value"`. Values are quoted verbatim, so
 * multi-word MedDRA terms and generic names work without extra escaping
 * on the caller's part.
 */
export interface SearchClause {
  field: "patient.drug.openfda.generic_name" | "patient.reaction.reactionmeddrapt.exact";
  value: string;
}

/** Reads DATA_GOV_API_KEY from the environment, if present. */
function getApiKey(): string | undefined {
  return process.env.DATA_GOV_API_KEY;
}

/**
 * Renders a single search clause as `field:"value"` with the value
 * URI-encoded. openFDA's Lucene-style query parser expects double-quoted
 * literal phrases for exact-field matches like `.exact`.
 */
function renderClause(clause: SearchClause): string {
  const encodedValue = encodeURIComponent(`"${clause.value}"`);
  return `${clause.field}:${encodedValue}`;
}

/**
 * Joins clauses with openFDA's AND operator. All clauses are conjunctive —
 * MedTangle's signal math (see lib/stats/omega.ts) is built entirely on
 * conjunctive cell counts (e.g. "drug A AND drug B AND reaction R").
 */
function joinClausesWithAnd(clauses: readonly SearchClause[]): string {
  return clauses.map(renderClause).join("+AND+");
}

/**
 * Appends `search=`, `count=` (optional), and `api_key=` (if configured)
 * query params onto OPENFDA_BASE, given an already-built search expression
 * string (or undefined for "no filter" / total-database queries).
 */
function buildUrl(searchExpr: string | undefined, countField?: string): string {
  const params: string[] = [];
  if (searchExpr && searchExpr.length > 0) {
    params.push(`search=${searchExpr}`);
  }
  if (countField) {
    params.push(`count=${countField}`);
  }
  const apiKey = getApiKey();
  if (apiKey) {
    params.push(`api_key=${encodeURIComponent(apiKey)}`);
  }
  // Phase-0/1 default: no `limit` param, since count-mode queries return
  // aggregated buckets, and `meta.results.total` queries don't need one.
  return params.length > 0 ? `${OPENFDA_BASE}?${params.join("&")}` : OPENFDA_BASE;
}

/**
 * Builds a URL that returns `meta.results.total` for the given clauses
 * (i.e. "how many reports match this AND-of-clauses filter").
 * Pass an empty array to build a URL for the whole database's total count.
 */
export function buildTotalUrl(clauses: readonly SearchClause[] = []): string {
  const searchExpr = clauses.length > 0 ? joinClausesWithAnd(clauses) : undefined;
  return buildUrl(searchExpr);
}

/**
 * Builds a URL that returns openFDA's `count=` aggregation over
 * `patient.reaction.reactionmeddrapt.exact`, filtered by the given clauses
 * (typically one or two drug clauses). Used to discover which reactions
 * co-occur with a drug or drug pair, and how often.
 */
export function buildCountUrl(
  clauses: readonly SearchClause[],
  countField: string = "patient.reaction.reactionmeddrapt.exact",
): string {
  const searchExpr = clauses.length > 0 ? joinClausesWithAnd(clauses) : undefined;
  return buildUrl(searchExpr, countField);
}

/** Shape of openFDA's `{results: [{term, count}]}` count-mode response. */
interface OpenFdaCountResponse {
  results?: Array<{ term: string; count: number }>;
}

/** Shape of openFDA's `{meta: {results: {total}}}` search-mode response. */
interface OpenFdaTotalResponse {
  meta?: { results?: { total?: number } };
}

/** Shape of openFDA's error envelope, e.g. `{error: {code, message}}`. */
interface OpenFdaErrorResponse {
  error?: { code?: string; message?: string };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetches a URL with retry + exponential backoff for transient failures
 * (network errors, 5xx). Does NOT retry 404s — those are treated as
 * legitimate "zero results" responses by callers (openFDA returns 404
 * NOT_FOUND when a search matches nothing, which is a normal outcome for
 * rare drug/reaction combinations, not an error condition).
 */
async function fetchWithRetry(url: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status === 404) {
        return response;
      }
      lastError = new Error(`openFDA request failed with HTTP ${response.status}: ${url}`);
    } catch (err) {
      lastError = err;
    }
    if (attempt < MAX_RETRIES - 1) {
      await sleep(BASE_BACKOFF_MS * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`openFDA request failed: ${url}`);
}

/**
 * Fetches `meta.results.total` for a set of AND'd search clauses.
 *
 * Returns 0 when openFDA responds 404 NOT_FOUND (no matching reports —
 * a normal, expected outcome, not an error). Throws for any other
 * non-2xx response or malformed payload, after retrying transient
 * failures up to MAX_RETRIES times with exponential backoff.
 *
 * Results are cached in-memory per process by the resolved URL, since
 * Phase 2's precompute repeatedly re-queries shared marginal totals
 * (e.g. nA, nB, N) across many pair/reaction combinations.
 */
export async function fetchTotal(clauses: readonly SearchClause[] = []): Promise<number> {
  const url = buildTotalUrl(clauses);
  const cached = totalsCache.get(url);
  if (cached !== undefined) {
    return cached;
  }

  const response = await fetchWithRetry(url);

  if (response.status === 404) {
    totalsCache.set(url, 0);
    return 0;
  }

  const body = (await response.json()) as OpenFdaTotalResponse & OpenFdaErrorResponse;
  if (body.error) {
    throw new Error(`openFDA error ${body.error.code ?? "UNKNOWN"}: ${body.error.message ?? url}`);
  }

  const total = body.meta?.results?.total;
  if (typeof total !== "number") {
    throw new Error(`openFDA response missing meta.results.total for ${url}`);
  }

  totalsCache.set(url, total);
  return total;
}

/** One bucket of an openFDA reaction-count aggregation. */
export interface ReactionCount {
  reaction: string;
  count: number;
}

/**
 * Fetches the reaction-term histogram (`count=patient.reaction.
 * reactionmeddrapt.exact`) for a set of AND'd search clauses, typically
 * one or two drug-generic-name clauses. Returns an empty array on 404
 * NOT_FOUND (no matching reports). Throws on other errors.
 */
export async function fetchReactionCounts(
  clauses: readonly SearchClause[],
): Promise<ReactionCount[]> {
  const url = buildCountUrl(clauses);
  const response = await fetchWithRetry(url);

  if (response.status === 404) {
    return [];
  }

  const body = (await response.json()) as OpenFdaCountResponse & OpenFdaErrorResponse;
  if (body.error) {
    throw new Error(`openFDA error ${body.error.code ?? "UNKNOWN"}: ${body.error.message ?? url}`);
  }

  const results = body.results ?? [];
  return results.map((r) => ({ reaction: r.term, count: r.count }));
}
