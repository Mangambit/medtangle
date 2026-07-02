/*
 * app/twitter-image.tsx
 *
 * The Twitter/X card reuses the exact same generated card as the Open Graph
 * image — same 1200x630 Signal Instrument design, size, alt, and contentType.
 * Re-exporting keeps a single source of truth for the artwork.
 */
export { default, alt, size, contentType } from "./opengraph-image";
