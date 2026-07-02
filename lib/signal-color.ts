/**
 * lib/signal-color.ts
 *
 * The semantic signal-heat scale for MedTangle. Maps an Omega_0.025 value
 * (the lower 2.5% credibility bound of the Bayesian shrinkage disproportionality
 * score — see lib/schema.ts / lib/stats) onto a single, colorblind-safe
 * "instrument heat" ramp: calm blue-grey (weak / near noise) -> amber ->
 * deep coral (strong).
 *
 * WHY A FIXED DOMAIN. omega025 for the demo bundle's *signal* cells
 * (tier !== "none") runs roughly 0.5 .. 6. We anchor the ramp to
 * [SCALE_MIN, SCALE_MAX] = [0.5, 6] so the encoding is STABLE and comparable
 * across pairs — a bar's colour means the same thing on every readout, not
 * "relative to whatever this pair happened to contain". Values outside the
 * domain clamp to the ends.
 *
 * COLOURBLIND SAFETY. The ramp moves through lightness AND hue together
 * (dark cool blue-grey -> mid amber -> saturated warm coral), so it stays
 * legible under deuteranopia/protanopia. Colour is never the sole channel in
 * the UI: every bar also carries its numeric omega025 and a text tier badge.
 *
 * These values are the CSS custom properties --sig-0 / --sig-1 / --sig-2
 * declared in app/globals.css, mirrored here as literals so this module can
 * emit an interpolated oklch() string for the exact position of a value (CSS
 * cannot interpolate custom properties arbitrarily). Keep the two in sync.
 */

/** Lower anchor of the heat domain (weakest signal we still plot). */
export const SCALE_MIN = 0.5;
/** Upper anchor of the heat domain (strongest signal in the demo range). */
export const SCALE_MAX = 6;

/**
 * The reserved "interaction pattern" accent — a violet-magenta used ONLY for
 * the rare `interactionPattern` tier, so it reads as categorically distinct
 * from the heat ramp rather than "just more red". Mirrors --flag in globals.css.
 */
export const FLAG_COLOR = "oklch(58% 0.19 328)";

/** oklch control stops for the heat ramp. Mirror of --sig-0/1/2 in globals.css. */
const RAMP_STOPS = [
  { L: 0.62, C: 0.045, H: 246 }, // --sig-0 calm blue-grey (weak / noise floor)
  { L: 0.76, C: 0.15, H: 74 }, // --sig-1 amber (building signal)
  { L: 0.6, C: 0.19, H: 25 }, // --sig-2 deep coral (strong signal)
] as const;

/**
 * Normalise an omega025 value to a 0..1 position on the heat scale.
 * Clamps to the fixed domain so colour/width are comparable across pairs.
 */
export function signalPosition(omega025: number): number {
  if (!Number.isFinite(omega025)) return 0;
  const raw = (omega025 - SCALE_MIN) / (SCALE_MAX - SCALE_MIN);
  return Math.min(1, Math.max(0, raw));
}

/** Linear interpolation between two numbers. */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Map a 0..1 scale position to an interpolated oklch() colour string,
 * moving blue-grey -> amber -> coral through the two ramp segments.
 * Rounded to keep the emitted CSS compact and deterministic.
 */
export function positionToColor(position: number): string {
  const p = Math.min(1, Math.max(0, position));
  // Two segments: [stop0..stop1] for p in [0,0.5], [stop1..stop2] for [0.5,1].
  const seg = p < 0.5 ? 0 : 1;
  const t = p < 0.5 ? p / 0.5 : (p - 0.5) / 0.5;
  const from = RAMP_STOPS[seg];
  const to = RAMP_STOPS[seg + 1];
  const L = lerp(from.L, to.L, t);
  const C = lerp(from.C, to.C, t);
  const H = lerp(from.H, to.H, t);
  const r = (n: number, d: number) => Number(n.toFixed(d));
  return `oklch(${r(L * 100, 1)}% ${r(C, 3)} ${r(H, 1)})`;
}

/**
 * Convenience: omega025 -> interpolated heat colour string.
 * Use for a single value's exact hue (e.g. a bar fill or the gauge needle).
 */
export function signalColor(omega025: number): string {
  return positionToColor(signalPosition(omega025));
}

/**
 * A coarse, nameable strength band for the value — used for aria/description
 * text so the reading never depends on colour alone. Boundaries are chosen so
 * "weak" sits near the noise floor and "strong" reads as clearly elevated.
 */
export type SignalBand = "weak" | "moderate" | "elevated" | "strong";

export function signalBand(omega025: number): SignalBand {
  if (omega025 < 1) return "weak";
  if (omega025 < 2) return "moderate";
  if (omega025 < 3.5) return "elevated";
  return "strong";
}
