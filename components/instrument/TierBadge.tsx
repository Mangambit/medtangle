import type { SignalTier } from "@/lib/schema";

type Props = {
  tier: SignalTier;
  /** Compact variant for inline use inside a bar row. */
  size?: "sm" | "md";
};

/*
 * A TEXT tier badge — never colour-only. 'coReporting' reads as a neutral-heat
 * chip; 'interactionPattern' gets the reserved violet flag plus a distinct
 * label, so it is legible for colourblind users and in forced-colors mode.
 */
export function TierBadge({ tier, size = "md" }: Props) {
  if (tier === "none") return null;

  const isFlag = tier === "interactionPattern";
  const label = isFlag ? "interaction pattern" : "co-reporting";
  const pad = size === "sm" ? "0.1rem 0.4rem" : "0.18rem 0.5rem";

  return (
    <span
      className="readout"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.34em",
        padding: pad,
        fontSize: "var(--text-caption)",
        fontWeight: 700,
        letterSpacing: "0.02em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
        borderRadius: "2px",
        color: isFlag ? "var(--flag-ink)" : "var(--ink-soft)",
        background: isFlag ? "var(--flag-soft)" : "var(--ground-sunken)",
        border: `1px solid ${isFlag ? "var(--flag)" : "var(--line-strong)"}`,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "0.5em",
          height: "0.5em",
          borderRadius: isFlag ? "1px" : "50%",
          transform: isFlag ? "rotate(45deg)" : "none",
          background: isFlag ? "var(--flag)" : "var(--sig-0)",
        }}
      />
      {label}
    </span>
  );
}
