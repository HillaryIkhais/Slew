# SLEW — voiceover script (annotated)

Scene-by-scene timing map. Start/end, what's on screen, narration, delivery, pauses, emphasis.

Total ~182.1 s @ 30fps. Pauses: sentences ~300 ms; transitions/key reveals ~450 ms; commas natural inside sentences.

## alarm  [0.0s → 11.3s | scene 11.3s; voice 0.5→10.2]
- **On screen:** A stop triggers on a leveraged perp; chart crossing; heading 'Your stop triggered. The position is still open.'
- **Narration:** Leveraged perps can move violently. You attach a stop. It triggers. But triggered doesn't always mean your position is closed.
- **Delivery:** Warm, urgent but calm. Short sentences. Rise on 'triggered.' Contrast. No panic.
- **Emphasis:** triggered, closed
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## stair  [11.3s → 22.2s | scene 10.8s; voice 11.8→21.6]
- **On screen:** Real recorded Phoenix L2 ladder; every price + liquidity level; real market; source tag.
- **Narration:** On Phoenix, your stop needs enough liquidity inside its slippage band. If it can't fill in full, Phoenix says immediate or cancel. Nothing fills.
- **Delivery:** Measured. Let 'every level' + liquidity land. Real + concrete.
- **Emphasis:** Phoenix, slippage band, immediate or cancel, nothing fills
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## gap  [22.2s → 38.9s | scene 16.7s; voice 22.6→38.3]
- **On screen:** METADAO recorded book; X% inside band (not enough to fill in full); Y% UNCOVERED; contracts; scattered; liquidation.
- **Narration:** On this real METADAO stop, coverage inside the band is only five point five percent. The order can't fill in full. The full position would stay exposed. And exposure to liquidation isn't something you want discovering after the trigger.
- **Delivery:** Serious. Slow on numbers. Pause before 'full position would stay exposed.' Key reveal.
- **Emphasis:** five point five percent, nothing fills, full position, liquidation
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## mechanism  [38.9s → 54.6s | scene 15.8s; voice 39.3→53.5]
- **On screen:** Depth ladder inside slippage band; trigger; steps; levels in band; size below; avg fill; 'SLEW walks the live book inside your slippage band.'
- **Narration:** That's why we built SLEW. It checks the live Phoenix order book against your actual size, trigger, and slippage. No spreadsheet. No guessing. Just whether your stop would really close.
- **Delivery:** Product reveal — confident. Introduce SLEW. Warm confidence. Slightly slower.
- **Emphasis:** SLEW, live Phoenix order book, actual size, slippage
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## action  [54.6s → 65.4s | scene 10.8s; voice 55.1→65.0]
- **On screen:** Depth render; heading 'One position. One band. One live book.'; live product; no credentials/signing.
- **Narration:** You bring one position and one execution constraint. SLEW reads one live Phoenix book, walks the bids inside your slippage floor, and returns a straight answer.
- **Delivery:** Plain-spoken. Conversational. One idea per clause.
- **Emphasis:** one position, one execution constraint, straight answer
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## verdict  [65.4s → 81.2s | scene 15.7s; voice 65.9→80.3]
- **On screen:** NOTHING FILLS badge; 94.5% no book under it; coverage not 100%; under IOC nothing would fill; boundary; exposed; contracts.
- **Narration:** The result for this stop. Ninety-four point five percent has no book under it. Only five point five percent can exit inside the band. Coverage isn't one hundred. Under IOC, nothing would fill.
- **Delivery:** Confident + concrete. Slow on percentages. Pause before verdict. Calm proof.
- **Emphasis:** ninety-four point five percent, five point five percent, nothing would fill
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## contrast  [81.2s → 98.8s | scene 17.7s; voice 81.6→98.4]
- **On screen:** Side-by-side BTC (deep, full) vs METADAO (thin); same trigger + size + 1% band; $50,000; only depth changed; Solana slots.
- **Narration:** One triggered stop. Same size. Same one percent band. BTC can absorb it. METADAO can barely absorb anything. The market didn't change your stop. Only the depth changed.
- **Delivery:** Comparison cadence. Short. Build contrast. 'Only the depth changed.' land.
- **Emphasis:** BTC, METADAO, only the depth changed
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## audit  [98.8s → 119.5s | scene 20.7s; voice 99.3→119.1]
- **On screen:** Market-wide audit; 24.4% wouldn't fully fill; $500K; counts full/partial/none; markets; $50k + 1%; recorded run; bad pick or systemic?
- **Narration:** One bad pick doesn't prove the problem. We checked every Phoenix market we could measure. Twenty-four point four percent wouldn't fully fill. Five hundred thousand dollars would remain exposed. Fifty thousand dollar test. One percent band. Real slots.
- **Delivery:** Founder-style proof. Build momentum. Concrete.
- **Emphasis:** twenty-four point four percent, five hundred thousand dollars, every Phoenix market
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## ledger  [119.5s → 136.6s | scene 17.1s; voice 120.0→136.1]
- **On screen:** Table: every measurable market, same method; 41 with books of 56; reproducible; Phoenix public REST; no signed orders.
- **Narration:** Every measurable market gets measured the same way. Forty-one markets with books, out of fifty-six checked. No invented fills. No fake signatures. Just Phoenix public data, reproducible.
- **Delivery:** Reassurance. Transparent. Honest + firm.
- **Emphasis:** no invented fills, no fake signatures, reproducible
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## proposal  [136.6s → 154.9s | scene 18.3s; voice 137.0→154.5]
- **On screen:** Corrective order payload: METADAO SELL size=exposed type reduce_only; reason; stamp PROPOSAL — NOT SIGNED, NOT SENT; 'SLEW shows the order you would need.'
- **Narration:** SLEW doesn't place the trade. It shows the corrective order you would need. Reduce only. Built around what your stop couldn't close. Proposal, not signed. Proposal, not sent. You stay in control.
- **Delivery:** Careful + honest. Deliberate pauses around PROPOSAL NOT SIGNED / NOT SENT. 'You stay in control.'
- **Emphasis:** reduce only, not signed, not sent, you stay in control
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## payoff  [154.9s → 169.1s | scene 14.2s; voice 155.3→168.7]
- **On screen:** Ghost instrument; lines: triggered stop can still leave trader exposed / SLEW doesn't tell you where stop is / it tells you if market can actually fill it.
- **Narration:** The point isn't a fancier stop. It's knowing whether your exit is real before you need it. A triggered stop can still leave you exposed. SLEW shows you whether the market can fill it. And what to do about it.
- **Delivery:** Restate value. Memorable. Build to close. Confident warmth.
- **Emphasis:** knowing whether your exit is real, triggered stop, whether the market can fill it
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.

## endcard  [169.1s → 182.1s | scene 13.0s; voice 169.6→181.6]
- **On screen:** SLEW wordmark + GitHub; 24.4%; $500K; 41; 56; Phoenix REST; no creds; no signed orders; reproducible; auditable perps; recorded run.
- **Narration:** SLEW. Built on Solana. Reading Phoenix. Stop losses don't always close. Know before you need it. Open source.
- **Delivery:** Ecosystem + close. Solana + Phoenix roles. Clear final statement. Open source.
- **Emphasis:** SLEW, Solana, Phoenix, stop losses don't always close
- **Pauses:** after sentences ~300 ms; before/after key point ~450 ms; scene pad ~0.45s in + trailing silence.
