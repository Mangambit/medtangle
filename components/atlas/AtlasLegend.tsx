import { formatCount } from "@/lib/format";

type Props = {
  drugCount: number;
  signalledPairCount: number;
  flaggedPairCount: number;
};

/*
 * The atlas legend + reading key. Sits beside the ChordAtlas and does the work
 * the diagram must not do with colour alone: it states the count summary in
 * text and explains what ribbon thickness / colour / the violet flag mean. It
 * is the visible companion to the SVG's aria-label.
 */
export function AtlasLegend({
  drugCount,
  signalledPairCount,
  flaggedPairCount,
}: Props) {
  return (
    <aside
      aria-label="How to read the atlas"
      style={{ display: "grid", gap: "1.1rem", alignContent: "start" }}
    >
      <p
        className="readout"
        style={{
          fontSize: "var(--text-caption)",
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: "var(--ink-faint)",
          margin: 0,
        }}
      >
        The tangle
      </p>

      <dl
        className="readout"
        style={{
          display: "flex",
          gap: "1.6rem",
          flexWrap: "wrap",
          margin: 0,
        }}
      >
        <Count value={drugCount} label="drugs" />
        <Count value={signalledPairCount} label="signalled pairs" />
        <Count value={flaggedPairCount} label="interaction patterns" flag />
      </dl>

      <p
        style={{
          fontSize: "var(--text-small)",
          color: "var(--ink-soft)",
          margin: 0,
          maxWidth: "44ch",
          lineHeight: 1.55,
        }}
      >
        Each arc is a drug; each thread is a pair that carries a co-reporting
        signal. Pairs with no signal draw nothing. A thread runs{" "}
        <strong style={{ fontWeight: 700 }}>thicker and hotter</strong> as its
        peak signal (omega&nbsp;0.025) climbs; the rarer{" "}
        <span style={{ color: "var(--flag-ink)", fontWeight: 700 }}>
          interaction-pattern
        </span>{" "}
        pairs are drawn in violet, on top.
      </p>

      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "grid",
          gap: "0.55rem",
        }}
      >
        <LegendRow swatch="var(--sig-0)" thin>
          weak co-reporting signal · thin, cool
        </LegendRow>
        <LegendRow swatch="var(--sig-2)">
          strong co-reporting signal · thick, coral
        </LegendRow>
        <LegendRow swatch="var(--flag)" flag>
          interaction pattern · violet, beyond each drug alone
        </LegendRow>
      </ul>
    </aside>
  );
}

function Count({
  value,
  label,
  flag = false,
}: {
  value: number;
  label: string;
  flag?: boolean;
}) {
  return (
    <div style={{ display: "grid", gap: "0.05rem" }}>
      <span
        style={{
          fontSize: "var(--text-h3)",
          fontWeight: 700,
          color: flag ? "var(--flag-ink)" : "var(--ink)",
          lineHeight: 1,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {formatCount(value)}
      </span>
      <span
        style={{
          fontSize: "var(--text-caption)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--ink-faint)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function LegendRow({
  swatch,
  children,
  thin = false,
  flag = false,
}: {
  swatch: string;
  children: React.ReactNode;
  thin?: boolean;
  flag?: boolean;
}) {
  return (
    <li
      className="readout"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.7rem",
        fontSize: "var(--text-caption)",
        color: "var(--ink-soft)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          flex: "0 0 auto",
          width: "1.8rem",
          height: thin ? "2px" : flag ? "5px" : "6px",
          borderRadius: "999px",
          background: swatch,
          boxShadow: flag ? "0 0 0 1px var(--flag)" : "none",
        }}
      />
      {children}
    </li>
  );
}
