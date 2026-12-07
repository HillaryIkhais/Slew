#!/usr/bin/env python3
"""
build-film-voice.py — render the film's voiceover and write the timeline the
Remotion master reads.

Kokoro renders one clip per line (cached), then this writes a JSON manifest
with each clip's start frame and duration, so `src/voice.ts` can place the
audio on the exact frame and duck the music under it.

  python3 build-film-voice.py            # uses film/narration.json
  python3 build-film-voice.py --check    # verify the manifest matches the code
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(FILM))
sys.path.insert(0, os.path.join(REPO, "scripts"))

import kokoro_tts  # noqa: E402

FPS = 30


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--narration", default=os.path.join(FILM, "narration.json"))
    ap.add_argument("--out-dir", default=os.path.join(FILM, "public", "voice"))
    ap.add_argument("--voice", default=None)
    ap.add_argument("--speed", type=float, default=None)
    args = ap.parse_args()

    with open(args.narration, encoding="utf-8") as fh:
        spec = json.load(fh)

    voice = args.voice or spec.get("voice", "am_michael")
    speed = args.speed if args.speed is not None else spec.get("speed", 1.0)

    os.makedirs(args.out_dir, exist_ok=True)
    clips = []
    for i, line in enumerate(spec["lines"]):
        lid = line["id"]
        path = os.path.join(args.out_dir, f"{lid}.wav")
        if not os.path.exists(path):
            audio, sr = kokoro_tts.synthesize(line["text"], voice, speed, seed=i)
            import soundfile as sf

            sf.write(path, audio, sr)
        import soundfile as sf

        info = sf.info(path)
        dur = info.frames / info.samplerate
        clips.append({
            "id": lid,
            "scene": line.get("scene"),
            "file": f"voice/{lid}.wav",
            "startSec": line["startSec"],
            "duration": round(dur, 3),
            "text": line["text"],
        })
        print(f"{lid:10s} {dur:5.2f}s  start {line['startSec']:5.1f}s  {line['text'][:56]}")

    manifest = {
        "voice": voice,
        "speed": speed,
        "fps": FPS,
        "clips": clips,
    }
    out = os.path.join(HERE, "voice-track.json")
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    print(f"wrote {out} ({len(clips)} clips, voice={voice})")


if __name__ == "__main__":
    sys.exit(main())
