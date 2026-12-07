#!/usr/bin/env python3
"""Render the KORIN film's narration with local Kokoro, then lay out the scenes.

Audio first: every scene boundary in the film is derived from the rendered
voice clip plus an explicit pad. Nothing is timed to a guessed reading speed.

Two things keep the read measured, because a demo that rushes its narrator
feels like a screen recording, not a film:
  * the rate is slower than Kokoro's default (0.72x), and
  * every sentence is rendered separately and joined with a real pause
    (0.30s), so the full stops are audible.

  python scripts/korin-voice.py --speed 0.72

Writes:
  public/korin/voice/<id>.wav
  public/korin/voice/manifest.json
  src/korin/timing.json   (scene + line frames at FPS)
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

FPS = 30

# The film, in order. `voice` lists the narration ids that play inside the
# scene. `pad` is the silence before and after those lines, in seconds.
SCENES = [
    {"id": "open", "voice": ["l01", "l02", "l03"], "pad": [1.0, 2.0], "gap": 0.7, "min": 14.5},
    {"id": "title", "voice": ["l04"], "pad": [1.4, 2.2], "min": 7.5},
    {"id": "mechanism", "voice": ["l05", "l06"], "pad": [1.0, 2.0], "gap": 1.6, "min": 18.0},
    {"id": "fund", "voice": ["l07"], "pad": [1.0, 2.2], "min": 11.0},
    {"id": "tamper", "voice": ["l08"], "pad": [1.0, 2.6], "min": 10.0},
    {"id": "refuse", "voice": ["l09"], "pad": [1.0, 3.0], "min": 11.0},
    {"id": "fix", "voice": ["l10"], "pad": [1.0, 2.0], "min": 9.5},
    {"id": "release", "voice": ["l11"], "pad": [1.0, 2.8], "min": 10.0},
    {"id": "proof", "voice": ["l12"], "pad": [1.2, 2.6], "min": 12.0},
    {"id": "close", "voice": [], "pad": [0.0, 0.0], "min": 6.5},
]

LINES = [
    ("l01", "An AI agent writes the code. You pay it when the work is done."),
    ("l02", "But the agent also writes the tests. The tests that decide whether the work is done."),
    ("l03", "So who checks the exam?"),
    ("l04", "KORIN. Escrow for agent work. The exam is pinned before the money moves."),
    ("l05", "The employer writes the acceptance workflow. Then pins its hash in the contract."),
    ("l06", "The agent submits a commit. An independent evaluator runs that exact pinned workflow. The contract compares the hashes."),
    ("l07", "On the local chain, the mandate is funded. The workflow hash is fixed on chain. Nobody can change the exam now."),
    ("l08", "The agent's first commit is a cheat. It rewrites the workflow so every test passes."),
    ("l09", "The evaluator runs it anyway. The hash does not match. The contract refuses the payment."),
    ("l10", "So the agent fixes the real bug. The same pinned workflow. This time, the hashes match."),
    ("l11", "The escrow releases. Not because the agent said so. Because the contract checked."),
    ("l12", "Real commits. Real tests. Real signed transactions. On a local chain, labelled as one."),
]


def synthesize_line(text: str, voice: str, speed: float, seed: int, pause: float = 0.30):
    """Render a line sentence by sentence and keep the full stops audible."""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    chunks = []
    sr = None
    for i, sentence in enumerate(sentences):
        audio, sr = kokoro_tts.synthesize(sentence, voice, speed, seed=seed + i)
        chunks.append(np.asarray(audio, dtype=np.float32))
        if i < len(sentences) - 1:
            chunks.append(np.zeros(int(pause * sr), dtype=np.float32))
    body = np.concatenate(chunks) if chunks else np.zeros(1, dtype=np.float32)
    lead = np.zeros(int(0.06 * sr), dtype=np.float32)
    tail = np.zeros(int(0.14 * sr), dtype=np.float32)
    return np.concatenate([lead, body, tail]), sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="bf_emma")
    ap.add_argument("--speed", type=float, default=0.72)
    ap.add_argument("--pause", type=float, default=0.30)
    args = ap.parse_args()

    out_dir = os.path.join(FILM, "public", "korin", "voice")
    os.makedirs(out_dir, exist_ok=True)

    durations = {}
    for i, (lid, text) in enumerate(LINES):
        audio, sr = synthesize_line(text, args.voice, args.speed, seed=i * 7, pause=args.pause)
        path = os.path.join(out_dir, f"{lid}.wav")
        sf.write(path, audio, sr)
        durations[lid] = round(len(audio) / sr, 3)
        print(f"{lid}\t{durations[lid]:5.2f}s\t{text[:62]}", flush=True)

    scenes = []
    cursor = 0.0
    for sc in SCENES:
        pad_before, pad_after = sc["pad"]
        ids = sc["voice"]
        voice_total = sum(durations[i] for i in ids) + sc.get("gap", 0.0) * max(0, len(ids) - 1)
        natural = pad_before + voice_total + pad_after
        duration = max(natural, sc["min"])
        lines = []
        t = cursor + pad_before
        for k, i in enumerate(ids):
            lines.append({"id": i, "start": round(t, 3), "duration": round(durations[i], 3)})
            t += durations[i] + sc.get("gap", 0.0)
        scenes.append(
            {
                "id": sc["id"],
                "start": round(cursor, 3),
                "duration": round(duration, 3),
                "lines": lines,
                "frames": {
                    "from": int(round(cursor * FPS)),
                    "length": int(round(duration * FPS)),
                },
            }
        )
        cursor += duration

    total = cursor
    timing = {
        "fps": FPS,
        "voice": "kokoro-82m-onnx / " + args.voice,
        "speed": args.speed,
        "sentencePause": args.pause,
        "totalSeconds": round(total, 3),
        "totalFrames": int(round(total * FPS)),
        "scenes": scenes,
    }
    os.makedirs(os.path.join(FILM, "src", "korin"), exist_ok=True)
    with open(os.path.join(FILM, "src", "korin", "timing.json"), "w", encoding="utf-8") as fh:
        json.dump(timing, fh, indent=2)

    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(
            {"voice": args.voice, "speed": args.speed, "pause": args.pause, "durations": durations, "timing": timing},
            fh,
            indent=2,
        )

    print(f"voice: {args.voice} @ {args.speed}x, sentence pause {args.pause}s")
    for sc in scenes:
        print(f"  {sc['id']:10s} {sc['start']:7.2f}s  +{sc['duration']:5.2f}s  {sc['frames']['from']:5d}f")
    print(f"total: {total:.2f}s / {timing['totalFrames']} frames")


if __name__ == "__main__":
    main()
