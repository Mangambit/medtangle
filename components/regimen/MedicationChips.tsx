"use client";

import type { DrugMeta } from "@/lib/schema";

type Props = {
  /** Regimen generic keys, in add order. */
  regimen: string[];
  index: Map<string, DrugMeta>;
  /** Remove one drug from the regimen. */
  onRemove: (key: string) => void;
  /** Clear the whole regimen. */
  onClear: () => void;
  /** Keys that carry at least one signal in some pair — get a subtle mark. */
  signalKeys: Set<string>;
  /**
   * The "ringleader" drug — in the most flagged pairs — when a clear one exists.
   * Its chip gets a distinct violet flag rail echoing the "Where to start"
   * callout, so the insight and the chip agree. Null when there is no hub.
   */
  ringleaderKey?: string | null;
};

/*
 * "Your medications" — the removable chip list that is the regimen's visible
 * state. Each chip shows the drug's display name and an × to remove it; a chip
 * whose drug participates in a signalled pair gets a small violet-neutral dot
 * (with a text title, never colour alone) so the list hints at where the
 * attention is. A "clear" affordance resets the whole list. Mono readout face,
 * hairline borders, focus-visible from globals.css.
 */
export function MedicationChips({
  regimen,
  index,
  onRemove,
  onClear,
  signalKeys,
  ringleaderKey = null,
}: Props) {
  if (regimen.length === 0) return null;

  return (
    <div style={{ display: "grid", gap: "0.7rem" }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <h2
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            fontWeight: 600,
            margin: 0,
          }}
        >
          Your medications · {regimen.length}
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            letterSpacing: "0.04em",
            color: "var(--ink-faint)",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            padding: "0.1rem 0.2rem",
            textDecoration: "underline",
            textUnderlineOffset: "3px",
          }}
        >
          clear all
        </button>
      </div>

      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexWrap: "wrap",
          gap: "0.55rem",
        }}
      >
        {regimen.map((key) => {
          const display = index.get(key)?.display ?? key;
          const inSignal = signalKeys.has(key);
          const isRingleader = ringleaderKey === key;
          return (
            <li key={key}>
              <span
                className="readout"
                title={
                  isRingleader
                    ? "the medication in the most flagged pairs — start here"
                    : undefined
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.4rem 0.4rem 0.4rem 0.7rem",
                  fontSize: "var(--text-small)",
                  fontWeight: 700,
                  color: "var(--ink)",
                  background: isRingleader
                    ? "var(--flag-soft)"
                    : "var(--ground-raised)",
                  border: `1px solid ${isRingleader ? "var(--flag)" : inSignal ? "var(--line-strong)" : "var(--line)"}`,
                  borderRadius: "999px",
                }}
              >
                {isRingleader ? (
                  <span
                    aria-hidden="true"
                    title="the medication in the most flagged pairs"
                    style={{
                      width: "0.45rem",
                      height: "0.45rem",
                      borderRadius: "1px",
                      transform: "rotate(45deg)",
                      background: "var(--flag)",
                      flex: "0 0 auto",
                    }}
                  />
                ) : (
                  inSignal && (
                    <span
                      aria-hidden="true"
                      title="participates in a signalled pair"
                      style={{
                        width: "0.45rem",
                        height: "0.45rem",
                        borderRadius: "50%",
                        background: "var(--sig-1)",
                        flex: "0 0 auto",
                      }}
                    />
                  )
                )}
                {display}
                <button
                  type="button"
                  aria-label={`Remove ${display}`}
                  onClick={() => onRemove(key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "1.4rem",
                    height: "1.4rem",
                    border: "none",
                    background: "transparent",
                    color: "var(--ink-faint)",
                    cursor: "pointer",
                    fontSize: "1.05rem",
                    lineHeight: 1,
                    borderRadius: "50%",
                    padding: 0,
                  }}
                >
                  ×
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
