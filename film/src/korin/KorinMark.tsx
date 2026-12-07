import React from "react";
import { colors } from "./theme";
import geo from "./logo.json";

// KORIN's mark: a seal built from twelve hash blocks, one of which is turned.
// Everything in the ring agrees except one - and that one is the product.
export const KorinMark: React.FC<{
  size?: number;
  color?: string;
  accent?: string;
  style?: React.CSSProperties;
}> = ({ size = 120, color = colors.text, accent = colors.amber, style }) => (
  <svg
    viewBox="0 0 120 120"
    width={size}
    height={size}
    style={style}
    role="img"
    aria-label="KORIN"
  >
    {geo.blocks.map((b, i) => (
      <rect key={i} x={b.x} y={b.y} width={b.size} height={b.size} fill={color} />
    ))}
    <rect
      x={geo.diamond.x}
      y={geo.diamond.y}
      width={geo.diamond.size}
      height={geo.diamond.size}
      fill={accent}
      transform={`rotate(45 ${geo.diamond.cx} ${geo.diamond.cy})`}
    />
  </svg>
);

export const KorinWordmark: React.FC<{
  size?: number;
  color?: string;
  tracking?: number;
  style?: React.CSSProperties;
}> = ({ size = 120, color = colors.text, tracking = 0.015, style }) => (
  <div
    style={{
      fontFamily: '"Instrument Serif", Georgia, serif',
      fontStyle: "italic",
      fontSize: size,
      lineHeight: 1,
      letterSpacing: `${tracking}em`,
      color,
      ...style,
    }}
  >
    KORIN
  </div>
);
