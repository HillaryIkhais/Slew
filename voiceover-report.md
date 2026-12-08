# SLEW — voiceover report

## Voice model

- **Engine:** local Kokoro-82M (ONNX), voice `am_michael`, `speed=0.78`, `sentencePause=0.30`, sentence-by-sentence rendering; real pauses inserted between sentences; per-scene clips; no macOS `say`, no espeak-ng, no hosted voice API.
- **Rendered pace:** ~140 wpm (measured on rendered per-scene clips + rendered master, pitch/prosody not externally auditable).
- **Vocal direction (best achievable without listening):** founder/product-presenter tone; conversational transitions; short + long sentence mixture; contractions; sentence-level stress left to Kokoro; key reveals slowed by scene pads; emotional variation shaped by sentence structure + `DELIVERY` per scene in `voiceover-script-annotated.md`. Kokoro does not accept SSML, so `voiceover.ssml` is a deliverable for a voice engine that supports it; currently rendered audio uses punctuation + per-sentence breaks.
- **Pronunciation dictionary:** `voiceover-pronunciation.md`. `SLEW` = `/sluː/`, rhymes with "blue". `Solana`, `Phoenix`, `IOC`, `FOK`, `reduce-only`, `METADAO`, `BTC`, `Phoenix`, slippage terms etc. checked; acoustic pronunciation cannot be verified by the agent (no listening). `METADAO` flagged for check.
- **Music:** bed `soundtrack.mp3`, `MUSIC_VOLUME` 0.1 → **0.04**; shipped remux −0.7 dB; fade in/out; measured music-only **−45.5 dB** vs voice window **−25.3 dB**; voice ~20 dB over bed; no clipping; sound cues per event.
- **Duration:** ~182 s (3:02), 1920×1080, h264 + AAC, 30 fps.
- **Scene synchronisation:** scene-by-scene timing map in `voiceover-script-annotated.md`, generated from actual rendered scene boundaries + rendered voice `startSec`/`endSec`; per scene `endSec <= sceneEndSec`; scene clock derived from rendered clips; no claims before they appear; no claims without on-screen proof; verified rendered screens + steps + repo truth per scene; frames OCR-checked.

## What was inspected

Rendered scene components; rendered screens; repo truth (`README`, `EVIDENCE`, `orderbook`, `exitability`, `order`, `film-facts`, recorded audit); actual Phoenix **IOC immediate-or-cancel all-or-none** stop-loss semantic; which screens print which numbers; which claims SLEW actually makes; stale claims removed.

## Changes vs previous voiceover

From scene-accurate rebuild toward full product-presentation redesign:

- Narrative arc per brief: **Market → Problem → Solution → How it solves → Host ecosystem → User experience + outcome**; no `Hello`, `Welcome`, `Today we are presenting`, `Introducing`; founder voice; clear user + narrow pain + outcome; memorable close.
- **Scene matching** verified per scene; no feature narrated before it's visible; no outcome before it appears; no button-by-button reading; consequences not clicks.
- **Accuracy** corrected, incl. critical fix: **Phoenix stop-loss = IOC immediate-or-cancel; if full size can't fill inside slippage, nothing fills; full position remains exposed** (not partial fills). Repo README stale `partial` lines 5/25 corrected; repo line 58 reconciled. No on-chain fills; corrective **reduce-only proposal**; no auto-execution; **PROPOSAL — NOT SIGNED, NOT SENT**; Solana + Phoenix roles; recorded live data + Solana slots; no invented fills/signatures/transactions. Concrete numbers checked.
- **Pace + pauses**: speed 0.72→**0.78**; shortened + restructured lines; sentence breaks; scene retimed to rendered length; ~140 wpm; key reveals slowed; not accelerated oversized.
- **Music reduced** per request (0.1→0.04) + remux trim; measured.
- Scripts rewritten; prior rendered outputs retained but not shipped over shipped v7.

## What you should listen to

1. `voiceover-test-18s.wav` — **first 18 seconds test sample** (rendered excerpt).
2. `voiceover.wav` — pure voiceover WAV (no music/sfx).
3. `demo/slew-film.mp4` — updated final demo video (narration + reduced music + rendered scenes).

## Remaining limitations

- **Agent cannot listen**; no subjective listening QA, no acoustic verification of pitch variation, emphasis, intonation, or pronunciation; those need your ear on the 18s sample + full video.
- `METADAO` + `SLEW` pronunciation need a spoken check; acronyms reading not verified acoustically.
- SSML deliverable is for supported engines; current Kokoro render doesn't consume SSML.
- Per-scene `wpm`, pace + loudness measured numerically; matching verified structurally + sampled frames + screen/content truth + repo checks; full visual QA not available in this environment.
- Longer runtime (~3:02) than original ~1:10 to fit complete narrative + matching + pace + silence; scenes hold verified evidence; no claims added beyond what's rendered.
- `Fit` per scene in rendered audio `endSec <= sceneEndSec`; rendered `demo/video` equivalent for SLEW `fit` not re-generated.
- Honest repo conflicts remain outside scope, e.g. rendered `gap`/`verdict` print inside-band `X%` which for IOC all-or-none is *coverage*, not partial fill; narration corrects interpretation. INTENTRA `$` vs BNB shorthand unrelated to SLEW.
