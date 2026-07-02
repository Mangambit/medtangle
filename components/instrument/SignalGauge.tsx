import {
  signalPosition,
  signalColor,
  signalBand,
  SCALE_MIN,
  SCALE_MAX,
} from "@/lib/signal-color";
import { formatOmega, formatCount } from "@/lib/format";

type Props = {
  /** maxOmega025 for the selected pair — the gauge's headline value. */
  value: number;
  /** Reaction term backing the max value, for the caption. */
  label: string;
  /**
   * Total co-reports for the pair (nAB — reports naming both drugs). Shown in
   * mono directly beneath the peak value so the strength number is always read
   * alongside the size of the evidence base it rests on.
   */
  nAB: number;
};

/*
 * The hero SIGNAL GAUGE. A 180deg arc showing where the pair's strongest
 * signal (maxOmega025) sits on the fixed 0.5..6 heat domain. The needle EASES
 * from rest to its resting angle like a settling instrument needle (no bounce),
 * gated by prefers-reduced-motion. The numeric value and strength word are
 * always shown, so the gauge never relies on the needle or colour alone.
 */
const START_ANGLE = -90; // left end of the 180deg sweep
const SWEEP = 180;

export function SignalGauge({ value, label, nAB }: Props) {
  const pos = signalPosition(value);
  const color = signalColor(value);
  const band = signalBand(value);
  const restAngle = START_ANGLE + pos * SWEEP;

  // Needle correctness vs. the settle animation are separated:
  //
  // CORRECTNESS — the needle line is drawn straight to polar(restAngle) in SVG
  // user space, so its RESTING position is exact and engine-independent (max
  // domain always points to the high/right end). The old code rotated a
  // horizontal needle by a CSS transform whose pivot depended on
  // transform-box/transform-origin semantics that differ across engines, which
  // swung the high end the wrong way — that is the bug this fixes.
  //
  // SETTLE — a pure-CSS keyframe (needle-settle in globals.css) sweeps the
  // needle in from the low end to its resting angle. It is declarative (runs on
  // mount, no JS trigger — so it cannot get stuck if rAF is throttled), the
  // committed geometry is already correct, and the whole animation is gated by
  // the global prefers-reduced-motion rule.
  const sweptBackDeg = -(pos * SWEEP); // start offset relative to the resting angle

  // Arc geometry (viewBox 200x120, centre at 100,100, radius 82).
  const cx = 100;
  const cy = 100;
  const r = 82;

  // Ticks at each integer omega within the domain for a real instrument face.
  const ticks: number[] = [];
  for (let v = Math.ceil(SCALE_MIN); v <= SCALE_MAX; v += 1) ticks.push(v);

  return (
    <div style={{ display: "grid", gap: "0.4rem", justifyItems: "center" }}>
      <svg
        viewBox="0 0 200 120"
        width="100%"
        style={{ maxWidth: "320px", overflow: "visible" }}
        role="img"
        aria-label={`Peak signal for this pair: omega 0.025 lower bound ${formatOmega(value)}, ${band}, on a scale from ${SCALE_MIN} to ${SCALE_MAX}, based on ${formatCount(nAB)} co-reports of both drugs`}
      >
        {/* Base arc (the noise-to-signal track). */}
        <path
          d={arcPath(cx, cy, r, START_ANGLE, START_ANGLE + SWEEP)}
          fill="none"
          stroke="var(--ground-sunken)"
          strokeWidth={8}
          strokeLinecap="round"
        />
        {/* Filled arc up to the value's position, tinted by heat. */}
        <path
          d={arcPath(cx, cy, r, START_ANGLE, restAngle)}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
        />
        {/* Integer ticks. */}
        {ticks.map((t) => {
          const a =
            START_ANGLE + signalPosition(t) * SWEEP;
          const p1 = polar(cx, cy, r - 10, a);
          const p2 = polar(cx, cy, r + 1, a);
          return (
            <line
              key={t}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="var(--line-strong)"
              strokeWidth={1}
            />
          );
        })}
        {/* Needle — its resting endpoint is exact (polar of restAngle). The
            wrapping <g> sweeps it in from the low end via a pure-CSS keyframe
            that pivots about the hub; the committed position is correct even if
            the transient is skipped (reduced motion) or throttled. */}
        <g
          className="gauge-needle"
          style={
            {
              transformOrigin: `${cx}px ${cy}px`,
              "--needle-sweep": `${sweptBackDeg}deg`,
            } as React.CSSProperties
          }
        >
          <line
            x1={cx}
            y1={cy}
            x2={polar(cx, cy, r - 6, restAngle).x}
            y2={polar(cx, cy, r - 6, restAngle).y}
            stroke="var(--ink)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </g>
        <circle cx={cx} cy={cy} r={5} fill="var(--ink)" />
      </svg>

      <div style={{ textAlign: "center", marginTop: "-0.2rem" }}>
        <span
          className="readout"
          style={{
            fontSize: "var(--text-readout)",
            fontWeight: 700,
            color: "var(--ink)",
            lineHeight: 1,
          }}
        >
          {formatOmega(value)}
        </span>
        <div
          style={{
            fontSize: "var(--text-caption)",
            color: "var(--ink-faint)",
            marginTop: "0.3rem",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          peak signal · {band}
        </div>
        <div
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            color: "var(--ink-faint)",
            marginTop: "0.2rem",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          based on {formatCount(nAB)} co-reports
        </div>
        <div
          className="readout"
          style={{
            fontSize: "var(--text-caption)",
            color: "var(--ink-soft)",
            marginTop: "0.15rem",
            maxWidth: "24ch",
          }}
        >
          {label}
        </div>
      </div>
    </div>
  );
}

/**
 * Point on a circle at angle (degrees, 0 = up, clockwise).
 * Coordinates are rounded to 2dp so the SVG attribute strings are IDENTICAL
 * on server and client — full-precision floats serialize differently between
 * the two and trip a React hydration mismatch. 2dp is ample on a 200-unit
 * viewBox.
 */
function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { x: round(cx + r * Math.cos(rad)), y: round(cy + r * Math.sin(rad)) };
}

/** SVG arc path from startDeg to endDeg along radius r. */
function arcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweep = endDeg > startDeg ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} ${sweep} ${end.x} ${end.y}`;
}
