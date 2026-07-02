"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { DrugMeta } from "@/lib/schema";
import { formatCount } from "@/lib/format";

type Props = {
  drugs: DrugMeta[];
  /** Generic keys already in the regimen — excluded from the list + de-duped. */
  selected: string[];
  /** Add a drug to the regimen. */
  onAdd: (generic: string) => void;
  /** True when the regimen is full (REGIMEN_MAX reached) — input is disabled. */
  disabled?: boolean;
};

/*
 * The "add medication" typeahead for regimen mode. It reuses DrugSlot's
 * accessible combobox pattern (WAI-ARIA combobox + listbox, type-to-filter,
 * Up/Down/Enter/Escape) but is purpose-built for the med-list: it does not hold
 * a "selected" value of its own — every commit APPENDS to the regimen and
 * clears the field, so the user can add drug after drug without friction.
 * Drugs already in the regimen are filtered out of the options (dedupe at the
 * source). No colour-only signalling; visible focus inherited from globals.css.
 */
export function MedicationInput({
  drugs,
  selected,
  onAdd,
  disabled = false,
}: Props) {
  const listId = useId();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chosen = new Set(selected);
    return drugs
      .filter((d) => !chosen.has(d.generic))
      .filter(
        (d) =>
          q === "" ||
          d.display.toLowerCase().includes(q) ||
          d.generic.toLowerCase().includes(q),
      );
  }, [drugs, query, selected]);

  // Does the raw query match ANY drug in the set, ignoring what's already
  // added? Distinguishes "not in the demo set" (show the graceful message) from
  // "you already added the only match" (stay quiet — nothing new to offer).
  const trimmed = query.trim();
  const matchesAnyInSet = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (q === "") return true;
    return drugs.some(
      (d) =>
        d.display.toLowerCase().includes(q) ||
        d.generic.toLowerCase().includes(q),
    );
  }, [drugs, trimmed]);

  // Show the calm "not in the 22-drug demo set" note only when the user has
  // typed something that matches no drug at all — never for an empty field or
  // an already-added match. Kills the silent empty dropdown.
  const showNoMatch =
    open && !disabled && trimmed !== "" && !matchesAnyInSet;

  function commit(drug: DrugMeta) {
    onAdd(drug.generic);
    setQuery("");
    setActive(0);
    // Keep the field focused so adding several drugs in a row stays fast.
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && matches[active]) {
        e.preventDefault();
        commit(matches[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  const placeholder = disabled
    ? "Regimen full — remove one to add another"
    : "Add a medication…";

  const messageId = `${listId}-msg`;
  const listOpen = open && !disabled && matches.length > 0;

  return (
    <div style={{ display: "grid", gap: "0.4rem", position: "relative" }}>
      <label
        htmlFor={inputId}
        style={{
          fontSize: "var(--text-caption)",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "var(--ink-faint)",
          fontWeight: 600,
        }}
      >
        Add medication
      </label>

      <div style={{ position: "relative" }}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listOpen ? listId : showNoMatch ? messageId : undefined}
          aria-autocomplete="list"
          aria-label="Add a medication to your list"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={placeholder}
          className="readout"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // Delay so an option mousedown can register before close.
            window.setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: "100%",
            padding: "0.7rem 2.4rem 0.7rem 0.85rem",
            fontSize: "var(--text-lead)",
            fontWeight: 700,
            color: "var(--ink)",
            background: disabled ? "var(--ground-sunken)" : "var(--ground-raised)",
            border: "1px solid var(--line)",
            borderRadius: "4px",
            outlineOffset: "2px",
            opacity: disabled ? 0.7 : 1,
            cursor: disabled ? "not-allowed" : "text",
          }}
        />
        <span
          aria-hidden="true"
          className="display-italic"
          style={{
            position: "absolute",
            right: "0.7rem",
            top: "50%",
            transform: "translateY(-50%)",
            fontSize: "var(--text-h3)",
            lineHeight: 1,
            color: "var(--ink-faint)",
            pointerEvents: "none",
          }}
        >
          +
        </span>
      </div>

      {listOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Medication options"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 20,
            margin: "0.3rem 0 0",
            padding: "0.3rem",
            listStyle: "none",
            maxHeight: "16rem",
            overflowY: "auto",
            background: "var(--ground-raised)",
            border: "1px solid var(--line-strong)",
            borderRadius: "6px",
            boxShadow: "0 12px 32px -12px oklch(30% 0.03 258 / 0.35)",
          }}
        >
          {matches.map((d, i) => {
            const isActive = i === active;
            return (
              <li
                key={d.generic}
                role="option"
                aria-selected={isActive}
                onMouseDown={(e) => {
                  e.preventDefault();
                  commit(d);
                }}
                onMouseEnter={() => setActive(i)}
                className="readout"
                style={{
                  padding: "0.5rem 0.65rem",
                  fontSize: "var(--text-small)",
                  fontWeight: 500,
                  color: "var(--ink)",
                  borderRadius: "4px",
                  cursor: "pointer",
                  background: isActive ? "var(--ground-sunken)" : "transparent",
                }}
              >
                {d.display}
              </li>
            );
          })}
        </ul>
      )}

      {showNoMatch && (
        <div
          id={messageId}
          role="status"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 20,
            margin: "0.3rem 0 0",
            padding: "0.85rem 0.9rem",
            background: "var(--ground-raised)",
            border: "1px solid var(--line-strong)",
            borderRadius: "6px",
            boxShadow: "0 12px 32px -12px oklch(30% 0.03 258 / 0.35)",
            display: "grid",
            gap: "0.35rem",
          }}
        >
          <p
            className="readout"
            style={{
              margin: 0,
              fontSize: "var(--text-small)",
              fontWeight: 700,
              color: "var(--ink)",
              overflowWrap: "anywhere",
            }}
          >
            &ldquo;{trimmed}&rdquo; isn&rsquo;t in the {formatCount(drugs.length)}
            -drug demo set.
          </p>
          <p
            style={{
              margin: 0,
              fontSize: "var(--text-caption)",
              color: "var(--ink-soft)",
              lineHeight: 1.5,
            }}
          >
            MedTangle&rsquo;s method scales to the full FDA drug list — this build
            ships a curated slice.
          </p>
        </div>
      )}
    </div>
  );
}
