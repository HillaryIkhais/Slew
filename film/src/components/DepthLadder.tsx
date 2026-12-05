// DepthLadder - SLEW's signature graphic.
//
// The exit-depth profile: what a stop order can actually reach.
//
//   x  quantity of the position you can sell
//   y  price
//
// The staircase IS the live bid book inside the slippage band. The phosphor
// mass under it is liquidity that exists. The hatched red region to the right
// is the part of the position that has no book under it at any price the stop
// will accept.
//
// The one move: the chart opens tight on the executable sliver, so the shape of
// the book is legible, then the x-axis pulls back to the whole position and
// the exposed region floods in. The reader sees the shape and the size of the
// hole at the same time.

import React from "react";
import { colors, fonts } from "../theme";
import { fmtPrice, fmtQty } from "./Common";

export type LadderStep = { price: number; fromQty: number; toQty: number };

const W = 1200;
const H = 560;
const PLOT = { l: 104, r: 1160, t: 104, b: 452 };

export const DepthLadder: React.FC<{
  steps: LadderStep[];
  size: number;
  trigger: number;
  boundary: number;
  mark: number;
  /** 0..1 — how much of the staircase has drawn. */
  draw?: number;
  /** 0..1 — how far the x-axis has pulled back to the whole position. */
  zoom?: number;
  /** 0..1 — how much of the exposed region has flooded in. */
  exposure?: number;
  /** 0..1 — opacity of the callouts. */
  labels?: number;
}> = ({
  steps,
  size,
  trigger,
  boundary,
  mark,
  draw = 1,
  zoom = 1,
  exposure = 0,
  labels = 1,
}) => {
  const executable = steps.length ? steps[steps.length - 1].toQty : 0;

  // The price domain never changes: the trigger, the slippage limit and the
  // book levels are the whole story in price terms.
  const prices = [mark, trigger, boundary, ...steps.map((s) => s.price)].filter(
    (p) => Number.isFinite(p) && p > 0,
  );
  const pMinRaw = Math.min(...prices);
  const pMaxRaw = Math.max(...prices);
  const pPad = (pMaxRaw - pMinRaw) * 0.22 || pMaxRaw * 0.01;
  const pMin = pMinRaw - pPad;
  const pMax = pMaxRaw + pPad;

  // The x-domain pulls back from the executable sliver to the whole position.
  const tightSize = Math.max(executable * 1.18, size * 0.004);
  const viewSize = tightSize + (size - tightSize) * zoom;

  const xOf = (qty: number) => PLOT.l + (Math.max(0, Math.min(qty, viewSize)) / viewSize) * (PLOT.r - PLOT.l);
  const yOf = (price: number) =>
    PLOT.b - ((price - pMin) / (pMax - pMin)) * (PLOT.b - PLOT.t);

  // The staircase, drawn level by level.
  const shown = Math.max(1, Math.round(steps.length * Math.min(1, draw)));
  const visible = steps.slice(0, shown);

  const linePts: string[] = [];
  if (visible.length) {
    linePts.push(`${xOf(visible[0].fromQty)},${yOf(visible[0].price)}`);
    visible.forEach((s, i) => {
      linePts.push(`${xOf(s.toQty)},${yOf(s.price)}`);
      const next = visible[i + 1];
      if (next) linePts.push(`${xOf(s.toQty)},${yOf(next.price)}`);
    });
  }
  const linePath = linePts.length ? `M ${linePts.join(" L ")}` : "";

  const fillPath = visible.length
    ? `${linePath} L ${xOf(visible[visible.length - 1].toQty)},${PLOT.b} L ${xOf(0)},${PLOT.b} Z`
    : "";

  const xExec = xOf(executable);

  // Price ticks: the mark, the trigger and the slippage limit, plus the book.
  const yTicks = [
    { v: mark, label: "MARK", color: colors.boneDim },
    { v: trigger, label: "TRIGGER", color: colors.amber },
    { v: boundary, label: "SLIPPAGE LIMIT", color: colors.amber },
  ];

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    f,
    x: PLOT.l + f * (PLOT.r - PLOT.l),
  }));

  const coverage = size > 0 ? (executable / size) * 100 : 0;
  const exposedPct = 100 - coverage;

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* The callouts live above the plot in HTML, so they use the film's
          type and can never be clipped by the SVG frame. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: PLOT.l,
          right: W - PLOT.r,
          display: "flex",
          justifyContent: "space-between",
          opacity: labels,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: fonts.mono,
              fontWeight: 600,
              fontSize: 34,
              color: colors.phosphor,
              letterSpacing: -0.5,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            EXECUTABLE {fmtQty(executable)}
          </div>
          <div
            style={{
              fontFamily: fonts.mono,
              fontSize: 19,
              color: colors.boneDim,
              marginTop: 6,
            }}
          >
            {coverage.toFixed(1)}% of the position can exit inside the band
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontFamily: fonts.mono,
              fontWeight: 600,
              fontSize: 34,
              color: colors.alarm,
              letterSpacing: -0.5,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            STILL EXPOSED {fmtQty(size - executable)}
          </div>
          <div
            style={{
              fontFamily: fonts.mono,
              fontSize: 19,
              color: colors.boneDim,
              marginTop: 6,
            }}
          >
            {exposedPct.toFixed(1)}% has no book under it
          </div>
        </div>
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <pattern id="slew-hatch" width="13" height="13" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="13" stroke={colors.alarm} strokeWidth="1.4" opacity="0.42" />
          </pattern>
        </defs>

        {/* Plot frame */}
        <rect
          x={PLOT.l}
          y={PLOT.t}
          width={PLOT.r - PLOT.l}
          height={PLOT.b - PLOT.t}
          fill="rgba(14,32,41,0.55)"
          stroke={colors.rule}
        />

        {/* The exposed region: the part of the position with no book under it. */}
        {exposure > 0.001 && (
          <g opacity={exposure}>
            <rect
              x={xExec}
              y={PLOT.t}
              width={Math.max(0, PLOT.r - xExec)}
              height={PLOT.b - PLOT.t}
              fill="rgba(255,77,94,0.10)"
            />
            <rect
              x={xExec}
              y={PLOT.t}
              width={Math.max(0, PLOT.r - xExec)}
              height={PLOT.b - PLOT.t}
              fill="url(#slew-hatch)"
            />
            <line
              x1={xExec}
              y1={PLOT.t}
              x2={xExec}
              y2={PLOT.b}
              stroke={colors.phosphor}
              strokeWidth="2"
              strokeDasharray="5 5"
            />
          </g>
        )}

        {/* The executable mass */}
        {fillPath && (
          <path d={fillPath} fill={colors.phosphor} opacity="0.24" />
        )}

        {/* The ladder */}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={colors.phosphor}
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Price markers */}
        {yTicks.map((t) => (
          <g key={t.label}>
            <line
              x1={PLOT.l}
              y1={yOf(t.v)}
              x2={PLOT.r}
              y2={yOf(t.v)}
              stroke={t.color}
              strokeWidth={t.label === "MARK" ? 1 : 1.6}
              strokeDasharray={t.label === "MARK" ? "2 6" : "8 6"}
              opacity={t.label === "MARK" ? 0.4 : 0.85}
            />
            <text
              x={PLOT.r - 8}
              y={yOf(t.v) - 8}
              textAnchor="end"
              fill={t.color}
              fontFamily={fonts.mono}
              fontSize="17"
              letterSpacing="0.5"
            >
              {t.label} {fmtPrice(t.v)}
            </text>
          </g>
        ))}

        {/* Quantity axis */}
        {xTicks.map((t) => (
          <g key={t.f}>
            <line
              x1={t.x}
              y1={PLOT.b}
              x2={t.x}
              y2={PLOT.b + 8}
              stroke={colors.ruleHi}
              strokeWidth="1.4"
            />
            <text
              x={t.x}
              y={PLOT.b + 34}
              textAnchor="middle"
              fill={colors.boneFaint}
              fontFamily={fonts.mono}
              fontSize="16"
            >
              {t.f === 0 ? "0" : `${Math.round(t.f * 100)}%`}
            </text>
          </g>
        ))}

        <text
          x={PLOT.l + (PLOT.r - PLOT.l) / 2}
          y={PLOT.b + 72}
          textAnchor="middle"
          fill={colors.boneFaint}
          fontFamily={fonts.mono}
          fontSize="17"
          letterSpacing="1.6"
        >
          QUANTITY OF YOUR POSITION YOU CAN SELL
        </text>
      </svg>
    </div>
  );
};
