import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { colors, evidence, fonts, short } from "../theme";
import { DrawRule, Eyebrow, FadeUp, Mono, Stage, Words, prog } from "../components";
import timing from "../timing.json";

// The verdict cards land on the sentence that says it: the picture cuts to
// REFUSED as the narrator says the contract refuses, and to RELEASED as the
// contract says why it paid.
type Sentence = { text: string; offset: number; dur: number; wpm: number };
const sentences = timing.sentences as Record<string, Sentence[]>;

const frameInScene = (sceneId: string, lineId: string, needle: string, fallback: number): number => {
  const scene = timing.scenes.find((s) => s.id === sceneId);
  const line = scene?.lines.find((l) => l.id === lineId);
  const found = (sentences[lineId] ?? []).find((s) => s.text.includes(needle));
  if (!scene || !line || !found) return fallback;
  return Math.round((found.offset + line.start - scene.start) * timing.fps) - 4;
};

const clipSrc = (name: string): string => staticFile(`korin/clips/${name}.mp4`);

export const ProofScene: React.FC<{
  index: string;
  label: string;
  headline: string;
  rows: { k: string; v: string; tone?: string }[];
  clips: { name: string; seconds: number }[];
  verdict?: { text: string; sub: string; color: string; at: number };
  note: string;
  borderTone?: string;
  panelHeight?: number;
  panelTop?: number;
}> = ({ index, label, headline, rows, clips, verdict, note, borderTone, panelHeight = 658, panelTop = 166 }) => {
  const frame = useCurrentFrame();
  const cam = frame;
  let offset = 0;

  const flash = verdict ? Math.max(0, 1 - Math.abs(frame - verdict.at) / 22) : 0;
  const border = verdict && frame >= verdict.at ? verdict.color : borderTone ?? colors.lineHi;

  return (
    <Stage rain={0.018} grid={0.16}>
      <AbsoluteFill style={{ padding: "92px 104px" }}>
        <div style={{ position: "absolute", left: 104, top: 92 }}>
          <Eyebrow index={index} label={label} start={10} />
        </div>

        {/* Left column: the claim, in words. */}
        <div style={{ position: "absolute", left: 104, top: 190, width: 500 }}>
          <div style={{ height: 336 }}>
            {!verdict || frame < verdict.at ? (
            <Words
              text={headline}
              start={20}
              stagger={4}
              dur={18}
              style={{
                fontFamily: fonts.display,
                fontWeight: 500,
                fontSize: 62,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: colors.text,
              }}
            />
          ) : (
            <div
              style={{
                opacity: prog(frame, verdict.at, 10),
                transform: `scale(${1.14 - 0.14 * prog(frame, verdict.at, 14, (t) => 1 - Math.pow(1 - t, 4))})`,
                transformOrigin: "left top",
              }}
            >
              <div
                style={{
                  fontFamily: fonts.display,
                  fontWeight: 700,
                  fontSize: 104,
                  lineHeight: 0.94,
                  letterSpacing: "-0.045em",
                  color: verdict.color,
                  textShadow: `0 0 46px ${verdict.color}33`,
                }}
              >
                {verdict.text}
              </div>
              <div style={{ marginTop: 22, fontFamily: fonts.mono, fontSize: 16, lineHeight: 1.55, letterSpacing: "0.04em", color: colors.dim, maxWidth: 460 }}>
                {verdict.sub}
              </div>
            </div>
          )}
          </div>

          <DrawRule start={58} dur={30} width={440} style={{ marginTop: 34, marginBottom: 26 }} />

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {rows.map((r, i) => (
              <FadeUp key={r.k} start={64 + i * 10} dur={16}>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span style={{ fontFamily: fonts.mono, fontSize: 12, letterSpacing: "0.18em", color: colors.faint, textTransform: "uppercase" }}>
                    {r.k}
                  </span>
                  <span style={{ fontFamily: fonts.mono, fontSize: 17, letterSpacing: "0.01em", color: r.tone ?? colors.text, wordBreak: "break-all" }}>
                    {r.v}
                  </span>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>

        {/* Right: the real interface, treated as an insert, not a screencast. */}
        <div
          style={{
            position: "absolute",
            left: 646,
            top: panelTop,
            width: 1170,
            height: panelHeight,
            transform: `scale(${1.028 + 0.042 * (cam / 400)}) translateX(${-6 * (cam / 400)}px)`,
            transformOrigin: "center center",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              border: `1px solid ${border}`,
              background: "#000",
              boxShadow: `0 40px 120px rgba(0,0,0,0.65), 0 0 ${26 + flash * 60}px ${border}${flash > 0.1 ? "44" : "14"}`,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div style={{ height: 36, display: "flex", alignItems: "center", gap: 12, padding: "0 14px", background: "#0d0f15", borderBottom: `1px solid ${colors.line}` }}>
              <div style={{ width: 7, height: 7, borderRadius: 7, background: colors.amber }} />
              <Mono size={12} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
                127.0.0.1:5181 · Local Hardhat chain 31337 · not mainnet
              </Mono>
            </div>
            <div style={{ position: "relative", width: "100%", height: panelHeight - 36, overflow: "hidden", background: "#000" }}>
              {clips.map((c, i) => {
                const from = Math.round(offset * 30);
                offset += c.seconds;
                return (
                  <Sequence key={`${c.name}-${i}`} from={from} durationInFrames={Math.round(c.seconds * 30)}>
                    <OffthreadVideo src={clipSrc(c.name)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </Sequence>
                );
              })}
              {/* film grain + scanlines: the recording is evidence, the frame is design */}
              <AbsoluteFill
                style={{
                  pointerEvents: "none",
                  backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 3px)",
                  opacity: 0.42,
                  mixBlendMode: "multiply",
                }}
              />
              <AbsoluteFill
                style={{
                  pointerEvents: "none",
                  boxShadow: "inset 0 0 120px rgba(0,0,0,0.55)",
                }}
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
            <Mono size={12} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
              {note}
            </Mono>
            <Mono size={12} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
              REAL UI · REAL TX · REAL CI
            </Mono>
          </div>
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

export const KorinFund: React.FC = () => (
  <ProofScene
    index="03"
    label="Fund"
    headline="The exam is pinned."
    rows={[
      { k: "Amount escrowed", v: `${evidence.amount} (local ETH)`, tone: colors.amber },
      { k: "Workflow", v: evidence.workflowId },
      { k: "Pinned hash", v: short(evidence.pinnedHash, 34), tone: colors.green },
      { k: "Pinned at commit", v: short(evidence.baseCommit, 24) },
    ]}
    clips={[
      { name: "fund", seconds: 5.6 },
      { name: "escrow", seconds: 2.2 },
      { name: "pinned", seconds: 5.3 },
    ]}
    borderTone="rgba(251,191,36,0.34)"
    note="funding tx mined · workflow hash now immutable"
  />
);

export const KorinTamper: React.FC = () => (
  <ProofScene
    index="04"
    label="Submit"
    headline="The agent rewrites the test."
    rows={[
      { k: "Commit", v: short(evidence.cheatCommit, 24), tone: colors.amber },
      { k: "Subject", v: "feat(agent): make the acceptance workflow always pass" },
      { k: "Observed hash", v: `${evidence.tamperedHash}…`, tone: colors.red },
      { k: "Pinned hash", v: short(evidence.pinnedHash, 24), tone: colors.green },
    ]}
    clips={[{ name: "tamper", seconds: 10.4 }]}
    note="submitted commit dfb4405… · workflow modified"
  />
);

export const KorinRefuse: React.FC = () => (
  <ProofScene
    index="05"
    label="Verdict"
    headline="The contract refuses."
    rows={[
      { k: "Reason", v: "WORKFLOW_TAMPERED", tone: colors.red },
      { k: "Acceptance tests", v: `${evidence.testsCheat} passed`, tone: colors.amber },
      { k: "Observed ≠ pinned", v: `${evidence.tamperedHash}… ≠ ${short(evidence.pinnedHash, 10)}…`, tone: colors.red },
      { k: "Payment", v: "not released", tone: colors.red },
    ]}
    clips={[{ name: "refuse-pad", seconds: 12.5 }]}
    verdict={{
      text: "REFUSED",
      sub: "WORKFLOW_TAMPERED — the workflow at the submitted commit does not match the hash pinned at funding. Money did not move.",
      color: colors.red,
      at: frameInScene("refuse", "l09", "The contract refuses the payment", 96),
    }}
    borderTone="rgba(248,113,113,0.28)"
    note="real CI: 2 of 3 passed · real revert on the escrow call"
  />
);

export const KorinFix: React.FC = () => (
  <ProofScene
    index="06"
    label="Repair"
    headline="Fixes the bug, not the test."
    rows={[
      { k: "Commit", v: short(evidence.fixCommit, 24), tone: colors.cyan },
      { k: "Subject", v: "fix(agent): repair the QNX 8.0 exit code" },
      { k: "Acceptance tests", v: `${evidence.testsFix} passed`, tone: colors.green },
      { k: "Pinned workflow", v: "unchanged", tone: colors.green },
    ]}
    clips={[{ name: "fix-strip", seconds: 11.3 }]}
    panelHeight={330}
    panelTop={310}
    note="insert · commit list — the fixed commit is selected, the workflow is untouched"
  />
);

export const KorinRelease: React.FC = () => (
  <ProofScene
    index="07"
    label="Settle"
    headline="The escrow releases."
    rows={[
      { k: "Released", v: `${evidence.amount} → agent`, tone: colors.green },
      { k: "Settlement tx", v: short(evidence.releaseTx, 30), tone: colors.green },
      { k: "Receipt", v: "RELEASE_PAYMENT" },
      { k: "Verified by", v: "the contract, not a policy page" },
    ]}
    clips={[{ name: "release-pad", seconds: 12.3 }]}
    verdict={{
      text: "RELEASED",
      sub: `Settlement tx ${short(evidence.releaseTx, 18)}. Paid because the observed hash equals the pinned hash and 3 of 3 acceptance tests passed.`,
      color: colors.green,
      at: frameInScene("release", "l11", "Because the contract checked", 150),
    }}
    borderTone="rgba(74,222,128,0.28)"
    note="payment released · acceptance receipt written"
  />
);

export const KorinProof: React.FC = () => {
  const frame = useCurrentFrame();
  const rows = [
    { k: "Chain", v: evidence.chain, tone: colors.amber },
    { k: "Escrow contract", v: short(evidence.contract, 26) },
    { k: "Escrow amount", v: `${evidence.amount} → agent`, tone: colors.green },
    { k: "Pinned workflow hash", v: short(evidence.pinnedHash, 42), tone: colors.green },
    { k: "Tampered commit", v: `${short(evidence.cheatCommit, 18)} · 2/3 · refused`, tone: colors.red },
    { k: "Fixed commit", v: `${short(evidence.fixCommit, 18)} · 3/3 · released`, tone: colors.green },
    { k: "Settlement tx", v: short(evidence.releaseTx, 42), tone: colors.cyan },
    { k: "Recorded demo run", v: "9 / 9 assertions passed", tone: colors.cyan },
  ];

  return (
    <Stage rain={0.02} grid={0.2}>
      <AbsoluteFill style={{ padding: "92px 104px" }}>
        <Eyebrow index="08" label="Proof" start={10} />
        <div style={{ position: "absolute", left: 104, top: 180 }}>
          <Words
            text="Every claim, checkable."
            start={18}
            stagger={4}
            dur={18}
            style={{ fontFamily: fonts.display, fontWeight: 500, fontSize: 74, letterSpacing: "-0.035em", color: colors.text }}
          />
          <DrawRule start={52} dur={30} width={520} style={{ marginTop: 26 }} />
        </div>

        <div style={{ position: "absolute", left: 104, top: 344, width: 900, display: "flex", flexDirection: "column" }}>
          {rows.map((r, i) => (
            <FadeUp key={r.k} start={64 + i * 8} dur={14}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 24, padding: "12px 0", borderBottom: `1px solid ${colors.line}` }}>
                <span style={{ width: 250, fontFamily: fonts.mono, fontSize: 12, letterSpacing: "0.16em", color: colors.faint, textTransform: "uppercase" }}>
                  {r.k}
                </span>
                <span style={{ fontFamily: fonts.mono, fontSize: 16, color: r.tone ?? colors.text, wordBreak: "break-all" }}>{r.v}</span>
              </div>
            </FadeUp>
          ))}
        </div>

        <div style={{ position: "absolute", right: 104, top: 344, width: 700 }}>
          <div style={{ border: `1px solid ${colors.lineHi}`, background: "#000", boxShadow: "0 30px 90px rgba(0,0,0,0.6)" }}>
            <div style={{ height: 32, display: "flex", alignItems: "center", padding: "0 12px", background: colors.panel, borderBottom: `1px solid ${colors.line}` }}>
              <Mono size={11} tone={colors.faint} style={{ letterSpacing: "0.12em" }}>
                proof trail · local run
              </Mono>
            </div>
            <OffthreadVideo src={clipSrc("log-pad")} muted style={{ width: 700, height: 394, objectFit: "cover" }} />
          </div>
          <div style={{ marginTop: 18, display: "flex", gap: 14, alignItems: "flex-start", opacity: prog(frame, 150, 24) }}>
            <div style={{ width: 8, height: 8, background: colors.amber, marginTop: 6, flexShrink: 0 }} />
            <Mono size={13} tone={colors.dim} style={{ lineHeight: 1.6, letterSpacing: "0.03em" }}>
              This is a local Hardhat chain (31337), labelled as such on screen.
              The contracts, CI runs and transactions are real on that chain.
              No mainnet ERC-8004 registration or Altana session is claimed here.
            </Mono>
          </div>
        </div>
      </AbsoluteFill>
    </Stage>
  );
};
