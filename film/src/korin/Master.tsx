import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, interpolate, staticFile } from "remotion";
import { Sfx } from "../components/Sfx";
import timing from "./timing.json";
import { KorinOpen, KorinTitle, KorinClose } from "./scenes/Open";
import { KorinMechanism } from "./scenes/Mechanism";
import { KorinFund, KorinTamper, KorinRefuse, KorinFix, KorinRelease, KorinProof } from "./scenes/Footage";
import { colors } from "./theme";

type Scene = { id: string; start: number; duration: number; lines: { id: string; start: number; duration: number }[]; frames: { from: number; length: number } };
const scenes = timing.scenes as Scene[];
const byId = Object.fromEntries(scenes.map((s) => [s.id, s])) as Record<string, Scene>;
const F = (seconds: number): number => Math.round(seconds * timing.fps);
const TOTAL = timing.totalFrames;

const SCENE_COMPONENTS: { id: string; Component: React.FC }[] = [
  { id: "open", Component: KorinOpen },
  { id: "title", Component: KorinTitle },
  { id: "mechanism", Component: KorinMechanism },
  { id: "fund", Component: KorinFund },
  { id: "tamper", Component: KorinTamper },
  { id: "refuse", Component: KorinRefuse },
  { id: "fix", Component: KorinFix },
  { id: "release", Component: KorinRelease },
  { id: "proof", Component: KorinProof },
  { id: "close", Component: KorinClose },
];

const MUSIC_VOLUME = 0.085;

const MusicBed: React.FC = () => (
  <Audio
    src={staticFile("soundtrack.mp3")}
    loop
    volume={(f) =>
      MUSIC_VOLUME *
      interpolate(f, [0, F(2.5), TOTAL - F(4.5), TOTAL], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    }
  />
);

const Voice: React.FC = () => (
  <>
    {scenes.flatMap((s) =>
      s.lines.map((l) => (
        <Sequence key={l.id} from={F(l.start)} durationInFrames={F(l.duration) + 6} layout="none">
          <Audio src={staticFile(`korin/voice/${l.id}.wav`)} volume={1} />
        </Sequence>
      ))
    )}
  </>
);

export const KorinMaster: React.FC = () => {
  const mech = byId.mechanism;
  const refuse = byId.refuse;
  const release = byId.release;
  const fund = byId.fund;

  return (
    <AbsoluteFill style={{ background: colors.bg }}>
      <MusicBed />
      <Voice />

      {/* Structural sound: one cue per event the picture actually shows. */}
      <Sfx at={2} src={staticFile("sfx/swell.wav")} lead={0.4} volume={0.3} />
      <Sfx at={byId.title.frames.from - 14} src={staticFile("sfx/swell.wav")} lead={0.4} volume={0.2} />
      <Sfx at={mech.frames.from + 40} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.28} />
      <Sfx at={mech.frames.from + 66} src={staticFile("sfx/ping.wav")} lead={0.02} volume={0.24} />
      <Sfx at={mech.frames.from + 266} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.26} />
      <Sfx at={mech.frames.from + 306} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.26} />
      <Sfx at={mech.frames.from + 372} src={staticFile("sfx/thump-drop.wav")} lead={0.05} volume={0.3} />
      <Sfx at={fund.frames.from + F(0.4)} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.24} />
      <Sfx at={fund.frames.from + F(5.6)} src={staticFile("sfx/tick.wav")} lead={0.01} volume={0.26} />
      <Sfx at={byId.tamper.frames.from + F(4.9)} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.26} />
      <Sfx at={refuse.frames.from + 96} src={staticFile("sfx/thump-drop.wav")} lead={0.05} volume={0.45} />
      <Sfx at={byId.fix.frames.from + F(4.8)} src={staticFile("sfx/click.wav")} lead={0.01} volume={0.26} />
      <Sfx at={release.frames.from + 150} src={staticFile("sfx/ping-bell.wav")} lead={0.02} volume={0.4} />
      <Sfx at={byId.proof.frames.from + 20} src={staticFile("sfx/tick.wav")} lead={0.01} volume={0.22} />
      <Sfx at={byId.close.frames.from + 4} src={staticFile("sfx/swell.wav")} lead={0.4} volume={0.26} />

      {SCENE_COMPONENTS.map(({ id, Component }) => {
        const s = byId[id];
        return (
          <Sequence key={id} from={s.frames.from} durationInFrames={s.frames.length} name={id}>
            <Component />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
