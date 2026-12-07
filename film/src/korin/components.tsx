import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "./theme";

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Slow, confident deceleration. The film never snaps at a type line. */
export const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const prog = (frame: number, start: number, dur: number, ease = easeOut): number =>
  ease(clamp01((frame - start) / Math.max(1, dur)));

/** A word-by-word reveal in a mask. Each word rises through its own baseline. */
export const Words: React.FC<{
  text: string;
  start?: number;
  stagger?: number;
  dur?: number;
  style?: React.CSSProperties;
  wordStyle?: (w: string, i: number) => React.CSSProperties;
  className?: string;
}> = ({ text, start = 0, stagger = 4, dur = 16, style, wordStyle }) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        columnGap: "0.26em",
        rowGap: "0.08em",
        ...style,
      }}
    >
      {words.map((w, i) => {
        const p = prog(frame, start + i * stagger, dur);
        return (
          <span key={`${w}-${i}`} style={{ overflow: "hidden", display: "inline-flex", paddingBottom: "0.06em" }}>
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - p) * 112}%)`,
                opacity: p < 0.02 ? 0 : 1,
                ...(wordStyle ? wordStyle(w, i) : undefined),
              }}
            >
              {w}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** A block that fades and lifts into place. */
export const FadeUp: React.FC<{
  start: number;
  dur?: number;
  distance?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ start, dur = 18, distance = 18, children, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, dur);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * distance}px)`, ...style }}>{children}</div>
  );
};

export const Mono: React.FC<{
  children: React.ReactNode;
  size?: number;
  tone?: string;
  style?: React.CSSProperties;
}> = ({ children, size = 18, tone = colors.dim, style }) => (
  <div
    style={{
      fontFamily: fonts.mono,
      fontSize: size,
      lineHeight: 1.5,
      color: tone,
      letterSpacing: "0.02em",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Eyebrow: React.FC<{
  index: string;
  label: string;
  tone?: string;
  start?: number;
  style?: React.CSSProperties;
}> = ({ index, label, tone = colors.cyan, start = 0, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, 16);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: p, ...style }}>
      <span
        style={{
          fontFamily: fonts.mono,
          fontSize: 17,
          letterSpacing: "0.16em",
          color: tone,
          textTransform: "uppercase",
        }}
      >
        {index}
      </span>
      <span
        style={{
          height: 1,
          width: 54 * p,
          background: tone,
          opacity: 0.55,
        }}
      />
      <span
        style={{
          fontFamily: fonts.mono,
          fontSize: 17,
          letterSpacing: "0.16em",
          color: colors.faint,
          textTransform: "uppercase",
        }}
      >
        {label}
      </span>
    </div>
  );
};

/** Deterministic hex rain. Low contrast: texture, never content. */
export const HashRain: React.FC<{ opacity?: number; speed?: number }> = ({ opacity = 0.07, speed = 0.22 }) => {
  const frame = useCurrentFrame();
  const columns = useMemo(() => {
    let seed = 0x9e3779b9;
    const rnd = (): number => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return ((seed >>> 0) % 1000) / 1000;
    };
    return Array.from({ length: 16 }, (_, i) => {
      const chars = Array.from({ length: 26 }, () =>
        "0123456789abcdef"[Math.floor(rnd() * 16)]
      ).join("\n");
      return {
        left: (i / 16) * 100 + rnd() * 2,
        top: -30 + rnd() * 70,
        size: 10 + rnd() * 4,
        chars,
        factor: 0.5 + rnd(),
      };
    });
  }, []);
  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity }}>
      {columns.map((c, i) => (
        <pre
          key={i}
          style={{
            position: "absolute",
            left: `${c.left}%`,
            top: `${c.top}%`,
            margin: 0,
            fontFamily: fonts.mono,
            fontSize: c.size,
            lineHeight: 1.7,
            color: colors.cyan,
            transform: `translateY(${((frame * speed * c.factor) % 420) - 210}px)`,
            whiteSpace: "pre",
          }}
        >
          {c.chars}
        </pre>
      ))}
    </AbsoluteFill>
  );
};

/** The stage: near-black, a blueprint grid, a soft vignette. */
export const Stage: React.FC<{
  children?: React.ReactNode;
  rain?: number;
  grid?: number;
  tint?: string;
}> = ({ children, rain = 0.05, grid = 0.5, tint }) => (
  <AbsoluteFill style={{ background: tint ?? colors.bg }}>
    <AbsoluteFill
      style={{
        opacity: grid,
        backgroundImage: `linear-gradient(${colors.line} 1px, transparent 1px), linear-gradient(90deg, ${colors.line} 1px, transparent 1px)`,
        backgroundSize: "160px 160px",
        maskImage: "radial-gradient(circle at 50% 46%, black 12%, transparent 78%)",
        WebkitMaskImage: "radial-gradient(circle at 50% 46%, black 12%, transparent 78%)",
      }}
    />
    {rain > 0 ? <HashRain opacity={rain} /> : null}
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 44%, rgba(34,211,238,0.045) 0%, transparent 46%), radial-gradient(circle at 50% 50%, transparent 52%, rgba(0,0,0,0.72) 100%)",
      }}
    />
    {children}
  </AbsoluteFill>
);

/** A thin rule that draws itself. */
export const DrawRule: React.FC<{
  start: number;
  dur?: number;
  width?: number | string;
  color?: string;
  style?: React.CSSProperties;
}> = ({ start, dur = 26, width = "100%", color = colors.lineHi, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, dur, easeInOut);
  return (
    <div
      style={{
        height: 1,
        width,
        background: color,
        transformOrigin: "left center",
        transform: `scaleX(${p})`,
        ...style,
      }}
    />
  );
};

/** Scale-and-settle, used for verdict stamps. */
export const Stamp: React.FC<{
  start: number;
  children: React.ReactNode;
  color: string;
  style?: React.CSSProperties;
}> = ({ start, children, color, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, 12, (t) => 1 - Math.pow(1 - t, 4));
  const pulse = 0.5 + 0.5 * Math.sin((frame - start) / 10);
  return (
    <div
      style={{
        display: "inline-block",
        padding: "10px 26px 12px",
        border: `2px solid ${color}`,
        color,
        background: "rgba(0,0,0,0.28)",
        transform: `scale(${interpolate(p, [0, 1], [1.24, 1])}) rotate(${interpolate(p, [0, 1], [-2.2, -1.1])}deg)`,
        opacity: p,
        boxShadow: `0 0 ${28 + pulse * 18}px ${color}22, inset 0 0 26px ${color}14`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
