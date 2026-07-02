"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
  /**
   * How long the "Copied" confirmation stays up before reverting, in ms.
   * A named constant here so the timing is not a magic number at the call site.
   */
  confirmMs?: number;
};

const DEFAULT_CONFIRM_MS = 1800;

/*
 * "Copy link" — the shareable-URL affordance. Copies the CURRENT page URL
 * (which the regimen keeps in sync via ?meds=, see RegimenInstrument) to the
 * clipboard and shows a brief "Copied" confirmation. This is the virality
 * surface: a user can hand a colleague the exact regimen they were looking at.
 *
 * Reads window.location at click time (not render) so it always copies the
 * live, up-to-date URL. Falls back gracefully if the async Clipboard API is
 * unavailable or blocked (older browsers, insecure context): it selects a
 * hidden textarea + execCommand, and if even that fails it surfaces a quiet
 * "Press ⌘/Ctrl+C" hint instead of failing silently. On-brand: mono readout
 * face, hairline pill, visible focus from globals.css. Colour is never the only
 * signal — the label text itself changes to "Copied".
 */
export function CopyLink({ confirmMs = DEFAULT_CONFIRM_MS }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const timer = useRef<number | null>(null);

  // Clear any pending revert timer on unmount to avoid a state update on a
  // gone component.
  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const flash = useCallback(
    (next: "copied" | "manual") => {
      setState(next);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState("idle"), confirmMs);
    },
    [confirmMs],
  );

  const copy = useCallback(async () => {
    const url = window.location.href;

    // Preferred path: async Clipboard API (secure contexts).
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        flash("copied");
        return;
      } catch {
        // fall through to the legacy path
      }
    }

    // Legacy fallback: hidden textarea + execCommand("copy").
    try {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "absolute";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      flash(ok ? "copied" : "manual");
    } catch {
      flash("manual");
    }
  }, [flash]);

  const label =
    state === "copied"
      ? "Copied"
      : state === "manual"
        ? "Press ⌘/Ctrl+C"
        : "Copy link";

  return (
    <button
      type="button"
      onClick={copy}
      className="copy-link readout"
      aria-live="polite"
      aria-label={
        state === "copied"
          ? "Link copied to clipboard"
          : "Copy a shareable link to this regimen"
      }
      data-state={state}
    >
      <span aria-hidden="true" className="copy-link-glyph">
        {state === "copied" ? "✓" : "⧉"}
      </span>
      {label}
    </button>
  );
}
