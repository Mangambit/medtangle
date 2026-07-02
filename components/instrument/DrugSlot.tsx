"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { DrugMeta } from "@/lib/schema";

type Props = {
  /** Slot label, e.g. "Drug A" / "Drug B". */
  label: string;
  drugs: DrugMeta[];
  /** Currently selected generic key, or null. */
  value: string | null;
  /** The other slot's value, so we can disable picking the same drug twice. */
  otherValue: string | null;
  onChange: (generic: string | null) => void;
};

/*
 * One labelled drug "slot": an accessible typeahead (WAI-ARIA combobox with a
 * listbox popup) over the bundle's drugs[]. Keyboard: type to filter, Up/Down
 * to move, Enter to select, Escape to close. The current selection renders in
 * the mono readout face. Selecting the same drug already in the other slot is
 * blocked (a pair needs two distinct drugs). No color-only signalling.
 */
export function DrugSlot({
  label,
  drugs,
  value,
  otherValue,
  onChange,
}: Props) {
  const listId = useId();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = value ? drugs.find((d) => d.generic === value) ?? null : null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drugs
      .filter((d) => d.generic !== otherValue)
      .filter(
        (d) =>
          q === "" ||
          d.display.toLowerCase().includes(q) ||
          d.generic.toLowerCase().includes(q),
      );
  }, [drugs, query, otherValue]);

  function commit(drug: DrugMeta) {
    onChange(drug.generic);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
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

  const displayValue = open ? query : selected?.display ?? "";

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
        {label}
      </label>

      <div style={{ position: "relative" }}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={`${label}: choose a drug`}
          autoComplete="off"
          spellCheck={false}
          placeholder="Type a drug name…"
          className="readout"
          value={displayValue}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // Delay so option mousedown can register.
            window.setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={handleKeyDown}
          style={{
            width: "100%",
            padding: "0.7rem 2.2rem 0.7rem 0.85rem",
            fontSize: "var(--text-lead)",
            fontWeight: 700,
            color: "var(--ink)",
            background: "var(--ground-raised)",
            border: `1px solid ${selected ? "var(--line-strong)" : "var(--line)"}`,
            borderRadius: "4px",
            outlineOffset: "2px",
          }}
        />
        {selected && !open && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange(null);
              setQuery("");
              inputRef.current?.focus();
            }}
            style={{
              position: "absolute",
              right: "0.5rem",
              top: "50%",
              transform: "translateY(-50%)",
              width: "1.5rem",
              height: "1.5rem",
              border: "none",
              background: "transparent",
              color: "var(--ink-faint)",
              cursor: "pointer",
              fontSize: "1rem",
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>

      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} options`}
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
    </div>
  );
}
