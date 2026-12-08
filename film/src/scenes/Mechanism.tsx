// Mechanism.tsx - the middle three scenes.
//
//   mechanism  SLEW's exit-depth profile, drawn from the live book: the
//              film's signature moment. The chart opens tight on the
//              executable sliver, then the axis pulls back to the whole
//              position and the exposed region floods in.
//   action     the real product: the fields a trader actually sets.
//   verdict    the real product's verdict, with the number that matters.

import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { colors, fonts } from "../theme";
import { Src, Tag, fmtQty, fmtPrice } from "../components/Common";
import { DepthLadder } from "../components/DepthLadder";
import facts from "../../public/data/film-facts.json";

const META = facts.markets.METADAO;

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
// 4. mechanism
// ---------------------------------------------------------------------------

export const MechanismScene: React.FC = () => {
  const frame = useCurrentFrame();

  // Phase A: the staircase draws itself, the axis still tight on the sliver.
  // Phase B: the axis pulls back to the whole position and the hole appears.
  const draw = interpolate(frame, [12, 74], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.standard,
  });
  const zoom = interpolate(frame, [86, 158], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.even,
  });
  const exposure = interpolate(frame, [116, 168], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.standard,
  });
  const labels = interpolate(frame, [10, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "84px 110px 0 110px" }}>
        <Rise at={2} size={56} weight={600}>
          SLEW walks the live book inside your slippage band.
        </Rise>
        <div style={{ marginTop: 44 }}>
          <DepthLadder
            steps={META.steps}
            size={META.size}
            trigger={META.trigger}
            boundary={META.boundary}
            mark={META.mark}
            draw={draw}
            zoom={zoom}
            exposure={exposure}
            labels={labels}
          />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 6,
          }}
        >
          <Tag tone="plain">
            Bid levels inside the band: {META.levelsInBand} of {META.levelsTotal} · avg fill {fmtPrice(META.averageFillPrice)}
          </Tag>
          <Tag tone="warn">
            {fmtQty(META.sizeBelowBand)} contracts sit below the limit, out of reach
          </Tag>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · METADAO · live L2 book · slot {String(META.slot)} · $50,000 long exit · 1% slippage band
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 5. action
// ---------------------------------------------------------------------------

export const ActionScene: React.FC = () => {
  const frame = useCurrentFrame();

  // Three annotations, one per field, drawn over the real screenshot.
  const marks = [
    { at: 24, x: 196, label: "METADAO", color: colors.bone },
    { at: 38, x: 806, label: "27,717.72 contracts", color: colors.bone },
    { at: 52, x: 806, label: "1% slippage band", color: colors.amber },
  ];

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      {/* The real product's fields, as a real screenshot. */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 1700,
            height: 956,
            transform: "scale(1.06)",
            border: `1px solid ${colors.rule}`,
          }}
        >
          <img
            src={staticFile("shots/broll-06-fields-clip.png")}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          {/* Annotation rules: a drawn pointer, not a fake cursor. */}
          {marks.map((m) => {
            const p = interpolate(frame - m.at, [0, 12], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: easings.maskReveal,
            });
            return (
              <div
                key={m.label}
                style={{
                  position: "absolute",
                  left: m.x,
                  top: 150,
                  transform: `translateY(${(1 - p) * -18}px)`,
                  opacity: p,
                }}
              >
                <div
                  style={{
                    width: 2,
                    height: 58,
                    background: m.color,
                    opacity: 0.8,
                  }}
                />
                <div
                  style={{
                    marginTop: 6,
                    fontFamily: fonts.mono,
                    fontSize: 24,
                    fontWeight: 500,
                    color: m.color,
                    whiteSpace: "nowrap",
                  }}
                >
                  {m.label}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ padding: "70px 110px 0 110px" }}>
        <Rise at={2} size={56} weight={600}>
          One position. One band. One live book.
        </Rise>
      </AbsoluteFill>

      <Src>
        The live product · SLEW · Phoenix public REST API · no credentials, no signing
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 6. verdict
// ---------------------------------------------------------------------------

export const VerdictScene: React.FC = () => {
  const frame = useCurrentFrame();

  const badge = interpolate(frame - 8, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const scale = interpolate(badge, [0, 1], [1.08, 1]);
  const bigP = interpolate(frame - 30, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      {/* The real product's instrument, as a real screenshot. */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <img
          src={staticFile("shots/broll-05-controls-thin.png")}
          style={{
            width: 1920,
            height: 1080,
            objectFit: "cover",
            display: "block",
            opacity: 0.62,
          }}
        />
        <AbsoluteFill style={{ background: "rgba(5,13,20,0.42)" }} />
      </AbsoluteFill>

      <AbsoluteFill style={{ padding: "96px 120px 0 120px" }}>
        {/* The verdict, in the product's own voice. */}
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "left center",
            opacity: badge,
            display: "inline-block",
          }}
        >
          <div
            style={{
              display: "inline-block",
              padding: "12px 22px",
              background: colors.amber,
              color: "#14100A",
              fontFamily: fonts.mono,
              fontWeight: 600,
              fontSize: 30,
              letterSpacing: 0.4,
            }}
          >
            NOTHING FILLS
          </div>
        </div>

        <div style={{ marginTop: 40, maxWidth: 1400 }}>
          <Rise at={26} size={82} weight={700}>
            94.5% of the position has no book under it.
          </Rise>
        </div>

        <div
          style={{
            marginTop: 44,
            display: "flex",
            gap: 70,
            opacity: bigP,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: fonts.display,
                fontWeight: 700,
                fontSize: 66,
                color: colors.phosphor,
                lineHeight: 1,
              }}
            >
              5.5%
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 19, color: colors.boneDim, marginTop: 8 }}>
              of the position can exit inside the band
            </div>
          </div>
          <div>
            <div
              style={{
                fontFamily: fonts.display,
                fontWeight: 700,
                fontSize: 66,
                color: colors.alarm,
                lineHeight: 1,
              }}
            >
              $46.8K
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 19, color: colors.boneDim, marginTop: 8 }}>
              of notional left exposed
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <Src>
        The live product · METADAO · Phoenix perp · live snapshot · the book is shown exactly as fetched
      </Src>
    </AbsoluteFill>
  );
};
