import { ImageResponse } from "next/og";

/*
 * app/opengraph-image.tsx
 *
 * The social / link-unfurl card, generated at build time via next/og's
 * ImageResponse. It renders MedTangle's "Signal Instrument" identity as a
 * 1200x630 PNG: a cool tinted-paper ground (matching --ground), the serif
 * "MedTangle" wordmark, the honest eyebrow + one-line framing, and a hint of
 * the chord "tangle" — a few heat-scale threads (coral/amber) with one violet
 * interaction-pattern accent.
 *
 * Constraints of the ImageResponse runtime (Satori): no external CSS / Tailwind,
 * no client hooks, every multi-child box needs display:flex, and colours must be
 * plain sRGB (Satori does not parse oklch), so the oklch design tokens are
 * mirrored here as their hex equivalents. Fonts are fetched as TTF at build time
 * with a hard fallback to the built-in sans so a font hiccup can never break the
 * build — a plain card still ships.
 */

export const alt =
  "MedTangle — Polypharmacy Signal Atlas. Which drug pairs get co-reported with serious reactions? Read straight from the FDA's public adverse-event data.";

export const size = { width: 1200, height: 630 };

export const contentType = "image/png";

// Signal Instrument tokens (sRGB hex mirrors of the oklch vars in globals.css).
const GROUND = "#f8fafc"; // --ground: cool clinical paper
const GROUND_SUNKEN = "#f0f3f7"; // --ground-sunken
const INK = "#1e242e"; // --ink
const INK_SOFT = "#4c535d"; // --ink-soft
const INK_FAINT = "#757b83"; // --ink-faint
const LINE = "#d4d8dd"; // --line
const SIG_0 = "#7089a0"; // weak / near noise (cool)
const SIG_1 = "#e9a128"; // building signal (amber)
const SIG_2 = "#db4241"; // strong signal (coral)
const FLAG = "#b346b2"; // interaction-pattern accent (violet)

/**
 * Fetch a Google-hosted TTF for use in ImageResponse. The old-UA trick makes
 * fonts.googleapis.com serve TTF (Satori cannot read woff2). Returns null on any
 * failure so the caller can degrade to the default font instead of throwing.
 */
async function loadFont(family: string): Promise<ArrayBuffer | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=${family}`;
    const css = await fetch(cssUrl, {
      headers: { "User-Agent": "Mozilla/4.0 (compatible; MSIE 6.0)" },
    }).then((res) => (res.ok ? res.text() : ""));
    const match = css.match(/src:\s*url\((https:\/\/[^)]+\.ttf)\)/);
    if (!match) return null;
    const res = await fetch(match[1]);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export default async function Image() {
  const [serif, mono] = await Promise.all([
    loadFont("Instrument+Serif"),
    loadFont("Space+Mono:wght@700"),
  ]);

  const fonts = [
    serif && {
      name: "Instrument Serif",
      data: serif,
      style: "normal" as const,
      weight: 400 as const,
    },
    mono && {
      name: "Space Mono",
      data: mono,
      style: "normal" as const,
      weight: 700 as const,
    },
  ].filter(Boolean) as {
    name: string;
    data: ArrayBuffer;
    style: "normal";
    weight: 400 | 700;
  }[];

  // Fall back to a robust serif stack if the Instrument Serif fetch failed, so
  // the wordmark still reads as a display serif rather than the default sans.
  const displayFamily = serif
    ? "Instrument Serif, Georgia, serif"
    : "Georgia, 'Times New Roman', serif";
  const monoFamily = mono ? "Space Mono, monospace" : "monospace";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: GROUND,
          // A faint cool wash from the sunken ground, top-left, for depth.
          backgroundImage: `radial-gradient(1100px 620px at 82% -8%, ${GROUND_SUNKEN}, ${GROUND})`,
          padding: "72px 80px",
          position: "relative",
          fontFamily: monoFamily,
        }}
      >
        {/* Hairline top rule — the instrument's frame edge. */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            display: "flex",
            backgroundImage: `linear-gradient(90deg, ${SIG_0}, ${SIG_1} 55%, ${SIG_2} 78%, ${FLAG})`,
          }}
        />

        {/* The tangle hint: a few heat-scale threads + one violet accent, drawn
            as an SVG chord fragment. Colourblind-safe (lightness + hue move
            together), decorative only, anchored to the right. */}
        <svg
          width="440"
          height="440"
          viewBox="0 0 440 440"
          style={{ position: "absolute", top: 96, right: 44, opacity: 0.92 }}
        >
          {/* Arc ring segments — drug nodes on the perimeter. */}
          <path
            d="M 220 40 A 180 180 0 0 1 388 158"
            stroke={SIG_2}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 400 220 A 180 180 0 0 1 322 372"
            stroke={SIG_1}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 118 388 A 180 180 0 0 1 40 220"
            stroke={SIG_0}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 52 152 A 180 180 0 0 1 176 44"
            stroke={FLAG}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          {/* Threads crossing the ring — co-reporting signals (thicker = hotter). */}
          <path
            d="M 300 68 C 210 220, 210 220, 90 300"
            stroke={SIG_2}
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
            opacity="0.85"
          />
          <path
            d="M 394 250 C 240 220, 240 220, 150 388"
            stroke={SIG_1}
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
            opacity="0.8"
          />
          <path
            d="M 60 250 C 220 210, 220 210, 360 300"
            stroke={SIG_0}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
          {/* One violet interaction-pattern thread, drawn on top. */}
          <path
            d="M 96 118 C 240 240, 240 240, 356 200"
            stroke={FLAG}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />
          {/* Quiet instrument hub. */}
          <circle cx="220" cy="220" r="5" fill={INK_FAINT} />
        </svg>

        {/* Eyebrow — the readout label. */}
        <div style={{ display: "flex" }}>
          <div
            style={{
              display: "flex",
              fontFamily: monoFamily,
              fontSize: 26,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: INK_FAINT,
            }}
          >
            Polypharmacy Signal Atlas
          </div>
        </div>

        {/* Wordmark + tagline block. */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontFamily: displayFamily,
              fontSize: 168,
              lineHeight: 1,
              color: INK,
              letterSpacing: -2,
            }}
          >
            <span>Med</span>
            <span style={{ fontStyle: "italic" }}>Tangle</span>
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 34,
              maxWidth: 760,
              fontFamily: displayFamily,
              fontSize: 40,
              lineHeight: 1.32,
              color: INK_SOFT,
            }}
          >
            Which drug pairs get co-reported with serious reactions? Read
            straight from the FDA&rsquo;s public adverse-event data.
          </div>
        </div>

        {/* Footer rule + legend chips: the reading key, in text. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `2px solid ${LINE}`,
            paddingTop: 26,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 30,
              fontFamily: monoFamily,
              fontSize: 22,
              color: INK_FAINT,
            }}
          >
            <Chip color={SIG_2} label="co-reporting signal" />
            <Chip color={FLAG} label="interaction pattern" />
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: monoFamily,
              fontSize: 22,
              color: INK_FAINT,
            }}
          >
            FDA FAERS · screening signals, not risk
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
    },
  );
}

function Chip({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div
        style={{
          display: "flex",
          width: 36,
          height: 8,
          borderRadius: 999,
          backgroundColor: color,
        }}
      />
      <div style={{ display: "flex" }}>{label}</div>
    </div>
  );
}
