// Close.tsx - the last three scenes.
//
//   proposal  the corrective order SLEW would send — and the stamp that
//             says it has not been sent. SLEW does not hold a key.
//   payoff    what the tool actually tells you.
//   endcard   where it lives.

import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { colors, fonts } from "../theme";
import { Src, Tag, fmtQty, fmtPrice } from "../components/Common";
import facts from "../../public/data/film-facts.json";
import audit from "../../public/data/audit.json";

const META = facts.markets.METADAO;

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
// 10. proposal
// ---------------------------------------------------------------------------

export const ProposalScene: React.FC = () => {
  const frame = useCurrentFrame();

  const cardP = interpolate(frame - 6, [0, 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const stampP = interpolate(frame - 34, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.whip,
  });

  const payload = JSON.stringify(
    {
      symbol: "METADAO",
      side: "sell",
      size: Number((META.exposed / 2).toFixed(4)),
      type: "reduce_only",
      reason: "close exposure that the stop-loss cannot fill inside its slippage band",
    },
    null,
    2,
  );

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "84px 120px 0 120px" }}>
        <Rise at={2} size={54} weight={600}>
          SLEW shows the order you would need.
        </Rise>

        <div
          style={{
            marginTop: 44,
            display: "flex",
            gap: 56,
            alignItems: "flex-start",
            opacity: cardP,
            transform: `translateY(${(1 - cardP) * 30}px)`,
          }}
        >
          {/* The order */}
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", gap: 56 }}>
              <div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim }}>SYMBOL</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 34, color: colors.bone, marginTop: 6 }}>METADAO</div>
              </div>
              <div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim }}>SIDE</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 34, color: colors.alarm, marginTop: 6 }}>SELL</div>
              </div>
              <div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim }}>SIZE</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 34, color: colors.bone, marginTop: 6 }}>
                  {fmtQty(META.exposed / 2)}
                </div>
              </div>
              <div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim }}>TYPE</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 34, color: colors.bone, marginTop: 6 }}>reduce_only</div>
              </div>
            </div>

            <pre
              style={{
                marginTop: 38,
                fontFamily: fonts.mono,
                fontSize: 21,
                lineHeight: 1.6,
                color: colors.boneDim,
                background: colors.shoal,
                border: `1px solid ${colors.rule}`,
                padding: "22px 26px",
                margin: 0,
              }}
            >
              {payload}
            </pre>
          </div>

          {/* The stamp */}
          <div
            style={{
              width: 470,
              border: `3px solid ${colors.amber}`,
              padding: "30px 32px",
              transform: `rotate(-2.4deg) scale(${0.94 + stampP * 0.06})`,
              opacity: stampP,
            }}
          >
            <div
              style={{
                fontFamily: fonts.mono,
                fontWeight: 700,
                fontSize: 31,
                color: colors.amber,
                lineHeight: 1.28,
                letterSpacing: 0.4,
              }}
            >
              PROPOSAL —
              <br />
              NOT SIGNED,
              <br />
              NOT SENT
            </div>
            <div
              style={{
                marginTop: 22,
                paddingTop: 18,
                borderTop: `1px solid ${colors.ruleHi}`,
                fontFamily: fonts.mono,
                fontSize: 19,
                lineHeight: 1.5,
                color: colors.boneDim,
              }}
            >
              SLEW holds no key and has no trader session. Signing needs both.
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <Src>
        The exact order payload the product prints · nothing is fabricated, nothing is signed
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 11. payoff
// ---------------------------------------------------------------------------

export const PayoffScene: React.FC = () => {
  const frame = useCurrentFrame();

  // The ghost of the exit-depth profile behind the closing lines.
  const ghost = interpolate(frame, [0, 40], [0.06, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const lines = [
    { at: 10, text: "A triggered stop can still leave a trader exposed.", color: colors.bone },
    { at: 46, text: "SLEW doesn't tell you where your stop is.", color: colors.bone },
    { at: 82, text: "It tells you whether the market can actually fill it.", color: colors.phosphor },
  ];

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      {/* The ghost */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: ghost }}>
        <img
          src={staticFile("shots/broll-02-deep-instrument.png")}
          style={{ width: 1920, height: 1080, objectFit: "cover", display: "block", filter: "grayscale(1)" }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "rgba(5,13,20,0.86)" }} />

      <AbsoluteFill style={{ padding: "140px 150px 0 150px" }}>
        {lines.map((l) => (
          <div key={l.at} style={{ marginBottom: 34 }}>
            <Rise at={l.at} size={68} weight={600} color={l.color} style={{ maxWidth: 1560 }}>
              {l.text}
            </Rise>
          </div>
        ))}
      </AbsoluteFill>

      <Src>Phoenix perp · live public API · no credentials · nothing signed, ever</Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 12. endcard
// ---------------------------------------------------------------------------

export const EndCardScene: React.FC = () => {
  const frame = useCurrentFrame();

  const p = interpolate(frame, [4, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  const s = audit.summary;

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "120px 130px 0 130px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div
            style={{
              fontFamily: fonts.display,
              fontWeight: 700,
              fontSize: 92,
              color: colors.bone,
              letterSpacing: -0.035,
              opacity: p,
              transform: `translateY(${(1 - p) * 20}px)`,
            }}
          >
            SLEW
          </div>
          <div
            style={{
              fontFamily: fonts.mono,
              fontSize: 21,
              color: colors.boneDim,
              opacity: p,
            }}
          >
            github.com/HillaryIkhais/Slew
          </div>
        </div>

        <div
          style={{
            marginTop: 26,
            height: 1,
            background: colors.ruleHi,
            opacity: p,
          }}
        />

        <div style={{ display: "flex", gap: 90, marginTop: 54, opacity: p }}>
          <div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 74, color: colors.amber, lineHeight: 1 }}>
              {s.pctWouldNotFullyFill}%
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim, marginTop: 10, maxWidth: 280 }}>
              of measurable perp markets would not fully fill a standard position
            </div>
          </div>
          <div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 74, color: colors.alarm, lineHeight: 1 }}>
              ${(s.totalUnfilledNotionalUsd / 1000).toFixed(0)}K
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim, marginTop: 10, maxWidth: 280 }}>
              of notional left exposed by stops that trigger and cannot fill
            </div>
          </div>
          <div>
            <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 74, color: colors.phosphor, lineHeight: 1 }}>
              {s.marketsWithBook}
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: colors.boneDim, marginTop: 10, maxWidth: 280 }}>
              live perp books measured, one by one, from the public API
            </div>
          </div>
        </div>

        <div style={{ marginTop: 58, display: "flex", gap: 40 }}>
          <Tag tone="plain">Phoenix public REST API</Tag>
          <Tag tone="plain">no credentials</Tag>
          <Tag tone="plain">no signed orders</Tag>
          <Tag tone="plain">every number reproducible from the venue</Tag>
        </div>
      </AbsoluteFill>

      <Src>
        {s.marketsAuditable} listed perp markets · $50,000 long exit · 1% slippage band · recorded run
      </Src>
    </AbsoluteFill>
  );
};
