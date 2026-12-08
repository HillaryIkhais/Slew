# SLEW — Evidence Package

Submission deadline: **December 8, 10:00pm WAT (Solana)**. Track: Solana main track ($50,000 prize pool).

## Captured artifacts

| Artifact | What it shows | Status |
| --- | --- | --- |
| `demo/slew-product-demo.mp4` (2:03) | Real UI driven by Playwright against live Phoenix public data. 6 scenes, 6/6 DOM assertions passed. | Captured |
| `demo/slew-product-demo-verify.png` | Contact sheet of the recorded take | Captured |
| `demo/slew-film.mp4` (3:02) | Remotion story film built from the same recorded books and audit | Rendered, frames OCR-checked |
| `demo/exitability-audit.json` / `.md` | Market-wide audit recorded 6 Dec 2026, 19:29 UTC: 10 of 41 measurable markets would not fully fill under IOC all-or-none execution; $500,000 of standard positions remain exposed | Recorded |
| `film/public/data/books.json`, `film-facts.json` | Live book snapshots (with Solana slots) used by the film | Recorded |
| `demo/slew-demo.json` | Re-runnable demo script (`scripts/build-video.sh`) | Passing |

### Story film — narration + music (shipped `demo/slew-film.mp4`, ~3:02, ~182s, 1920×1080, h264+aac)

* **Voice:** local Kokoro-82M `am_michael`, rendered sentence by sentence at
  **0.78×** with **0.30 s** pauses between sentences; shortened lines; scene
  clock derived from rendered clip lengths, not guessed reading speeds.
  Source: `film/scripts/slew-voice.py`; clips `film/public/voice/*.wav`
  (12); `film/src/slew-voice.json`; `film/narration.json`.
* **Claims checked in-frame:** corrective order labelled
  `PROPOSAL — NOT SIGNED, NOT SENT`; recorded live data; no fill, no payment,
  no real position claimed.
* **Music:** Mixkit "Tech House vibes", 122 BPM, `film/public/soundtrack.mp3`,
  ducked **under** the voice (in-film `MUSIC_VOLUME = 0.1`; shipped mix
  music bed under narration + fades, voice-led); sound cues one per event.
* **Measured on the shipped file** (ffmpeg `volumedetect`, shipped cut
  remuxed −0.7 dB): whole-file mean **−27.7 dB**, max **−2.2 dB** (no
  clipping); voice window mean **−25.3 dB**; music-only **−45.5 dB**; voice
  reads ~20 dB over bed; `MUSIC_VOLUME` reduced 0.1 → **0.04**; rendered
  narration pace ~**140 wpm** (scene clock retimed to rendered voice; key
  reveals + pauses; full stops audible).
* **Render:** `npx remotion render Master` (SLEW `film/`) + pace/level checks;
  frames OCR-checked. Voiceover redesign deliverables per project:
  `voiceover-script.md`, `voiceover-script-annotated.md`,
  `voiceover-pronunciation.md`, `voiceover.ssml`, `voiceover.wav`,
  `voiceover-test-18s.wav`, `voiceover-report.md`. KORIN renders are a
  separate composition and are not affected.

## Core question demonstration

- [ ] Real Phoenix trader account connected — **not done.** No trader session is available; the UI says so and the position is entered manually.
- [x] Live order book read from Phoenix public REST API, with slot and source URL
- [x] Stop-loss simulated against available liquidity within the slippage cap
- [x] Executable quantity calculated
- [x] Residual exposure shown (position that would remain exposed)
- [x] Liquidation price/distance shown, labelled as a SLEW estimate
- [x] Corrective reduce-only order built for the unsafe remainder
- [ ] Trader reviews and signs the corrective order — **not done.** The order is labelled `PROPOSAL — NOT SIGNED, NOT SENT`.
- [ ] Fill reconciled and proof record produced — **not done.** No order is sent, so there is no fill to reconcile.

## Exitability Report screen

- [x] Position size, executable size, residual size displayed
- [x] Coverage percentage (executable ÷ position)
- [x] Order-book waterfall and exit-depth canvas
- [x] Liquidation price and distance displayed
- [x] Coverage classification: FULL EXIT / NO EXIT (IOC all-or-none)

## Stop coverage monitoring

- [x] Coverage snapshot recorded per loaded book
- [x] Deterioration detection implemented in `src/stop-coverage-monitor.js`
- [x] Alert/toast on deterioration
- [ ] Long-running deterioration captured on video — not claimed

## Real vs simulated

- [x] Simulated fill estimates labelled as estimates
- [x] No actual fills are presented, because nothing is signed or sent
- [x] No claim that a snapshot guarantees future execution

## Code files for evidence

- `src/margin.js` — liquidation price, PnL, margin, distance-to-liq
- `src/orderbook.js` — slippage-capped market sell/buy simulation
- `src/exitability.js` — stop-loss exitability analysis + corrective orders
- `src/exitability-report.js` — Exitability Report generation
- `src/liquidity-waterfall.js` — order book waterfall visualization
- `src/stop-coverage-monitor.js` — continuous coverage monitoring
- `src/phoenix-client.js` — Phoenix API adapter (live)
- `src/order.js` — reduce-only order builder + Rise SDK skeleton
- `src/reconcile.js` — fill reconciliation + proof record

## Tests

`npm test` — 9 tests passing. `npm run build` — passes.

## Visual/functional QC performed

- Desktop (1600×900) and mobile (390×844) screenshots captured from the running app.
- Programmatic layout QC: no failed requests; no page-level horizontal overflow after wrapping the audit table in `.table-scroll`.
- Exported film frames extracted and OCR-checked (coverage numbers, slot labels, proposal size, endcard). This caught and fixed a proposal-size error in the film.
- Demo scripts rehearsed before recording; assertions gate every recorded take.
- No human eye-pass review has been performed.

## Registration requirements (Solana)

- [ ] Public GitHub repo URL with the final videos committed
- [ ] Phoenix mainnet integration with a live trader account — blocked on a trader session
- [ ] Rise SDK integration for order signing — skeleton only, not wired
- [ ] Submission form completed

## Important notes

- Do NOT bolt on PREDICT just for the $1,000 bounty — SLEW belongs in the $50,000 main competition.
- Tetherline is the main competitor (execution guard for AI agents) — SLEW's differentiator is protecting human traders' existing stop-losses.
- The main open risk is still a real eligible Phoenix trader demonstrating the workflow. Do not fabricate one.
