#!/usr/bin/env python3
"""Merge sentence-level voice timing into src/korin/timing.json.

The film is timed from the voice, not from guesses. This takes the rendered
narration's manifest (which knows where every sentence starts inside its
clip) and publishes it next to the scene timing, so the picture can cut on
the word the narrator is actually saying.

  python scripts/sync-timing.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
MANIFEST = os.path.join(FILM, "public", "korin", "voice", "manifest.json")
TIMING = os.path.join(FILM, "src", "korin", "timing.json")
LEAD = 0.08  # silence prepended to every rendered line


def main():
    with open(MANIFEST, encoding="utf-8") as fh:
        manifest = json.load(fh)
    with open(TIMING, encoding="utf-8") as fh:
        timing = json.load(fh)

    sentences = {}
    for line in manifest.get("lines", []):
        entries = []
        for s in line.get("sentences", []):
            entries.append({
                "text": s["text"],
                "offset": round(LEAD + s["offset"], 3),
                "dur": s["dur"],
                "wpm": s["wpm"],
            })
        sentences[line["id"]] = entries
    timing["sentences"] = sentences

    with open(TIMING, "w", encoding="utf-8") as fh:
        json.dump(timing, fh, indent=2)

    for lid, entries in sentences.items():
        for e in entries:
            print(f"{lid} +{e['offset']:6.2f}s  {e['wpm']:6.1f} wpm  {e['text'][:56]}")


if __name__ == "__main__":
    main()
