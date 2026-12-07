#!/usr/bin/env python3
"""Generate per-sentence SRT captions for the KORIN film from rendered timing."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
TIMING = os.path.join(FILM, "src", "korin", "timing.json")


def ts(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h = ms // 3_600_000
    m = (ms % 3_600_000) // 60_000
    s = (ms % 60_000) // 1000
    rest = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rest:03d}"


def main(out_path: str):
    with open(TIMING, encoding="utf-8") as fh:
        timing = json.load(fh)

    sentences = timing.get("sentences", {})
    cues = []
    for sc in timing["scenes"]:
        for line in sc["lines"]:
            start = line["start"]
            sents = sentences.get(line["id"], [])
            if sents:
                for s in sents:
                    cues.append((start + s["offset"], start + s["offset"] + s["dur"], s["text"]))
            else:
                cues.append((start, start + line["duration"], line["id"]))

    with open(out_path, "w", encoding="utf-8") as fh:
        for i, (a, b, text) in enumerate(cues, 1):
            fh.write(f"{i}\n{ts(a)} --> {ts(b)}\n{text}\n\n")

    print(f"wrote {out_path}: {len(cues)} cues, last at {ts(cues[-1][1]) if cues else '-'}")


if __name__ == "__main__":
    import sys
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(FILM, "out", "korin-film.srt"))
