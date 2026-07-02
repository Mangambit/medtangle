"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatReaction } from "@/lib/format";
import { explainReaction } from "@/lib/reaction-glossary";

type Props = {
  /** The MedDRA preferred term in stored (UPPERCASE) form, e.g. "TORSADE DE POINTES". */
  reaction: string;
  /**
   * Optional font family for the visible trigger label. Defaults to the mono
   * readout face so it drops into the instrument's reaction rows unchanged; the
   * watch-list reaction line passes the body face to match its own type.
   */
  labelFont?: "readout" | "body";
  /** Optional inline styles merged onto the trigger's text label. */
  labelStyle?: React.CSSProperties;
};

/*
 * ReactionExplainer — the plain-language "what's this?" affordance on a reaction
 * name. It renders the formatted MedDRA term as a subtle <button> (soft dotted
 * underline + a small superscript "?" glyph) and, on click / Enter / Space,
 * reveals a compact footnote card with a lay name + a plain-sentence meaning
 * pulled from lib/reaction-glossary. This is the HUMAN view; it sits ALONGSIDE
 * the existing technical "why this tier?" expander, never replacing it.
 *
 * Interaction model: SINGLE explainer open at a time is NOT enforced across
 * instances (each manages its own state) — multiple can be open, which is fine
 * because the panel is portalled to <body> and fixed-positioned, so an open one
 * never shifts the layout of the rows. Escape closes, a click / focus outside
 * closes, and toggling the trigger closes. The trigger is a real <button> with
 * aria-expanded + aria-controls; the panel has role="dialog" (a small
 * non-modal footnote) with an accessible label, is focusable, and is announced
 * to screen readers. Works on touch + keyboard, never hover-only.
 *
 * Copy stays descriptive-not-advice (the glossary content already is) and calm —
 * a gentle footnote, plus a tiny "educational, not medical advice" micro-note.
 */

const PANEL_WIDTH = 288; // px — compact; also clamped to the viewport at 375px
const VIEWPORT_MARGIN = 12; // px — keep the panel off the screen edges
const GAP = 8; // px — distance between trigger and panel

export function ReactionExplainer({ reaction, labelFont = "readout", labelStyle }: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: PANEL_WIDTH,
  });

  const { plain, meaning } = explainReaction(reaction);
  const label = formatReaction(reaction);

  // The portal is only ever rendered while `open`, and `open` can only flip true
  // from a user click — which is always client-side, after hydration. So the
  // portal never runs during SSR and needs no separate "mounted" guard.

  // Position the fixed panel under the trigger, flipped above if it would fall
  // off the bottom, and clamped horizontally so it never overflows at 375px.
  const place = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(PANEL_WIDTH, vw - VIEWPORT_MARGIN * 2);

    // Horizontal: align to the trigger's left, then clamp into the viewport.
    let left = rect.left;
    if (left + width > vw - VIEWPORT_MARGIN) left = vw - VIEWPORT_MARGIN - width;
    if (left < VIEWPORT_MARGIN) left = VIEWPORT_MARGIN;

    // Vertical: below by default; if the panel's measured height would overflow
    // the bottom, flip it above the trigger.
    const panelH = panelRef.current?.offsetHeight ?? 0;
    let top = rect.bottom + GAP;
    if (panelH > 0 && top + panelH > vh - VIEWPORT_MARGIN) {
      const above = rect.top - GAP - panelH;
      if (above >= VIEWPORT_MARGIN) top = above;
    }
    setCoords({ top, left, width });
  };

  // Position when opening, and re-place on scroll / resize while open. `place`
  // reads only refs + the viewport, so it is safe to omit from the deps; the
  // effect intentionally re-runs only on open/close.
  useEffect(() => {
    if (!open) return;
    place();
    // Re-measure once the panel is in the DOM so a flip uses the real height.
    const raf = requestAnimationFrame(place);
    const onMove = () => place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  // Escape to close (return focus to the trigger); click / focus outside closes.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown, true);
    // pointerdown catches touch + mouse before a click resolves elsewhere.
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("focusin", onOutside, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("focusin", onOutside, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`${label} — plain-language explanation`}
        className={`reaction-explainer-trigger ${labelFont === "readout" ? "readout" : ""}`}
        onClick={(e) => {
          // Guard against an ancestor also treating this as its own toggle.
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        style={labelStyle}
      >
        <span className="reaction-explainer-label">{label}</span>
        <span className="reaction-explainer-glyph" aria-hidden="true">
          ?
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={`What is ${label}?`}
            tabIndex={-1}
            className="reaction-explainer-panel"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
            // Stop clicks inside the panel from bubbling to row buttons behind it.
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="reaction-explainer-plain">{plain}</p>
            <p className="reaction-explainer-meaning">{meaning}</p>
            <p className="reaction-explainer-note">Educational, not medical advice.</p>
          </div>,
          document.body,
        )}
    </>
  );
}
