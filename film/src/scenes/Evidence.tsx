// Evidence.tsx - the proof.
//
//   contrast  the same tool, the same position size, the same band: a deep
//             market and a thin one. Only the depth changed.
//   audit     the real product's market-wide audit, read from the recorded
//             run the product itself loads. Every number comes from that run.
//   ledger    the measured rows themselves, one line per market.

import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { colors, fonts } from "../theme";
import { Src, Tag, fmtQty, fmtUsd } from "../components/Common";
import facts from "../../public/data/film-facts.json";
import audit from "../../public/data/audit.json";

const BTC = facts.markets.BTC;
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
// 7. contrast
// ---------------------------------------------------------------------------

export const ContrastScene: React.FC = () => {
  const frame = useCurrentFrame();

  const columns = [
    {
      symbol: "BTC",
      name: "deep",
      coverage: BTC.coverage,
      depth: BTC.depthUsdInBand,
      tone: colors.phosphor,
      at: 14,
    },
    {
      symbol: "METADAO",
      name: "thin",
      coverage: META.coverage,
      depth: META.depthUsdInBand,
      tone: colors.alarm,
      at: 34,
    },
  ];

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "96px 120px 0 120px" }}>
        <Rise at={2} size={56} weight={600}>
          Same position. Same band. Same tool.
        </Rise>

        <div style={{ display: "flex", gap: 60, marginTop: 66 }}>
          {columns.map((c) => {
            const p = interpolate(frame - c.at, [0, 18], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: easings.slowInLand,
            });
            return (
              <div
                key={c.symbol}
                style={{
                  flex: 1,
                  border: `1px solid ${colors.ruleHi}`,
                  padding: "36px 40px 34px 40px",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 26}px)`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                  }}
                >
                  <div
                    style={{
                      fontFamily: fonts.display,
                      fontWeight: 700,
                      fontSize: 46,
                      color: colors.bone,
                      letterSpacing: -0.02,
                    }}
                  >
                    {c.symbol}
                  </div>
                  <Tag tone={c.tone === colors.phosphor ? "good" : "bad"}>{c.name}</Tag>
                </div>

                <div
                  style={{
                    marginTop: 30,
                    height: 22,
                    background: "rgba(230,225,212,0.08)",
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${c.coverage * 100}%`,
                      background: c.tone,
                      opacity: 0.8,
                    }}
                  />
                </div>

                <div
                  style={{
                    marginTop: 22,
                    display: "flex",
                    alignItems: "baseline",
                    gap: 16,
                  }}
                >
                  <div
                    style={{
                      fontFamily: fonts.display,
                      fontWeight: 700,
                      fontSize: 78,
                      color: c.tone,
                      lineHeight: 1,
                      letterSpacing: -0.03,
                    }}
                  >
                    {(c.coverage * 100).toFixed(c.coverage > 0.99 ? 0 : 1)}%
                  </div>
                  <div style={{ fontFamily: fonts.mono, fontSize: 20, color: colors.boneDim }}>
                    fillable at the stop
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 24,
                    paddingTop: 20,
                    borderTop: `1px solid ${colors.rule}`,
                    fontFamily: fonts.mono,
                    fontSize: 21,
                    color: colors.bone,
                  }}
                >
                  bid depth inside 1%: {fmtUsd(c.depth)}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 60 }}>
          <Rise at={62} size={54} weight={600} color={colors.amber}>
            The market did not change. Your stop did not change. Only the depth did.
          </Rise>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · live books captured together · $50,000 long exit · 1% slippage band · slots {String(BTC.slot)} and {String(META.slot)}
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 8. audit
// ---------------------------------------------------------------------------

export const AuditScene: React.FC = () => {
  const frame = useCurrentFrame();

  const s = audit.summary;
  const numP = interpolate(frame - 16, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const numP2 = interpolate(frame - 40, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <img
          src={staticFile("shots/broll-03-audit.png")}
          style={{ width: 1920, height: 1080, objectFit: "cover", display: "block", opacity: 0.5 }}
        />
        <AbsoluteFill style={{ background: "rgba(5,13,20,0.5)" }} />
      </AbsoluteFill>

      <AbsoluteFill style={{ padding: "92px 120px 0 120px" }}>
        <Rise at={2} size={54} weight={600}>
          Is this systemic, or did we pick a bad market?
        </Rise>

        <div style={{ display: "flex", gap: 96, marginTop: 62 }}>
          <div style={{ opacity: numP, transform: `translateY(${(1 - numP) * 24}px)` }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontWeight: 700,
                fontSize: 168,
                lineHeight: 0.88,
                color: colors.amber,
                letterSpacing: -0.045,
              }}
            >
              {s.pctWouldNotFullyFill}%
            </div>
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                color: colors.bone,
                marginTop: 18,
                maxWidth: 480,
                lineHeight: 1.4,
              }}
            >
              of measurable Phoenix perp markets would not fully fill a standard
              position inside a 1% band
            </div>
          </div>

          <div style={{ opacity: numP2, transform: `translateY(${(1 - numP2) * 24}px)` }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontWeight: 700,
                fontSize: 168,
                lineHeight: 0.88,
                color: colors.alarm,
                letterSpacing: -0.045,
              }}
            >
              ${(s.totalUnfilledNotionalUsd / 1000).toFixed(0)}K
            </div>
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                color: colors.bone,
                marginTop: 18,
                maxWidth: 480,
                lineHeight: 1.4,
              }}
            >
              of notional left exposed across the audit ({s.counts.none} markets
              could not fill at all)
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 44, marginTop: 54 }}>
          <Tag tone="good">
            {s.counts.full} fill fully
          </Tag>
          <Tag tone="warn">
            {s.counts.partial} fill partially
          </Tag>
          <Tag tone="bad">
            {s.counts.none} fill not at all
          </Tag>
        </div>
      </AbsoluteFill>

      <Src>
        The live product's audit · {s.marketsWithBook} of {s.marketsAuditable} listed perp markets with a book · $50,000 long exit · 1% band · recorded {audit.meta.finishedAt.slice(0, 10)}
      </Src>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 9. ledger
// ---------------------------------------------------------------------------

export const LedgerScene: React.FC = () => {
  const frame = useCurrentFrame();

  // The measured rows, worst first: the markets where the stop cannot fill.
  // A row with an error has no numbers, so it is dropped before sorting.
  type AuditRow = {
    symbol: string;
    verdict: string;
    fillRatio: number;
    unfilledNotionalUsd: number;
    depthUsd1pct: number;
  };
  const allRows = audit.rows as unknown as AuditRow[];
  const rows = allRows
    .filter((r) => typeof r.fillRatio === "number" && r.fillRatio < 1)
    .sort((a, b) => b.unfilledNotionalUsd - a.unfilledNotionalUsd)
    .slice(0, 9);

  const scroll = interpolate(frame, [12, 150], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.even,
  });
  const rowP = interpolate(frame - 4, [0, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const ROW_H = 58;

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      <AbsoluteFill style={{ padding: "80px 120px 0 120px" }}>
        <Rise at={2} size={54} weight={600}>
          Every market, measured the same way.
        </Rise>

        <div style={{ marginTop: 40, opacity: rowP }}>
          {/* Header */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "260px 220px 1fr 320px 300px",
              gap: 24,
              paddingBottom: 14,
              borderBottom: `1px solid ${colors.ruleHi}`,
              fontFamily: fonts.mono,
              fontSize: 18,
              color: colors.boneFaint,
              letterSpacing: 0.8,
            }}
          >
            <div>MARKET</div>
            <div>STOP VERDICT</div>
            <div>FILL AT STOP</div>
            <div>LEFT EXPOSED</div>
            <div>BID DEPTH ≤ 1%</div>
          </div>

          {/* Rows, scrolled */}
          <div style={{ height: ROW_H * rows.length, position: "relative", overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: -scroll * ROW_H * (rows.length - 6),
              }}
            >
              {rows.map((r) => {
                const tone =
                  r.verdict === "NONE" ? colors.alarm : r.verdict === "PARTIAL" ? colors.amber : colors.phosphor;
                return (
                  <div
                    key={r.symbol}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "260px 220px 1fr 320px 300px",
                      gap: 24,
                      height: ROW_H,
                      alignItems: "center",
                      borderBottom: `1px solid ${colors.rule}`,
                      fontFamily: fonts.mono,
                      fontSize: 23,
                      color: colors.bone,
                    }}
                  >
                    <div style={{ fontWeight: 500 }}>{r.symbol}</div>
                    <div style={{ color: tone, fontWeight: 600 }}>{r.verdict}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                      <div
                        style={{
                          flex: 1,
                          maxWidth: 380,
                          height: 10,
                          background: "rgba(230,225,212,0.09)",
                          position: "relative",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: `${Math.max(1.5, r.fillRatio * 100)}%`,
                            background: tone,
                          }}
                        />
                      </div>
                      <span>{(r.fillRatio * 100).toFixed(1)}%</span>
                    </div>
                    <div style={{ color: tone }}>{fmtUsd(r.unfilledNotionalUsd)}</div>
                    <div style={{ color: colors.boneDim }}>{fmtUsd(r.depthUsd1pct)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <Src>
        Phoenix perp · {audit.summary.marketsAuditable} markets measured · live L2 book per market · {audit.summary.marketsWithBook} with a book · recorded {audit.meta.finishedAt.slice(0, 10)}
      </Src>
    </AbsoluteFill>
  );
};
