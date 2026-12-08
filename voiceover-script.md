# SLEW — voiceover script

Founder/product-presenter voice. ~145 wpm. Conversational. Scene-matched. No invented claims.

Rendered length ~182.1 s. Voice: Kokoro `am_michael`. Scenes re-timed from rendered clips.

**Narrative arc:** Market → Problem → Solution → Proof → Host ecosystem → Outcome.

## alarm

Leveraged perps can move violently. You attach a stop. It triggers. But triggered doesn't always mean your position is closed.

## stair

On Phoenix, your stop needs enough liquidity inside its slippage band. If it can't fill in full, Phoenix says immediate or cancel. Nothing fills.

## gap

On this real METADAO stop, coverage inside the band is only five point five percent. The order can't fill in full. The full position would stay exposed. And exposure to liquidation isn't something you want discovering after the trigger.

## mechanism

That's why we built SLEW. It checks the live Phoenix order book against your actual size, trigger, and slippage. No spreadsheet. No guessing. Just whether your stop would really close.

## action

You bring one position and one execution constraint. SLEW reads one live Phoenix book, walks the bids inside your slippage floor, and returns a straight answer.

## verdict

The result for this stop. Ninety-four point five percent has no book under it. Only five point five percent can exit inside the band. Coverage isn't one hundred. Under IOC, nothing would fill.

## contrast

One triggered stop. Same size. Same one percent band. BTC can absorb it. METADAO can barely absorb anything. The market didn't change your stop. Only the depth changed.

## audit

One bad pick doesn't prove the problem. We checked every Phoenix market we could measure. Twenty-four point four percent wouldn't fully fill. Five hundred thousand dollars would remain exposed. Fifty thousand dollar test. One percent band. Real slots.

## ledger

Every measurable market gets measured the same way. Forty-one markets with books, out of fifty-six checked. No invented fills. No fake signatures. Just Phoenix public data, reproducible.

## proposal

SLEW doesn't place the trade. It shows the corrective order you would need. Reduce only. Built around what your stop couldn't close. Proposal, not signed. Proposal, not sent. You stay in control.

## payoff

The point isn't a fancier stop. It's knowing whether your exit is real before you need it. A triggered stop can still leave you exposed. SLEW shows you whether the market can fill it. And what to do about it.

## endcard

SLEW. Built on Solana. Reading Phoenix. Stop losses don't always close. Know before you need it. Open source.

## Strategic silence

Silence inside scenes after key verdict/proof/proposal reveals; scene pads; not continuous narration.

## Accuracy notes

- Phoenix stop-losses are IOC (Immediate or Cancel); full fill inside slippage or nothing fills. NO partial-fill claims.
- SLEW shows a corrective reduce-only *proposal*; it does not place orders, sign, or auto-execute.
- No invented fills/signatures/on-chain tx; recorded Phoenix public data + Solana slots; proposal unsigned/unsent.
- Concrete numbers checked against rendered scenes + recorded audit + repo truth.