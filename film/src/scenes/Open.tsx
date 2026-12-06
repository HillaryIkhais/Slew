// Open.tsx - the first three scenes.
//
//   alarm    the stop triggers. That is the whole problem in one moment.
//   stair    the market's real ladder, drawn from the live book.
//   gap      your position against that ladder: the part with no book under it.

import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { colors, fonts } from "../theme";
import { Src, Tag, fmtQty, fmtPrice } from "../components/Common";
import books from "../../public/data/books.json";
import facts from "../../public/data/film-facts.json";

const METADAO = books.METADAO;
const META_FACTS = facts.markets.METADAO;

/** A falling line should accelerate, but not with Remotion's default curve. */
const EasingOut = easings.even;

/** One word rising into a mask. The film's single text move. */
const Rise: React.FC<{
  children: React.ReactNode;
  at: number;
  delay?: number;
  size?: number;
  weight?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, at, delay = 0, size = 92, weight = 700, color = colors.bone, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame - at - delay, [0, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.maskReveal,
  });
  return (
    <div style={{ overflow: "hidden", paddingBottom: 8, marginBottom: -8, ...style }}>
      <div
        style={{
          fontFamily: fonts.display,
          fontWeight: weight,
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: -0.025,
          color,
          transform: `translateY(${(1 - p) * 105}%)`,
          opacity: interpolate(p, [0, 0.45, 1], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        {children}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 1. alarm
// ---------------------------------------------------------------------------

export const AlarmScene: React.FC = () => {
  const frame = useCurrentFrame();

  // The mark sits high. The trigger sits below it. The live price falls
  // through the trigger at frame 46.
  const CROSS = 46;
  const MARK_Y = 46;
  const TRIGGER_Y = 214;
  const priceY = interpolate(frame, [0, CROSS], [MARK_Y, TRIGGER_Y], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EasingOut,
  });
  const crossed = frame >= CROSS;
  const flash = interpolate(frame, [CROSS, CROSS + 5, CROSS + 22], [1, 0.85, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shake = crossed
    ? interpolate(frame, [CROSS, CROSS + 3, CROSS + 7, CROSS + 12], [0, -9, 7, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      {/* The flash of the crossing */}
      <AbsoluteFill style={{ background: colors.alarm, opacity: flash * 0.16 }} />

      <AbsoluteFill style={{ padding: "104px 150px 0 150px" }}>
        {/* The chart band */}
        <div style={{ position: "relative", height: 268, marginBottom: 74 }}>
          {/* The mark */}
          <div style={{ position: "absolute", left: 0, right: 0, top: MARK_Y, height: 1, background: colors.ruleHi }} />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: MARK_Y - 30,
              fontFamily: fonts.mono,
              fontSize: 18,
              color: colors.boneDim,
              letterSpacing: 0.8,
            }}
          >
            MARK
          </div>

          {/* The trigger */}
          <div style={{ position: "absolute", left: 0, right: 0, top: TRIGGER_Y, height: 1, background: colors.amber, opacity: 0.85 }} />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: TRIGGER_Y + 12,
              fontFamily: fonts.mono,
              fontSize: 18,
              color: colors.amber,
              letterSpacing: 0.8,
            }}
          >
            STOP TRIGGER
          </div>

          {/* The live price */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: priceY,
              height: 3,
              background: crossed ? colors.alarm : colors.bone,
              boxShadow: crossed ? `0 0 26px ${colors.alarm}` : "none",
              transform: `translateX(${shake}px)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 0,
              top: priceY - 34,
              fontFamily: fonts.mono,
              fontWeight: 600,
              fontSize: 24,
              letterSpacing: 0.8,
              color: crossed ? colors.alarm : colors.bone,
            }}
          >
            {crossed ? "TRIGGERED" : "LIVE PRICE"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <Rise at={58} size={104}>
            Your stop triggered.
          </Rise>
          <Rise at={78} size={104} color={colors.alarm}>
            The position is still open.
          </Rise>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · live market data · the trigger is a price, not a promise
      </Src>
    </AbsoluteFill>
  );
};

// A falling line should accelerate, but not with Remotion's default curve.
// (declared above the scenes that use it)

// ---------------------------------------------------------------------------
// 2. stair
// ---------------------------------------------------------------------------

export const StairScene: React.FC = () => {
  const frame = useCurrentFrame();

  // The real book: the top 16 bid levels, by size.
  const levels = METADAO.bids.slice(0, 16);
  const maxSize = Math.max(...levels.map((l) => l.size));
  const ROW_H = 34;
  const BAR_MAX = 780;
  const PRICE_W = 150;
  const BAR_X = PRICE_W + 34;

  const shown = Math.min(
    levels.length,
    Math.floor(interpolate(frame, [8, 104], [0, levels.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) + 1,
  );

  const totalSize = METADAO.bids.reduce((n, l) => n + l.size, 0);
  const totalUsd = METADAO.bids.reduce((n, l) => n + l.size * l.price, 0);

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "96px 120px 0 120px" }}>
        <Rise at={4} size={64} weight={600}>
          This is what the market has.
        </Rise>
        <div
          style={{
            marginTop: 40,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          {/* The ladder */}
          <div style={{ position: "relative", width: 1080 }}>
            {levels.map((l, i) => {
              const on = i < shown;
              const w = Math.max(2, (l.size / maxSize) * BAR_MAX);
              return (
                <div
                  key={l.price}
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: i * ROW_H,
                    height: ROW_H,
                    display: "flex",
                    alignItems: "center",
                    opacity: on ? 1 : 0,
                    transform: `translateX(${(1 - (on ? 1 : 0)) * -70}px)`,
                  }}
                >
                  <div
                    style={{
                      width: PRICE_W,
                      textAlign: "right",
                      fontFamily: fonts.mono,
                      fontSize: 18,
                      color: colors.boneDim,
                    }}
                  >
                    {fmtPrice(l.price)}
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      left: BAR_X,
                      top: 13,
                      height: 9,
                      width: w,
                      background: colors.phosphor,
                      opacity: 0.85,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: BAR_X + w + 18,
                      fontFamily: fonts.mono,
                      fontSize: 17,
                      color: colors.boneFaint,
                    }}
                  >
                    {fmtQty(l.size)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* The summary */}
          <div style={{ width: 380, paddingTop: 4 }}>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneFaint }}>BID LEVELS</div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 58, color: colors.bone, marginTop: 4 }}>
              {METADAO.bids.length}
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneFaint, marginTop: 26 }}>TOTAL SIZE</div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 58, color: colors.bone, marginTop: 4 }}>
              {fmtQty(totalSize)}
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneFaint, marginTop: 26 }}>NOTIONAL</div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 58, color: colors.phosphor, marginTop: 4 }}>
              ${Math.round(totalUsd).toLocaleString("en-US")}
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · METADAO · live L2 book · slot {String(METADAO.slot)} · the top {levels.length} of {METADAO.bids.length} bid levels
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 3. gap
// ---------------------------------------------------------------------------

export const GapScene: React.FC = () => {
  const frame = useCurrentFrame();

  const coverage = META_FACTS.coverage;
  const fillP = interpolate(frame, [10, 52], [0, coverage], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.standard,
  });
  const bareP = interpolate(frame, [30, 74], [0, 1 - coverage], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.standard,
  });

  const W = 1600;

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "96px 160px 0 160px" }}>
        <Rise at={2} size={64} weight={600}>
          This is what you need.
        </Rise>

        {/* The position bar */}
        <div style={{ marginTop: 74, width: W }}>
          <div
            style={{
              position: "relative",
              height: 132,
              border: `1px solid ${colors.ruleHi}`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${fillP * 100}%`,
                background: "rgba(55,226,208,0.55)",
                borderRight: `2px solid ${colors.phosphor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: `${fillP * 100}%`,
                top: 0,
                bottom: 0,
                width: `${bareP * 100}%`,
                background: `repeating-linear-gradient(45deg, rgba(255,77,94,0.42) 0 7px, rgba(255,77,94,0.14) 7px 14px)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  fontFamily: fonts.mono,
                  fontWeight: 600,
                  fontSize: 26,
                  color: "#ffd7db",
                }}
              >
                {bareP > 0.02 ? `${((1 - coverage) * 100).toFixed(1)}% UNCOVERED` : ""}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 16,
            }}
          >
            <Tag tone="good">
              {(coverage * 100).toFixed(1)}% — {fmtQty(META_FACTS.executable)} contracts the book can absorb
            </Tag>
            <Tag tone="bad">
              {fmtQty(META_FACTS.exposed)} contracts with no book under them
            </Tag>
          </div>
        </div>

        <div style={{ marginTop: 66, maxWidth: 1180 }}>
          <Rise at={64} size={58} weight={600} color={colors.alarm}>
            A stop order is not a price. It is a claim on liquidity.
          </Rise>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · METADAO · $50,000 long exit · 1% slippage band · slot {String(META_FACTS.slot)}
      </Src>
    </AbsoluteFill>
  );
};
