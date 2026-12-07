// Master.tsx - the 16:9 film: the soundtrack plus one <Sequence> per scene.
//
// Every `from` and `durationInFrames` comes from SCENES in timing.ts.

import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Sfx } from "./components/Sfx";
import { AlarmScene, GapScene, StairScene } from "./scenes/Open";
import { ActionScene, MechanismScene, VerdictScene } from "./scenes/Mechanism";
import { AuditScene, ContrastScene, LedgerScene } from "./scenes/Evidence";
import { EndCardScene, PayoffScene, ProposalScene } from "./scenes/Close";
import { colors } from "./theme";
import { MUSIC_VOLUME, AUDIO_TRIM, SCENES, SOUNDTRACK, TOTAL_FRAMES, FPS } from "./timing";
import voice from "./slew-voice.json";

const FADE_OUT_FRAMES = 22;

// One short sound per structural event. Every cue lands on a frame the
// visual uses, so nothing is close enough to feel incidental.
type Cue = { at: number; volume?: number } & ({ sound: keyof typeof SFX_LIBRARY } | { src: string; lead: number });
const SFX_LIBRARY = {} as Record<string, never>;
void SFX_LIBRARY;

const CUES: Cue[] = [
  { at: SCENES.alarm.start + 46, src: "sfx/thump.wav", lead: 0, volume: 0.5 },
  { at: SCENES.stair.start + 10, src: "sfx/tick.wav", lead: 0, volume: 0.22 },
  { at: SCENES.gap.start + 34, src: "sfx/thump.wav", lead: 0, volume: 0.34 },
  { at: SCENES.mechanism.start + 12, src: "sfx/swell.wav", lead: 1.73, volume: 0.3 },
  { at: SCENES.mechanism.start + 116, src: "sfx/thump.wav", lead: 0, volume: 0.42 },
  { at: SCENES.action.start + 24, src: "sfx/click.wav", lead: 0, volume: 0.3 },
  { at: SCENES.verdict.start + 8, src: "sfx/thump.wav", lead: 0, volume: 0.4 },
  { at: SCENES.audit.start + 16, src: "sfx/ping.wav", lead: 0, volume: 0.26 },
  { at: SCENES.proposal.start + 34, src: "sfx/click.wav", lead: 0, volume: 0.3 },
  { at: SCENES.payoff.start + 82, src: "sfx/ping.wav", lead: 0, volume: 0.3 },
];

export const SoundLayer: React.FC<{ sfx?: boolean }> = ({ sfx = true }) =>
  !sfx ? null : (
    <>
      {CUES.map((c, i) =>
        "src" in c ? (
          <Sfx key={i} at={c.at} src={staticFile(c.src)} lead={c.lead} volume={c.volume} />
        ) : null,
      )}
    </>
  );

export const Master: React.FC<{ sfx?: boolean; music?: boolean }> = ({ sfx = true, music = true }) => {
  const frame = useCurrentFrame();
  const volume = interpolate(frame, [TOTAL_FRAMES - FADE_OUT_FRAMES, TOTAL_FRAMES], [MUSIC_VOLUME, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: colors.abyss }}>
      {SOUNDTRACK && music && (
        <Audio src={staticFile(SOUNDTRACK)} trimBefore={AUDIO_TRIM} volume={volume} />
      )}
      {/* Narration: local Kokoro, rendered sentence by sentence at 0.72x with
          real pauses between sentences. Timed by the rendered clips, not by
          hand — see scripts/slew-voice.py. */}
      {voice.clips.map((c) => (
        <Sequence
          key={c.id}
          from={Math.round(c.startSec * FPS)}
          durationInFrames={Math.round(c.duration * FPS) + 6}
          layout="none"
        >
          <Audio src={staticFile(c.file)} volume={1} />
        </Sequence>
      ))}
      <SoundLayer sfx={sfx} />

      <Sequence from={SCENES.alarm.start} durationInFrames={SCENES.alarm.duration}>
        <AlarmScene />
      </Sequence>
      <Sequence from={SCENES.stair.start} durationInFrames={SCENES.stair.duration}>
        <StairScene />
      </Sequence>
      <Sequence from={SCENES.gap.start} durationInFrames={SCENES.gap.duration}>
        <GapScene />
      </Sequence>
      <Sequence from={SCENES.mechanism.start} durationInFrames={SCENES.mechanism.duration}>
        <MechanismScene />
      </Sequence>
      <Sequence from={SCENES.action.start} durationInFrames={SCENES.action.duration}>
        <ActionScene />
      </Sequence>
      <Sequence from={SCENES.verdict.start} durationInFrames={SCENES.verdict.duration}>
        <VerdictScene />
      </Sequence>
      <Sequence from={SCENES.contrast.start} durationInFrames={SCENES.contrast.duration}>
        <ContrastScene />
      </Sequence>
      <Sequence from={SCENES.audit.start} durationInFrames={SCENES.audit.duration}>
        <AuditScene />
      </Sequence>
      <Sequence from={SCENES.ledger.start} durationInFrames={SCENES.ledger.duration}>
        <LedgerScene />
      </Sequence>
      <Sequence from={SCENES.proposal.start} durationInFrames={SCENES.proposal.duration}>
        <ProposalScene />
      </Sequence>
      <Sequence from={SCENES.payoff.start} durationInFrames={SCENES.payoff.duration}>
        <PayoffScene />
      </Sequence>
      <Sequence from={SCENES.endcard.start} durationInFrames={SCENES.endcard.duration}>
        <EndCardScene />
      </Sequence>
    </AbsoluteFill>
  );
};
