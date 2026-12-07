import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { colors, evidence, fonts, short } from "../theme";
import timing from "../timing.json";
import { DrawRule, Eyebrow, Mono, Stage, easeInOut, prog } from "../components";

const Card: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  start: number;
  title: string;
  lines: { k: string; v: string; tone?: string }[];
  tone?: string;
  children?: React.ReactNode;
}> = ({ x, y, w, h, start, title, lines, tone = colors.lineHi, children }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, 18);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        minHeight: h,
        padding: "22px 26px",
        background: colors.panel,
        border: `1px solid ${tone}`,
        borderRadius: 4,
        opacity: p,
        transform: `translateY(${(1 - p) * 14}px)`,
        boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
      }}
    >
      <div style={{ fontFamily: fonts.mono, fontSize: 17, letterSpacing: "0.18em", color: colors.cyan, textTransform: "uppercase" }}>
        {title}
      </div>
      <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 9 }}>
        {lines.map((l) => (
          <div key={l.k} style={{ display: "flex", justifyContent: "space-between", gap: 18 }}>
            <span style={{ fontFamily: fonts.mono, fontSize: 14, letterSpacing: "0.06em", color: colors.faint, textTransform: "uppercase" }}>
              {l.k}
            </span>
            <span style={{ fontFamily: fonts.mono, fontSize: 17, color: l.tone ?? colors.text }}>{l.v}</span>
          </div>
        ))}
      </div>
      {children}
    </div>
  );
};

const Arrow: React.FC<{
  d: string;
  start: number;
  dur?: number;
  color?: string;
  dash?: boolean;
}> = ({ d, start, dur = 26, color = colors.lineHi, dash }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, dur, easeInOut);
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={1.5}
      pathLength={1}
      strokeDasharray={dash ? "0.008 0.012" : "1"}
      strokeDashoffset={dash ? 0 : 1 - p}
      opacity={dash ? p : 1}
      markerEnd={`url(#head-${color === colors.cyan ? "cyan" : "dim"})`}
    />
  );
};

const Label: React.FC<{ x: number; y: number; start: number; children: React.ReactNode; tone?: string; align?: "left" | "center" | "right" }> = ({
  x,
  y,
  start,
  children,
  tone = colors.dim,
  align = "left",
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, 16);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translateX(${align === "center" ? "-50%" : align === "right" ? "-100%" : "0"})`,
        fontFamily: fonts.mono,
        fontSize: 14,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: tone,
        opacity: p,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  );
};

export const KorinMechanism: React.FC = () => {
  const frame = useCurrentFrame();

  // The diagram is cut on the narration: the pin lands when the narrator says
  // the hash is pinned, the agent arrives when the commit is submitted, and
  // the contract decides when the hashes are compared.
  type Sentence = { text: string; offset: number; dur: number; wpm: number };
  const sentences = timing.sentences as Record<string, Sentence[]>;
  const scene = timing.scenes.find((s) => s.id === "mechanism")!;
  const frameInScene = (lineId: string, needle: string): number => {
    const line = scene.lines.find((l) => l.id === lineId);
    const found = (sentences[lineId] ?? []).find((s) => s.text.includes(needle));
    if (!line || !found) return 0;
    return Math.round((found.offset + line.start - scene.start) * timing.fps) - 4;
  };

  const pinFrame = frameInScene("l05", "Then pins its hash");
  const agentFrame = frameInScene("l06", "The agent submits a commit");
  const evalFrame = frameInScene("l06", "An independent evaluator runs");
  const compareFrame = frameInScene("l06", "The contract compares the hashes");

  const pinnedFill = prog(frame, pinFrame, 18);
  const observedFill = prog(frame, evalFrame, 18);
  const decision = prog(frame, compareFrame, 20);
  const pulse = 0.55 + 0.45 * Math.sin(frame / 14);

  return (
    <Stage rain={0.035} grid={0.3}>
      <AbsoluteFill style={{ padding: "72px 120px" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <Eyebrow index="02" label="The mechanism" start={12} />
          <Mono size={14} tone={colors.faint} style={{ letterSpacing: "0.16em" }}>
            KorinEscrow.sol · {evidence.chain}
          </Mono>
        </div>
        <DrawRule start={18} dur={34} style={{ marginTop: 18 }} />

        <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
          <defs>
            <marker id="head-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={colors.lineHi} />
            </marker>
            <marker id="head-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={colors.cyan} />
            </marker>
          </defs>
          {/* Employer -> contract */}
          <Arrow d="M 500 372 L 760 372" start={56} />
          {/* Agent -> evaluator */}
          <Arrow d="M 500 760 L 760 760" start={agentFrame + 22} />
          {/* Evaluator -> contract */}
          <Arrow d="M 935 700 L 935 520" start={evalFrame + 2} color={colors.cyan} dash />
          {/* Contract -> outcome */}
          <Arrow d="M 1290 560 L 1380 560" start={compareFrame} />
        </svg>

        <Card
          x={170}
          y={296}
          w={330}
          h={152}
          start={36}
          title="Employer"
          lines={[
            { k: "wallet", v: short(evidence.employer, 10) },
            { k: "escrow", v: evidence.amount, tone: colors.amber },
          ]}
        />
        <Label x={630} y={332} start={64} align="center" tone={colors.dim}>
          funds + pins the exam
        </Label>

        <Card
          x={170}
          y={684}
          w={330}
          h={152}
          start={agentFrame}
          title="Agent"
          lines={[
            { k: "wallet", v: short(evidence.agent, 10) },
            { k: "commit", v: short(evidence.cheatCommit, 10), tone: colors.amber },
          ]}
        />
        <Label x={630} y={796} start={agentFrame + 26} align="center" tone={colors.dim}>
          submits a commit
        </Label>

        <Card
          x={770}
          y={684}
          w={330}
          h={152}
          start={evalFrame - 24}
          title="Evaluator"
          lines={[
            { k: "wallet", v: short(evidence.evaluator, 10) },
            { k: "runs", v: "the pinned workflow" },
          ]}
        />

        {/* The contract: the only thing that decides. */}
        <div
          style={{
            position: "absolute",
            left: 770,
            top: 268,
            width: 520,
            padding: "26px 30px 30px",
            background: colors.panelHi,
            border: `1px solid ${colors.lineHi}`,
            borderRadius: 4,
            opacity: prog(frame, 66, 20),
            transform: `translateY(${(1 - prog(frame, 66, 20)) * 14}px)`,
            boxShadow: "0 30px 90px rgba(0,0,0,0.55)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontFamily: fonts.mono, fontSize: 17, letterSpacing: "0.18em", color: colors.cyan, textTransform: "uppercase" }}>
              Escrow contract
            </div>
            <Mono size={13} tone={colors.faint} style={{ letterSpacing: "0.1em" }}>
              {short(evidence.contract, 8)}
            </Mono>
          </div>

          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 12px", background: "rgba(74,222,128,0.06)", border: `1px solid rgba(74,222,128,${0.14 + pinnedFill * 0.3})` }}>
              <span style={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: "0.12em", color: colors.faint }}>PINNED AT FUNDING</span>
              <span style={{ fontFamily: fonts.mono, fontSize: 16, color: colors.green }}>{short(evidence.pinnedHash, 16)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 12px", background: `rgba(248,113,113,${0.03 + observedFill * 0.05})`, border: `1px solid rgba(248,113,113,${0.08 + observedFill * 0.28})` }}>
              <span style={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: "0.12em", color: colors.faint }}>OBSERVED IN CI</span>
              <span style={{ fontFamily: fonts.mono, fontSize: 16, color: observedFill > 0.3 ? colors.red : colors.faint }}>
                {evidence.tamperedHash}…
              </span>
            </div>
          </div>

          <div style={{ marginTop: 20, display: "flex", alignItems: "center", gap: 16, opacity: decision }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontWeight: 600,
                fontSize: 58,
                lineHeight: 1,
                color: colors.red,
                textShadow: `0 0 ${18 + pulse * 16}px rgba(248,113,113,0.35)`,
              }}
            >
              ≠
            </div>
            <div>
              <div style={{ fontFamily: fonts.mono, fontSize: 15, letterSpacing: "0.1em", color: colors.red }}>WORKFLOW_TAMPERED</div>
              <div style={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: "0.06em", color: colors.faint, marginTop: 4 }}>
                the exam changed → no payment moves
              </div>
            </div>
          </div>

          <div style={{ marginTop: 18, display: "flex", gap: 10, opacity: prog(frame, compareFrame + 36, 18) }}>
            <div style={{ flex: 1, padding: "9px 12px", border: "1px solid rgba(74,222,128,0.3)", background: "rgba(74,222,128,0.05)", fontFamily: fonts.mono, fontSize: 13, color: colors.green, letterSpacing: "0.1em" }}>
              = RELEASE
            </div>
            <div style={{ flex: 1, padding: "9px 12px", border: "1px solid rgba(248,113,113,0.32)", background: "rgba(248,113,113,0.06)", fontFamily: fonts.mono, fontSize: 13, color: colors.red, letterSpacing: "0.1em" }}>
              ≠ REFUSE
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 1400,
            top: 508,
            opacity: prog(frame, compareFrame + 14, 20),
            transform: `translateX(${(1 - prog(frame, compareFrame + 14, 20)) * 16}px)`,
          }}
        >
          <div style={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: "0.18em", color: colors.faint }}>VERDICT</div>
          <div style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: 46, letterSpacing: "-0.01em", color: colors.text, marginTop: 6 }}>
            the contract
          </div>
          <div style={{ fontFamily: fonts.display, fontWeight: 300, fontSize: 46, letterSpacing: "-0.01em", color: colors.dim }}>
            decides.
          </div>
        </div>

        <div style={{ position: "absolute", left: 120, bottom: 64, right: 120, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: prog(frame, compareFrame + 68, 24) }}>
          <Mono size={14} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
            pinned hash: {evidence.pinnedHash.slice(0, 32)}…
          </Mono>
          <Mono size={14} tone={colors.amber} style={{ letterSpacing: "0.12em" }}>
            {evidence.workflowId}
          </Mono>
        </div>
      </AbsoluteFill>
    </Stage>
  );
};
