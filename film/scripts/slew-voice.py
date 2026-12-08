#!/usr/bin/env python3
"""Render SLEW's film narration with local Kokoro, slowly, and lay it out.

Same rule as the KORIN film: the clock follows the audio. Each line is
rendered sentence by sentence at a slower than default rate with a real
pause between sentences, then laid out against the film's own scene table
(scene boundaries come from `node tools/dump-timing.mjs`, which evaluates
src/timing.ts for real).

  node tools/dump-timing.mjs
  python3 scripts/slew-voice.py --speed 0.78

Writes:
  public/voice/<id>.wav
  public/voice/manifest.json   (durations + start times, consumed by Master.tsx)
"""
import argparse
import json
import os
import re
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
ROOT = os.path.abspath(os.path.join(FILM, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import kokoro_tts  # noqa: E402

# One tight sentence per beat, or two short ones. The old lines were long
# paragraphs read at speed 1.0, which is what made the film feel rushed.
LINES = [
    ("alarm", "Leveraged perps can move violently. You attach a stop. It triggers. But triggered doesn't always mean your position is closed."),
    ("stair", "On Phoenix, your stop needs enough liquidity inside its slippage band. If it can't fill in full, Phoenix says immediate or cancel. Nothing fills."),
    ("gap", "On this real METADAO stop, coverage inside the band is only five point five percent. The order can't fill in full. The full position would stay exposed. And exposure to liquidation isn't something you want discovering after the trigger."),
    ("mechanism", "That's why we built SLEW. It checks the live Phoenix order book against your actual size, trigger, and slippage. No spreadsheet. No guessing. Just whether your stop would really close."),
    ("action", "You bring one position and one execution constraint. SLEW reads one live Phoenix book, walks the bids inside your slippage floor, and returns a straight answer."),
    ("verdict", "The result for this stop. Ninety-four point five percent has no book under it. Only five point five percent can exit inside the band. Coverage isn't one hundred. Under IOC, nothing would fill."),
    ("contrast", "One triggered stop. Same size. Same one percent band. BTC can absorb it. METADAO can barely absorb anything. The market didn't change your stop. Only the depth changed."),
    ("audit", "One bad pick doesn't prove the problem. We checked every Phoenix market we could measure. Twenty-four point four percent wouldn't fully fill. Five hundred thousand dollars would remain exposed. Fifty thousand dollar test. One percent band. Real slots."),
    ("ledger", "Every measurable market gets measured the same way. Forty-one markets with books, out of fifty-six checked. No invented fills. No fake signatures. Just Phoenix public data, reproducible."),
    ("proposal", "SLEW doesn't place the trade. It shows the corrective order you would need. Reduce only. Built around what your stop couldn't close. Proposal, not signed. Proposal, not sent. You stay in control."),
    ("payoff", "The point isn't a fancier stop. It's knowing whether your exit is real before you need it. A triggered stop can still leave you exposed. SLEW shows you whether the market can fill it. And what to do about it."),
    ("endcard", "SLEW. Built on Solana. Reading Phoenix. Stop losses don't always close. Know before you need it. Open source."),
]


def synthesize_line(text, voice, speed, seed, pause):
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    chunks = []
    sr = None
    for i, sentence in enumerate(sentences):
        audio, sr = kokoro_tts.synthesize(sentence, voice, speed, seed=seed + i)
        chunks.append(np.asarray(audio, dtype=np.float32))
        if i < len(sentences) - 1:
            chunks.append(np.zeros(int(pause * sr), dtype=np.float32))
    body = np.concatenate(chunks)
    lead = np.zeros(int(0.06 * sr), dtype=np.float32)
    tail = np.zeros(int(0.16 * sr), dtype=np.float32)
    return np.concatenate([lead, body, tail]), sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="am_michael")
    ap.add_argument("--speed", type=float, default=0.78)
    ap.add_argument("--pause", type=float, default=0.30)
    args = ap.parse_args()

    dump_path = os.path.join(FILM, "out", "timing-dump.json")
    if not os.path.exists(dump_path):
        raise SystemExit("run `node tools/dump-timing.mjs` first")
    dump = json.load(open(dump_path, encoding="utf-8"))
    fps = dump["fps"]
    scenes = dump["scenes"]

    out_dir = os.path.join(FILM, "public", "voice")
    os.makedirs(out_dir, exist_ok=True)

    clips = []
    prev_end = 0.0
    for i, (sid, text) in enumerate(LINES):
        audio, sr = synthesize_line(text, args.voice, args.speed, seed=i * 11, pause=args.pause)
        path = os.path.join(out_dir, f"{sid}.wav")
        sf.write(path, audio, sr)
        dur = len(audio) / sr
        scene = scenes[sid]
        start = max(scene["start"] / fps + 0.45, prev_end + 0.35)
        prev_end = start + dur
        clips.append(
            {
                "id": sid,
                "scene": sid,
                "file": f"voice/{sid}.wav",
                "startSec": round(start, 3),
                "duration": round(dur, 3),
                "endSec": round(start + dur, 3),
                "sceneEndSec": round(scene["end"] / fps, 3),
                "text": text,
            }
        )
        print(f"{sid:10s} {dur:5.2f}s  @{start:6.2f}s -> {start + dur:6.2f}s  (scene ends {scene['end'] / fps:.2f}s)")

    total = dump["total"] / fps
    last_end = max(c["endSec"] for c in clips)
    if last_end > total:
        print(f"WARNING: narration ends at {last_end:.2f}s but the film is {total:.2f}s")

    manifest = {
        "voice": args.voice,
        "speed": args.speed,
        "sentencePause": args.pause,
        "fps": fps,
        "clips": clips,
    }
    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    with open(os.path.join(FILM, "narration.json"), "w", encoding="utf-8") as fh:
        json.dump(
            {
                "_comment": "Film narration, regenerated by scripts/slew-voice.py. startSec comes from the rendered clip lengths against the scene table in out/timing-dump.json.",
                "voice": args.voice,
                "speed": args.speed,
                "sentencePause": args.pause,
                "lines": [
                    {"id": c["id"], "startSec": c["startSec"], "scene": c["scene"], "text": c["text"]}
                    for c in clips
                ],
            },
            fh,
            indent=2,
        )
    print(f"wrote {len(clips)} clips to {out_dir} (voice {args.voice} @ {args.speed}x)")


if __name__ == "__main__":
    main()
