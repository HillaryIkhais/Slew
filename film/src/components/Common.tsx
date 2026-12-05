// Common.tsx - the film's shared furniture.
//
// Everything here is drawn from the product's own vocabulary: a source line
// at the bottom-left (where the number came from), a mono tag, a stat block.
// No eyebrow labels, no rounded cards, no shadows.

import React from "react";
import { colors, fonts } from "../theme";

/** Where the number on screen came from. Always visible. */
export const Src: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <div
    style={{
      position: "absolute",
      left: 80,
      bottom: 52,
      fontFamily: fonts.mono,
      fontSize: 17,
      fontWeight: 400,
      color: colors.boneFaint,
      letterSpacing: 0.2,
      ...style,
    }}
  >
    {children}
  </div>
);

/** A small mono tag. Used for values, never as a heading eyebrow. */
export const Tag: React.FC<{
  children: React.ReactNode;
  tone?: "good" | "warn" | "bad" | "plain";
  style?: React.CSSProperties;
}> = ({ children, tone = "plain", style }) => {
  const color =
    tone === "good"
      ? colors.phosphor
      : tone === "warn"
        ? colors.amber
        : tone === "bad"
          ? colors.alarm
          : colors.boneDim;
  return (
    <span
      style={{
        fontFamily: fonts.mono,
        fontSize: 19,
        fontWeight: 500,
        color,
        letterSpacing: 0.2,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/** A hairline rule, full width. */
export const Rule: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <div style={{ height: 1, background: colors.rule, width: "100%", ...style }} />
);

/** A number with its label underneath. The film's only "card". */
export const Stat: React.FC<{
  value: string;
  label: string;
  tone?: "good" | "warn" | "bad" | "plain";
  size?: number;
  style?: React.CSSProperties;
}> = ({ value, label, tone = "plain", size = 84, style }) => {
  const color =
    tone === "good"
      ? colors.phosphor
      : tone === "warn"
        ? colors.amber
        : tone === "bad"
          ? colors.alarm
          : colors.bone;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, ...style }}>
      <div
        style={{
          fontFamily: fonts.display,
          fontWeight: 700,
          fontSize: size,
          lineHeight: 0.95,
          color,
          letterSpacing: -0.02,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontFamily: fonts.mono,
          fontSize: 17,
          lineHeight: 1.35,
          color: colors.boneDim,
          maxWidth: 320,
        }}
      >
        {label}
      </div>
    </div>
  );
};

/** Format a quantity the way the product does: compact, no decimals below 100. */
export const fmtQty = (n: number): string => {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) {
    return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  if (Math.abs(n) >= 10) return n.toFixed(0);
  return n.toFixed(2);
};

export const fmtUsd = (n: number): string =>
  "$" + Math.round(n).toLocaleString("en-US");

export const fmtPrice = (n: number): string => {
  if (!Number.isFinite(n)) return "—";
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toFixed(4);
  return n.toFixed(6);
};
