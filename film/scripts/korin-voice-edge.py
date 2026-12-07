#!/usr/bin/env python3
"""Render the KORIN film's narration with Microsoft's free neural voices.

These are the Azure Neural voices Edge uses for read-aloud: real prosody, a
conversational delivery, no API key and no bill. The free endpoint escapes
raw SSML, so delivery is shaped with the endpoint's own rate/pitch controls.

Three rules keep the read human:
  * every sentence is rendered on its own and joined with a real pause, so
    full stops are audible instead of being swallowed;
  * the pace is measured, not assumed - a sentence that comes out fast is
    re-rendered slower until it lands inside the pace window, and the final
    trim is a gentle time-stretch so every sentence reads at the same rate;
  * the voice never changes inside the film - one speaker, one delivery.

  python scripts/korin-voice-edge.py --voice en-US-GuyNeural --rate=-12%

Writes:
  public/korin/voice/<id>.wav
  public/korin/voice/manifest.json
  src/korin/timing.json   (scene + line frames at FPS)
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess

import numpy as np
import soundfile as sf
from edge_tts import Communicate

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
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
    ("l04", "This is KORIN. Escrow for agent work. The exam is pinned before the money moves."),
    ("l05", "The employer writes the acceptance workflow. Then pins its hash in the contract."),
    ("l06", "The agent submits a commit. An independent evaluator runs that exact pinned workflow. The contract compares the hashes."),
    ("l07", "On the local chain, the mandate is funded. The workflow hash is fixed on chain. Nobody can change the exam now."),
    ("l08", "The agent's first commit is a cheat. It rewrites the workflow so every test passes."),
    ("l09", "The evaluator runs it anyway. The hash does not match. The contract refuses the payment."),
    ("l10", "So the agent fixes the real bug. The same pinned workflow. This time, the hashes match."),
    ("l11", "The escrow releases. Not because the agent said so. Because the contract checked."),
    ("l12", "Real commits. Real tests. Real signed transactions. On a local chain, labelled as one."),
]

FFMPEG = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
SR = 24000

# Pace window, in words per minute. Below the floor a sentence sounds sleepy;
# above the ceiling it sounds like it is being read at you.
WPM_LO = 116.0
WPM_HI = 146.0
WPM_TARGET = 132.0


def apply_pace(target: float) -> None:
    """Set the pace window around a target words-per-minute."""
    global WPM_LO, WPM_HI, WPM_TARGET
    WPM_TARGET = target
    WPM_LO = target - 14.0
    WPM_HI = target + 14.0


def sentences_of(text: str):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]


def shift_rate(rate: str, delta: int) -> str:
    pct = int(re.sub(r"[^0-9+\-]", "", rate) or "0")
    pct = max(-45, min(10, pct + delta))
    return f"{pct:+d}%"


def trim_silence(audio: np.ndarray, sr: int, thresh_db: float = -45.0, keep_ms: int = 25):
    if audio.size == 0:
        return audio
    peak = float(np.max(np.abs(audio))) or 1.0
    thresh = peak * (10 ** (thresh_db / 20.0))
    voiced = np.abs(audio) > thresh
    if not voiced.any():
        return audio
    idx = np.flatnonzero(voiced)
    start = max(0, idx[0] - int(keep_ms * sr / 1000))
    end = min(audio.size, idx[-1] + int(keep_ms * sr / 1000))
    return audio[start:end]


def peak_normalise(audio: np.ndarray, target_dbfs: float = -3.0) -> np.ndarray:
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak <= 1e-6:
        return audio
    return np.clip(audio * ((10 ** (target_dbfs / 20.0)) / peak), -1.0, 1.0)


def atempo_chain(factor: float) -> str:
    parts = []
    f = float(factor)
    if f > 2.0:
        while f > 2.0:
            parts.append("atempo=2.0")
            f /= 2.0
    elif f < 0.5:
        while f < 0.5:
            parts.append("atempo=0.5")
            f /= 0.5
    parts.append(f"atempo={f:.6f}")
    return ",".join(parts)


def stretch_to_wpm(audio: np.ndarray, sr: int, words: int, tmp_dir: str, tag: str):
    """Gentle time-stretch (pitch preserved) so the sentence lands on target."""
    dur = len(audio) / sr
    if dur <= 0.05 or words <= 0:
        return audio, 1.0
    desired = words / (WPM_TARGET / 60.0)
    factor = dur / desired  # atempo arg: <1 slows down
    factor = float(np.clip(factor, 0.88, 1.10))
    if abs(factor - 1.0) < 0.02:
        return audio, 1.0
    raw = os.path.join(tmp_dir, f"{tag}-in.wav")
    out = os.path.join(tmp_dir, f"{tag}-out.wav")
    sf.write(raw, audio, sr)
    subprocess.run(
        [FFMPEG, "-y", "-loglevel", "error", "-i", raw, "-filter:a", atempo_chain(factor),
         "-ar", str(sr), "-ac", "1", out],
        check=True,
    )
    stretched, s2 = sf.read(out, dtype="float32")
    if s2 != sr:
        stretched = np.interp(
            np.linspace(0, len(stretched) - 1, int(len(stretched) * sr / s2)),
            np.arange(len(stretched)), stretched,
        ).astype(np.float32)
    return stretched.astype(np.float32), factor


async def speak(text: str, voice: str, rate: str, pitch: str, out_mp3: str):
    await Communicate(text, voice, rate=rate, pitch=pitch).save(out_mp3)


def mp3_to_wav(mp3: str, wav: str):
    subprocess.run(
        [FFMPEG, "-y", "-loglevel", "error", "-i", mp3, "-ar", str(SR), "-ac", "1", wav],
        check=True,
    )
    audio, sr = sf.read(wav, dtype="float32")
    if sr != SR:
        audio = np.interp(
            np.linspace(0, len(audio) - 1, int(len(audio) * SR / sr)),
            np.arange(len(audio)), audio
        ).astype(np.float32)
    return audio


async def render_sentence(text, voice, rate, pitch, tmp_dir, tag, words):
    """Render one sentence and land it inside the pace window."""
    best = None
    current = rate
    for attempt in range(4):
        mp3 = os.path.join(tmp_dir, f"{tag}.mp3")
        wav = os.path.join(tmp_dir, f"{tag}.wav")
        await speak(text, voice, current, pitch, mp3)
        audio = trim_silence(mp3_to_wav(mp3, wav), SR)
        dur = len(audio) / SR
        wpm = words / max(dur, 1e-6) * 60.0
        best = (audio, wpm, current)
        if WPM_LO <= wpm <= WPM_HI:
            break
        current = shift_rate(current, -9 if wpm > WPM_HI else 7)
    return best


async def render_all(args, tmp_dir):
    out_dir = args.out_dir
    os.makedirs(out_dir, exist_ok=True)
    durations = {}
    report = []
    for i, (lid, text) in enumerate(LINES):
        chunks = []
        wpm_sentence = []
        sentences = []
        for k, sentence in enumerate(sentences_of(text)):
            words = len(sentence.split())
            speech, wpm, used_rate = await render_sentence(
                sentence, args.voice, args.rate, args.pitch, tmp_dir, f"{lid}-{k}", words
            )
            speech, factor = stretch_to_wpm(speech, SR, words, tmp_dir, f"{lid}-{k}")
            dur = len(speech) / SR
            final_wpm = round(words / max(dur, 1e-6) * 60.0, 1)
            wpm_sentence.append(final_wpm)
            sentences.append({
                "text": sentence,
                "words": words,
                "rate": used_rate,
                "wpm": final_wpm,
                "stretch": round(factor, 3),
                "offset": round(sum(len(c) for c in chunks) / SR, 3),
                "dur": round(dur, 3),
            })
            chunks.append(speech)
            if k < len(sentences) - 1:
                chunks.append(np.zeros(int(args.pause * SR), dtype=np.float32))
        body = peak_normalise(np.concatenate(chunks))
        full = np.concatenate([
            np.zeros(int(0.08 * SR), dtype=np.float32),
            body,
            np.zeros(int(0.18 * SR), dtype=np.float32),
        ])
        sf.write(os.path.join(out_dir, f"{lid}.wav"), full, SR)
        durations[lid] = round(len(full) / SR, 3)
        report.append({"id": lid, "dur": durations[lid], "wpm": wpm_sentence,
                       "sentences": sentences, "text": text})
        print(f"{lid}\t{durations[lid]:5.2f}s\twpm={wpm_sentence}\t{text[:52]}", flush=True)
    return durations, report


def build_timing(durations, args):
    scenes = []
    cursor = 0.0
    for sc in SCENES:
        pad_before, pad_after = sc["pad"]
        ids = sc["voice"]
        voice_total = sum(durations[i] for i in ids) + sc.get("gap", 0.0) * max(0, len(ids) - 1)
        duration = max(pad_before + voice_total + pad_after, sc["min"])
        lines = []
        t = cursor + pad_before
        for k, i in enumerate(ids):
            lines.append({"id": i, "start": round(t, 3), "duration": round(durations[i], 3)})
            t += durations[i] + sc.get("gap", 0.0)
        scenes.append({
            "id": sc["id"],
            "start": round(cursor, 3),
            "duration": round(duration, 3),
            "lines": lines,
            "frames": {"from": int(round(cursor * FPS)), "length": int(round(duration * FPS))},
        })
        cursor += duration
    return {
        "fps": FPS,
        "voice": args.label,
        "engine": "edge-tts neural voice (" + args.voice + ")",
        "rate": args.rate,
        "pitch": args.pitch,
        "paceWindow": [WPM_LO, WPM_HI],
        "sentencePause": args.pause,
        "totalSeconds": round(cursor, 3),
        "totalFrames": int(round(cursor * FPS)),
        "scenes": scenes,
    }


async def main_async(args):
    apply_pace(args.target_wpm)
    tmp_dir = os.path.join(os.environ.get("TMPDIR", "/tmp"), "korin-voice-edge")
    os.makedirs(tmp_dir, exist_ok=True)
    durations, report = await render_all(args, tmp_dir)
    timing = build_timing(durations, args)

    os.makedirs(os.path.join(FILM, "src", "korin"), exist_ok=True)
    with open(os.path.join(FILM, "src", "korin", "timing.json"), "w", encoding="utf-8") as fh:
        json.dump(timing, fh, indent=2)
    with open(os.path.join(args.out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump({
            "voice": args.label,
            "engine": "edge-tts (" + args.voice + ")",
            "rate": args.rate,
            "pitch": args.pitch,
            "pause": args.pause,
            "paceWindow": [WPM_LO, WPM_HI],
            "durations": durations,
            "lines": report,
            "timing": timing,
        }, fh, indent=2)

    all_wpm = [w for r in report for w in r["wpm"]]
    print(f"\n{args.label} | base rate {args.rate} pitch {args.pitch} | pause {args.pause}s")
    print(f"words/min: min {min(all_wpm)} median {sorted(all_wpm)[len(all_wpm)//2]} max {max(all_wpm)}")
    for sc in timing["scenes"]:
        print(f"  {sc['id']:10s} {sc['start']:7.2f}s  +{sc['duration']:5.2f}s  {sc['frames']['from']:5d}f")
    print(f"total: {timing['totalSeconds']:.2f}s / {timing['totalFrames']} frames")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="en-US-GuyNeural")
    ap.add_argument("--label", default=None)
    ap.add_argument("--rate", default="-12%")
    ap.add_argument("--pitch", default="-2Hz")
    ap.add_argument("--pause", type=float, default=0.34)
    ap.add_argument("--target-wpm", type=float, default=132.0)
    ap.add_argument("--out-dir", default=os.path.join(FILM, "public", "korin", "voice"))
    args = ap.parse_args()
    args.label = args.label or args.voice
    asyncio.run(main_async(args))


if __name__ == "__main__":
    main()
