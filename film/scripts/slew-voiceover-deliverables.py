#!/usr/bin/env python3
"""Generate SLEW voiceover deliverables per the voiceover redesign brief."""
import json
import os
import re

import numpy as np
import soundfile as sf

FILM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(FILM)

voice = json.load(open(os.path.join(FILM, "src", "slew-voice.json")))
dump = json.load(open(os.path.join(FILM, "out", "timing-dump.json")))
fps = dump["fps"]
total = dump["total"] / fps
scenes = dump["scenes"]
clips = voice["clips"]
say = {l["scene"]: l["text"] for l in json.load(open(os.path.join(FILM, "narration.json")))["lines"]}

SCREEN = {
    "alarm": "A stop triggers on a leveraged perp; chart crossing; heading 'Your stop triggered. The position is still open.'",
    "stair": "Real recorded Phoenix L2 ladder; every price + liquidity level; real market; source tag.",
    "gap": "METADAO recorded book; X% inside band (not enough to fill in full); Y% UNCOVERED; contracts; scattered; liquidation.",
    "mechanism": "Depth ladder inside slippage band; trigger; steps; levels in band; size below; avg fill; 'SLEW walks the live book inside your slippage band.'",
    "action": "Depth render; heading 'One position. One band. One live book.'; live product; no credentials/signing.",
    "verdict": "NOTHING FILLS badge; 94.5% no book under it; coverage not 100%; under IOC nothing would fill; boundary; exposed; contracts.",
    "contrast": "Side-by-side BTC (deep, full) vs METADAO (thin); same trigger + size + 1% band; $50,000; only depth changed; Solana slots.",
    "audit": "Market-wide audit; 24.4% wouldn't fully fill; $500K; counts full/partial/none; markets; $50k + 1%; recorded run; bad pick or systemic?",
    "ledger": "Table: every measurable market, same method; 41 with books of 56; reproducible; Phoenix public REST; no signed orders.",
    "proposal": "Corrective order payload: METADAO SELL size=exposed type reduce_only; reason; stamp PROPOSAL — NOT SIGNED, NOT SENT; 'SLEW shows the order you would need.'",
    "payoff": "Ghost instrument; lines: triggered stop can still leave trader exposed / SLEW doesn't tell you where stop is / it tells you if market can actually fill it.",
    "endcard": "SLEW wordmark + GitHub; 24.4%; $500K; 41; 56; Phoenix REST; no creds; no signed orders; reproducible; auditable perps; recorded run.",
}

DELIVERY = {
    "alarm": "Warm, urgent but calm. Short sentences. Rise on 'triggered.' Contrast. No panic.",
    "stair": "Measured. Let 'every level' + liquidity land. Real + concrete.",
    "gap": "Serious. Slow on numbers. Pause before 'full position would stay exposed.' Key reveal.",
    "mechanism": "Product reveal — confident. Introduce SLEW. Warm confidence. Slightly slower.",
    "action": "Plain-spoken. Conversational. One idea per clause.",
    "verdict": "Confident + concrete. Slow on percentages. Pause before verdict. Calm proof.",
    "contrast": "Comparison cadence. Short. Build contrast. 'Only the depth changed.' land.",
    "audit": "Founder-style proof. Build momentum. Concrete.",
    "ledger": "Reassurance. Transparent. Honest + firm.",
    "proposal": "Careful + honest. Deliberate pauses around PROPOSAL NOT SIGNED / NOT SENT. 'You stay in control.'",
    "payoff": "Restate value. Memorable. Build to close. Confident warmth.",
    "endcard": "Ecosystem + close. Solana + Phoenix roles. Clear final statement. Open source.",
}

EMPHASIS = {
    "alarm": ["triggered", "closed"],
    "stair": ["Phoenix", "slippage band", "immediate or cancel", "nothing fills"],
    "gap": ["five point five percent", "nothing fills", "full position", "liquidation"],
    "mechanism": ["SLEW", "live Phoenix order book", "actual size", "slippage"],
    "action": ["one position", "one execution constraint", "straight answer"],
    "verdict": ["ninety-four point five percent", "five point five percent", "nothing would fill"],
    "contrast": ["BTC", "METADAO", "only the depth changed"],
    "audit": ["twenty-four point four percent", "five hundred thousand dollars", "every Phoenix market"],
    "ledger": ["no invented fills", "no fake signatures", "reproducible"],
    "proposal": ["reduce only", "not signed", "not sent", "you stay in control"],
    "payoff": ["knowing whether your exit is real", "triggered stop", "whether the market can fill it"],
    "endcard": ["SLEW", "Solana", "Phoenix", "stop losses don't always close"],
}

order = [c["scene"] for c in clips]

# ---- voiceover-script.md
md = [
    "# SLEW — voiceover script",
    "",
    "Founder/product-presenter voice. ~145 wpm. Conversational. Scene-matched. No invented claims.",
    "",
    f"Rendered length ~{round(total,1)} s. Voice: Kokoro `am_michael`. Scenes re-timed from rendered clips.",
    "",
    "**Narrative arc:** Market → Problem → Solution → Proof → Host ecosystem → Outcome.",
    "",
]
for name in order:
    md.append(f"## {name}\n\n{say[name]}\n")
md.append("## Strategic silence\n\nSilence inside scenes after key verdict/proof/proposal reveals; scene pads; not continuous narration.")
md.append(
    "\n## Accuracy notes\n\n"
    "- Phoenix stop-losses are IOC (Immediate or Cancel); full fill inside slippage or nothing fills. NO partial-fill claims.\n"
    "- SLEW shows a corrective reduce-only *proposal*; it does not place orders, sign, or auto-execute.\n"
    "- No invented fills/signatures/on-chain tx; recorded Phoenix public data + Solana slots; proposal unsigned/unsent.\n"
    "- Concrete numbers checked against rendered scenes + recorded audit + repo truth."
)
open(os.path.join(REPO, "voiceover-script.md"), "w").write("\n".join(md))

# ---- voiceover-script-annotated.md
ann = [
    "# SLEW — voiceover script (annotated)",
    "",
    "Scene-by-scene timing map. Start/end, what's on screen, narration, delivery, pauses, emphasis.",
    "",
    f"Total ~{round(total,1)} s @ {fps}fps. Pauses: sentences ~300 ms; transitions/key reveals ~450 ms; commas natural inside sentences.",
    "",
]
for c in clips:
    name = c["scene"]
    s = scenes[name]
    start = s["start"] / fps
    end = s["end"] / fps
    ann.append(f"## {name}  [{start:.1f}s → {end:.1f}s | scene {end-start:.1f}s; voice {c['startSec']:.1f}→{c['endSec']:.1f}]")
    ann.append(f"- **On screen:** {SCREEN[name]}")
    ann.append(f"- **Narration:** {say[name]}")
    ann.append(f"- **Delivery:** {DELIVERY[name]}")
    ann.append(f"- **Emphasis:** {', '.join(EMPHASIS[name])}")
    ann.append("- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.")
    ann.append("")
open(os.path.join(REPO, "voiceover-script-annotated.md"), "w").write("\n".join(ann))

# ---- voiceover-pronunciation.md
pron = """# SLEW — pronunciation dictionary

| Term | Pronunciation |
| --- | --- |
| **SLEW** | `/sluː/` — one syllable; rhymes with **"blue"** (not an acronym) |
| **Solana** | `soh-LAH-nuh` |
| **Phoenix** | `FEE-niks` |
| **Perpetuals** (perps) | `per-PETCH-oo-uls`; short `PERPS` = `purps` |
| **Liquidity** | `lih-KWID-uh-tee` |
| **Order book** | `ORD-er book`, connected |
| **Available market liquidity** | one connected phrase |
| **Slippage** | `SLIP-ij`; slippage band / floor / cap |
| **IOC** | `I-O-C`; **Immediate-or-Cancel** |
| **FOK** | `F-O-K`; **Fill-or-Kill** — contrast only; not claimed |
| **Reduce-only** | `rih-DOOS ohn-lee`; rendered `reduce_only` |
| **Order type** | `ORD-er type` |
| **Trigger** | `TRIG-er`; trigger price, stop trigger |
| **Stop-loss** | `STOP-los`; stop order |
| **Cancelled / canceled** | US `canceled` `KAN-suld`; video says `nothing fills` |
| **Coverage** | `KUV-er-ij`; executable ÷ position |
| **Exposed** | `ik-SPOHZD`; residual exposure |
| **Liquidation** | `lih-kwih-DAY-shun` |
| **Mark** | mark price |
| **METADAO** | check ticker; rendered `METADAO`; verify pronunciation |
| **BTC** | `B-T-C`; Bitcoin |
| **Reproducible** | `ree-PROD-oo-suh-bul` |
| **Onchain / on-chain** | `ON-chayn` |
| **Phoenix perp** | `FEE-niks PURP` |

## Numbers (rendered + recorded truth)

- Five point five percent — inside-band coverage (METADAO `coverage`).
- Ninety-four point five percent — no book; UNCOVERED.
- Twenty-four point four percent — `pctWouldNotFullyFill` + `pctNoFillAtAll`.
- Five hundred thousand dollars — `$500K`.
- Fifty thousand dollar test — `$50,000`.
- One percent band — contrast / endcard `1%`; audit `1%`.
- Forty-one markets with books, out of fifty-six checked.
- `github.com/HillaryIkhais/Slew`.

## Rejected claims (not in script; no TTS invention)

- No partial-fill claim (Phoenix stops are IOC all-or-none per repo line 58; repo lines 5/25 saying partial are stale — **flag for doc cleanup**).
- No on-chain recording of fills/slippage; no auto-execution.
"""
open(os.path.join(REPO, "voiceover-pronunciation.md"), "w").write(pron)

# ---- voiceover.ssml
def ssml_line(text, emphasis):
    out = text
    for ph in emphasis:
        m = re.search(re.escape(ph), out, re.I)
        if m:
            out = out[: m.start()] + '<emphasis level="moderate">' + m.group(0) + "</emphasis>" + out[m.end():]
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", out) if s.strip()]
    return "<break time=\"300ms\"/>".join(sents)


parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">',
    '<voice name="am_michael">',
]
for name in order:
    parts.append(f"<!-- scene: {name} -->")
    parts.append(f"<p>{ssml_line(say[name], EMPHASIS[name])}</p>")
    parts.append('<break time="450ms"/>')
parts.append("</voice>")
parts.append("</speak>")
open(os.path.join(REPO, "voiceover.ssml"), "w").write("\n".join(parts))

# ---- pure voiceover.wav
sr = 24000
out = np.zeros(int(total * sr) + sr, dtype=np.float32)
for c in clips:
    name = c["scene"]
    wav, s2 = sf.read(os.path.join(FILM, "public", "voice", f"{name}.wav"), dtype="float32")
    if s2 != sr:
        wav = np.interp(
            np.linspace(0, len(wav) - 1, int(len(wav) * sr / s2)), np.arange(len(wav)), wav
        ).astype(np.float32)
    pos = int(c["startSec"] * sr)
    end = min(len(out), pos + len(wav))
    out[pos:end] += wav[: end - pos]
peak = float(np.max(np.abs(out))) or 1.0
if peak > 0.95:
    out *= 0.95 / peak
sf.write(os.path.join(REPO, "voiceover.wav"), out, sr)
sf.write(os.path.join(REPO, "voiceover-test-18s.wav"), out[: 18 * sr], sr)

print("wrote SLEW deliverables to", REPO)
