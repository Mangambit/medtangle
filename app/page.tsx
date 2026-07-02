import { SignalsBundleSchema } from "@/lib/schema";
import { formatCount, formatGeneratedAt } from "@/lib/format";
import { RegimenInstrument } from "@/components/regimen/RegimenInstrument";
import rawSignals from "@/lib/data/signals.json";

/*
 * Home = the MedTangle instrument. Server component: it loads the static,
 * demo-safe signals bundle (no live openFDA calls anywhere in the app),
 * validates it against the canonical schema, and hands drugs + pairs to the
 * client instrument. Data-driven end to end — nothing about specific pairs or
 * values is hardcoded here.
 */
export default function Home() {
  // Validate the bundle shape at the boundary; fail loud in dev if it drifts.
  const bundle = SignalsBundleSchema.parse(rawSignals);
  const pairCount = bundle.pairs.length;
  const drugCount = bundle.drugs.length;

  return (
    <main className="instrument">
      {/* Hero: the instrument's identity + the honest one-line framing. */}
      <header style={{ marginBottom: "clamp(2rem, 1.4rem + 3vw, 4rem)" }}>
        <p
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: "var(--ink-faint)",
            margin: "0 0 0.9rem",
          }}
        >
          Polypharmacy Signal Atlas
        </p>
        <h1
          className="display"
          style={{
            fontSize: "var(--text-display)",
            margin: "0 0 1.1rem",
            color: "var(--ink)",
            maxWidth: "16ch",
          }}
        >
          Med
          <span className="display-italic">Tangle</span>
        </h1>
        <p
          style={{
            fontSize: "var(--text-lead)",
            color: "var(--ink-soft)",
            maxWidth: "54ch",
            margin: "0 0 1.4rem",
          }}
        >
          List your medications and MedTangle scans every pair in the regimen,
          ranking which get co-reported with serious reactions in the
          FDA&rsquo;s public data &mdash; worst first, as screening signals to
          raise with a pharmacist, never risk or advice.
        </p>
        <p
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            color: "var(--ink-faint)",
            margin: 0,
            display: "flex",
            gap: "1.4rem",
            flexWrap: "wrap",
          }}
        >
          <span>{formatCount(drugCount)} drugs</span>
          <span>{formatCount(pairCount)} precomputed pairs</span>
          <span>{bundle.source}</span>
          <span>updated {formatGeneratedAt(bundle.generatedAt)}</span>
        </p>
      </header>

      <RegimenInstrument drugs={bundle.drugs} pairs={bundle.pairs} />

      {/* How to read the scale — grounds the heat ramp and the flag tier. */}
      <section
        aria-label="How to read this instrument"
        style={{
          marginTop: "clamp(3rem, 2rem + 4vw, 5rem)",
          borderTop: "1px solid var(--line)",
          paddingTop: "clamp(1.5rem, 1rem + 2vw, 2.5rem)",
          display: "grid",
          gap: "1.4rem",
        }}
      >
        <h2
          style={{
            fontSize: "var(--text-caption)",
            textTransform: "uppercase",
            letterSpacing: "0.14em",
            color: "var(--ink-faint)",
            fontWeight: 600,
            margin: 0,
          }}
        >
          Reading the scale
        </h2>
        <div
          style={{
            display: "grid",
            gap: "clamp(1rem, 0.6rem + 2vw, 2.4rem)",
            gridTemplateColumns: "repeat(auto-fit, minmax(15rem, 1fr))",
          }}
        >
          <ScaleNote title="Signal strength" accent="var(--sig-1)">
            Bars and the gauge encode <strong>omega 0.025</strong> — the
            conservative lower bound of a disproportionality score. Calm
            blue-grey means near the noise floor; amber to deep coral means
            increasingly co-reported beyond chance.
          </ScaleNote>
          <ScaleNote title="Co-reporting signal" accent="var(--sig-2)">
            A reaction shows up with this drug pair more than the database would
            produce by chance. It is confounded by co-prescription — a reason to
            look closer, not a verdict.
          </ScaleNote>
          <ScaleNote title="Interaction pattern" accent="var(--flag)">
            The rarer, stronger tier, shown in violet: the co-reporting excess
            sits <em className="display-italic">beyond</em> what each drug shows
            on its own.
          </ScaleNote>
        </div>
      </section>
    </main>
  );
}

function ScaleNote({
  title,
  accent,
  children,
}: {
  title: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <span
          aria-hidden="true"
          style={{
            width: "1.4rem",
            height: "0.35rem",
            borderRadius: "999px",
            background: accent,
          }}
        />
        <h3
          className="readout"
          style={{
            fontSize: "var(--text-small)",
            fontWeight: 700,
            margin: 0,
            color: "var(--ink)",
          }}
        >
          {title}
        </h3>
      </div>
      <p
        style={{
          fontSize: "var(--text-small)",
          color: "var(--ink-soft)",
          margin: 0,
          lineHeight: 1.55,
        }}
      >
        {children}
      </p>
    </div>
  );
}
