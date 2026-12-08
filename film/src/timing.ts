// timing.ts - the film's clock.
//
// Every frame number in the film comes from here, and every number here comes
// from beats.json (written by scripts/detect-beats.py against the real
// Mixkit track "Tech House vibes", 122 BPM, grid reliability: good).
//
// Scene ends are written as backbeat indices, so a cut lands with the snare.
// Nothing in the film types a frame number by hand.

import { getRemotionEnvironment } from "remotion";
import beats from "../beats.json";
import { nearestBeat, type Scene } from "./scene-frames";

export const FPS = beats.fps;

/** The soundtrack file under public/. */
export const SOUNDTRACK: string | null = beats.audio_file;

/** Frames cut off the start of the soundtrack. */
export const AUDIO_TRIM = 0;

/** The soundtrack's level in the master: a bed under the narration, not a
 *  competing track. The voice is the point; the music only sets the floor. */
export const MUSIC_VOLUME = 0.04;

/** The film is cut to the beat. */
export const BEAT_SYNCED = true;

/** Seconds to master frame. */
export const atSeconds = (seconds: number): number => Math.round(seconds * FPS);

const onTimeline = (frames: number[]): number[] =>
  frames.map((f) => f - AUDIO_TRIM).filter((f) => f >= 0);

export const BEATS = onTimeline(beats.beat_frames);
export const BACKBEATS = onTimeline(beats.backbeat_frames);
export const DOWNBEATS = onTimeline(beats.downbeat_frames);

const pick = (frames: number[], n: number, kind: string): number => {
  const frame = frames[n];
  if (frame === undefined) {
    throw new Error(`[timing] ${kind} ${n} does not exist: the track has ${frames.length} of them.`);
  }
  return frame;
};

export const beatFrame = (n: number): number => pick(BEATS, n, "beat");
export const backbeatFrame = (n: number): number => pick(BACKBEATS, n, "backbeat");
export const downbeatFrame = (n: number): number => pick(DOWNBEATS, n, "downbeat");

export const nearestBackbeat = (frame: number): number => nearestBeat(frame, BACKBEATS) ?? frame;

export const isBackbeat = (frame: number, tolerance = 1): boolean =>
  BACKBEATS.some((b) => Math.abs(b - frame) <= tolerance);

// ---------------------------------------------------------------------------
// The scene list.
//
// Twelve scenes, cut on backbeats. The film's argument, in order:
//   alarm      the stop triggers - the felt problem
//   stair      the market's real ladder - what exists
//   gap        the position is bigger than the ladder - the failure
//   mechanism  SLEW walks the book inside the slippage band - the mechanism
//   action     a trader sets the position and the band - the real action
//   verdict    PARTIAL EXIT, 94.5% exposed - the proof
//   contrast   the same tool on a deep market - the proof, held
//   audit      39.6% of markets would not fully fill - the systemic proof
//   ledger     56 measured markets, one row each - the evidence
//   proposal   the corrective order, unsigned - the honesty
//   payoff     what SLEW actually tells you - the outcome
//   endcard    where to find it - the close
// ---------------------------------------------------------------------------
const SCENE_ENDS = {
  alarm: backbeatFrame(8), //  252    8.4 s  (scene ~8.4s, voice 7.4s)
  stair: backbeatFrame(16), //  488   16.3 s  (scene ~7.9s, voice 6.3s)
  gap: backbeatFrame(26), //  783   26.1 s  (scene ~9.8s, voice 8.2s)
  mechanism: backbeatFrame(35), // 1048   34.9 s  (scene ~8.8s, voice 7.6s)
  action: backbeatFrame(44), // 1314   43.8 s  (scene ~8.9s, voice 7.6s)
  verdict: backbeatFrame(54), // 1609   53.6 s  (scene ~9.8s, voice 8.2s)
  contrast: backbeatFrame(66), // 1963   65.4 s  (scene ~11.8s, voice 10.2s)
  audit: backbeatFrame(80), // 2376   79.2 s  (scene ~13.8s, voice 12.0s)
  ledger: backbeatFrame(93), // 2760   92.0 s  (scene ~12.8s, voice 11.4s)
  proposal: 3222, // 3222  107.4 s  (scene ~15.4s, voice 14.5s)
  payoff: 3528, // 3528  117.6 s  (scene ~10.2s, voice 9.3s)
  endcard: 3860, // 3860  128.7 s  (scene ~11.1s, voice 10.2s)
};

export type SceneName = keyof typeof SCENE_ENDS;

export const SCENES = (() => {
  const scenes = {} as Record<SceneName, Scene>;
  let start = 0;
  for (const name of Object.keys(SCENE_ENDS) as SceneName[]) {
    scenes[name] = { start, duration: SCENE_ENDS[name] - start };
    start = SCENE_ENDS[name];
  }
  return scenes;
})();

export const beatInScene = (n: number, scene: Scene): number => beatFrame(n) - scene.start;

export const TOTAL_FRAMES = Object.values(SCENES).reduce((sum, s) => sum + s.duration, 0);

if (getRemotionEnvironment().isStudio) {
  for (const note of beats.warnings) console.warn(`[beats] ${note}`);
  for (const [name, scene] of Object.entries(SCENES)) {
    if (BEAT_SYNCED && scene.start > 0 && !isBackbeat(scene.start)) {
      console.warn(`[timing] scene "${name}" starts at frame ${scene.start}, which is not a backbeat.`);
    }
  }
}
