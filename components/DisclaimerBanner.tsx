/**
 * components/DisclaimerBanner.tsx
 *
 * Persistent, always-visible safety disclaimer. Rendered once at the top of
 * <body> (see app/layout.tsx) so it appears on every page. Server component —
 * no interactivity, no client JS, and it is NOT dismissible, because the
 * disclaimer must remain visible for the life of the session.
 *
 * Accessibility: uses a semantic <aside role="note"> with an aria-label so
 * assistive tech announces it as a standalone advisory. Signaling does NOT
 * rely on color alone — an "info" glyph, a bold lead-in, and a left border
 * carry the meaning independently of hue, so the banner reads for colorblind
 * users and in forced-colors / high-contrast modes.
 */

export function DisclaimerBanner() {
  return (
    <aside
      role="note"
      aria-label="Safety disclaimer"
      className="w-full border-b border-slate-300 border-l-4 border-l-amber-500 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-slate-800"
    >
      <div className="mx-auto flex max-w-5xl items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 text-xs font-bold text-slate-700"
        >
          i
        </span>
        <p className="m-0">
          <strong className="font-semibold">Screening signals</strong> from
          public FDA data &mdash; educational demo, not medical advice.
        </p>
      </div>
    </aside>
  );
}
