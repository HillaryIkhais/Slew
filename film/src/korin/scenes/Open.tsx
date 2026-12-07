import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { colors, fonts } from "../theme";
import { DrawRule, FadeUp, Mono, Stage, Words, easeInOut, prog } from "../components";
import { KorinMark, KorinWordmark } from "../KorinMark";
import timing from "../timing.json";

// The film is cut on the narration. These helpers turn the rendered voice
// (which knows where every sentence starts) into frames, so a line of type
// lands on the word the narrator is actually saying.
type Sentence = { text: string; offset: number; dur: number; wpm: number };
const sentences = timing.sentences as Record<string, Sentence[]>;
const openScene = timing.scenes.find((s) => s.id === "open")!;
const lineStart = Object.fromEntries(openScene.lines.map((l) => [l.id, l.start])) as Record<string, number>;

const frameAt = (id: string, needle: string, lead = 4): number => {
  const found = (sentences[id] ?? []).find((s) => s.text.includes(needle));
  return Math.round(((lineStart[id] ?? 0) + (found?.offset ?? 0)) * timing.fps) - lead;
};

const Blackout: React.FC<{ inFrames?: [number, number]; outFrames?: [number, number]; length: number }> = ({
  inFrames = [0, 16],
  outFrames,
  length,
}) => {
  const frame = useCurrentFrame();
  const a = interpolate(frame, inFrames, [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b = outFrames
    ? interpolate(frame, outFrames, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;
  const o = 1 - (1 - a) * (1 - b);
  return <AbsoluteFill style={{ background: "#000", opacity: Math.min(1, Math.max(a, b)) }} />;
};

export const KorinOpen: React.FC = () => {
  const frame = useCurrentFrame();

  // The voice, frame for frame: every beat is the frame the narrator starts
  // that sentence, taken from the rendered audio.
  const l1 = frameAt("l01", "An AI agent writes the code");
  const l1b = frameAt("l01", "You pay it when the work is done");
  const l2 = frameAt("l02", "But the agent also writes the tests");
  const l2b = frameAt("l02", "The tests that decide");
  const l3 = frameAt("l03", "So who checks the exam");

  const exit1 = prog(frame, l2 - 18, 22, easeInOut);
  const exit2 = prog(frame, l3 - 18, 22, easeInOut);

  return (
    <Stage rain={0.055} grid={0.4}>
      <Blackout length={557} inFrames={[0, 18]} outFrames={[534, 557]} />

      <AbsoluteFill style={{ padding: "96px 168px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ position: "absolute", top: 84, left: 168, display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 9, height: 9, background: colors.cyan, borderRadius: 9 }} />
          <Mono size={15} tone={colors.faint} style={{ letterSpacing: "0.28em" }}>
            KORIN / THE EXAM
          </Mono>
        </div>

        {/* Beat 1 — the setup. */}
        <div
          style={{
            opacity: 1 - exit1,
            transform: `translateY(${-exit1 * 42}px)`,
            filter: `blur(${exit1 * 4}px)`,
          }}
        >
          <Words
            text="An AI agent writes the code."
            start={l1}
            stagger={4}
            dur={16}
            style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 104, lineHeight: 1.04, letterSpacing: "-0.03em", color: colors.text }}
          />
          <Words
            text="You pay it when the work is done."
            start={l1b}
            stagger={3}
            dur={16}
            style={{ fontFamily: fonts.display, fontWeight: 300, fontSize: 104, lineHeight: 1.12, letterSpacing: "-0.03em", color: colors.dim, marginTop: 10 }}
          />
        </div>

        {/* Beat 2 — the twist. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            padding: "0 168px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            opacity: exit2 === 1 ? 0 : 1,
          }}
        >
          <div
            style={{
              opacity: frame < l2 - 8 ? 0 : 1 - exit2,
              transform: `translateY(${exit2 * -36}px)`,
            }}
          >
            <Words
              text="But the agent also writes the tests."
              start={l2}
              stagger={4}
              dur={16}
              style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 96, lineHeight: 1.06, letterSpacing: "-0.03em", color: colors.text }}
              wordStyle={(w) => (w.replace(/[.]/g, "") === "tests" ? { color: colors.amber } : {})}
            />
            <Words
              text="The tests that decide whether the work is done."
              start={l2b}
              stagger={2}
              dur={16}
              style={{ fontFamily: fonts.display, fontWeight: 300, fontSize: 74, lineHeight: 1.2, letterSpacing: "-0.02em", color: colors.dim, marginTop: 22 }}
            />
          </div>
        </div>

        {/* Beat 3 — the question. */}
        <div
          style={{
            opacity: frame < l3 - 10 ? 0 : 1,
            transform: `translateY(${(1 - prog(frame, l3, 26)) * 30}px)`,
            position: "absolute",
            inset: 0,
            padding: "0 168px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <Words
            text="So who checks the exam?"
            start={l3}
            stagger={6}
            dur={20}
            style={{
              fontFamily: fonts.serif,
              fontStyle: "italic",
              fontSize: 158,
              lineHeight: 1,
              letterSpacing: "-0.015em",
              color: colors.cyan,
            }}
          />
          <DrawRule start={l3 + 46} dur={30} width={470} color={colors.cyan} style={{ marginTop: 34, opacity: 0.7 }} />
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

export const KorinTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const p = prog(frame, 14, 40, easeInOut);
  const q = prog(frame, 42, 26, easeInOut);

  return (
    <Stage rain={0.03} grid={0.22}>
      <Blackout length={352} inFrames={[0, 16]} outFrames={[330, 352]} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: p,
            transform: `translateY(${(1 - p) * 26}px)`,
          }}
        >
          <KorinMark size={128} />
          <KorinWordmark size={172} style={{ marginTop: 30 }} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 34, opacity: q }}>
          <div style={{ width: 64, height: 1, background: colors.cyan, opacity: 0.6 }} />
          <Mono size={18} tone={colors.cyan} style={{ letterSpacing: "0.34em" }}>
            ESCROW FOR AGENT WORK
          </Mono>
          <div style={{ width: 64, height: 1, background: colors.cyan, opacity: 0.6 }} />
        </div>

        <FadeUp start={72} dur={24} style={{ marginTop: 30 }}>
          <div
            style={{
              fontFamily: fonts.display,
              fontWeight: 300,
              fontSize: 40,
              letterSpacing: "-0.01em",
              color: colors.dim,
            }}
          >
            The exam is pinned before the money moves.
          </div>
        </FadeUp>

        <FadeUp start={108} dur={22} style={{ marginTop: 88 }}>
          <Mono size={16} tone={colors.faint} style={{ letterSpacing: "0.16em" }}>
            HillaryIkhais / Korin · Celo Agentic Hackathons
          </Mono>
        </FadeUp>
      </AbsoluteFill>
    </Stage>
  );
};

export const KorinClose: React.FC = () => {
  const frame = useCurrentFrame();
  const p = prog(frame, 10, 26);
  const out = prog(frame, 150, 40, easeInOut);

  return (
    <Stage rain={0.045} grid={0.24}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - out }}>
        <div style={{ opacity: p, transform: `translateY(${(1 - p) * 18}px)`, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 26 }}>
            <KorinMark size={62} />
            <KorinWordmark size={78} />
          </div>
          <div
            style={{
              fontFamily: fonts.serif,
              fontStyle: "italic",
              fontSize: 96,
              lineHeight: 1.1,
              color: colors.text,
              maxWidth: 1180,
            }}
          >
            The agent cannot rewrite its own exam.
          </div>
          <div style={{ marginTop: 54, display: "flex", justifyContent: "center", gap: 42 }}>
            <Mono size={15} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
              LOCAL HARDHAT CHAIN · chainId 31337
            </Mono>
            <Mono size={15} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
              REAL COMMITS · REAL TESTS · REAL TX
            </Mono>
          </div>
        </div>
      </AbsoluteFill>
    </Stage>
  );
};
