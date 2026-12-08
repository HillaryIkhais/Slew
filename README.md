# SLEW — your stop-loss can trigger without closing your position

You set a stop-loss on Phoenix expecting it to close your position when the trigger price is hit. It does not always work that way.

Phoenix submits stop-losses as Immediate-or-Cancel market orders with a slippage cap (default 10%). When the order book can't absorb the full position inside that band, the order is cancelled. Nothing fills. Your full position stays exposed to liquidation while you believe you are protected.

## Demo videos

- **Product walkthrough — 2:03.** `demo/slew-product-demo.mp4`. Playwright drives the real UI against live Phoenix public data: a thin market, a deep market, the recorded market-wide audit, and the unsigned corrective proposal. Every scene is gated by a DOM assertion; the narration is generated locally, not a synthetic market.
- **Story film — 3:02.** `demo/slew-film.mp4`. A Remotion film built from the same recorded books and audit, with the exit-depth mechanism drawn as an instrument. Source: `film/`. Narration: local neural Kokoro (`am_michael`, 0.78×, sentence-paused), music bed ducked under the voice; captions-safe on-screen `PROPOSAL — NOT SIGNED, NOT SENT`. Audio levels measured; see `EVIDENCE.md`.

Both artifacts use recorded live data with Solana slots shown. The corrective order is labelled **PROPOSAL — NOT SIGNED, NOT SENT** everywhere it appears.

## What is real, and what is not

| Real | Not done |
| --- | --- |
| Live Phoenix L2 order books, mark prices and market list from the public REST API | No Phoenix trader session, so no real position is read from a trader account |
| Exitability computed by walking the actual bids/asks inside the slippage band | No corrective order is signed or sent; no fill is claimed |
| Market-wide audit recorded from live books (`demo/exitability-audit.json`, 6 Dec 2026) | Liquidation price is a SLEW estimate, not the venue's own value |
| Corrective reduce-only order payload, shown in full | Coverage trend is only as current as the last loaded snapshot |

## What is happening today

A trader holds a leveraged perpetual position and attaches a stop-loss at 5% below entry. The stop triggers. The order book has thinned since the position was opened. With immediate-or-cancel semantics, if the market can't absorb the full size inside the slippage floor, nothing fills. The trader walks away thinking they are out; they are still holding the full position, now closer to liquidation than before.

## Who experiences this

Active Phoenix perpetuals traders — anyone holding leveraged positions who relies on stop-losses to manage downside risk. Not institutions with execution desks; individual traders watching a screen and trusting a trigger price.

## What it costs them

An unfilled or partially filled stop turns an expected, controlled exit into a much larger loss. The trader discovers the gap between "triggered" and "executed" only after the damage is done. Reviewing order books manually before every stop is set is impractical, especially across multiple positions and fast-moving markets.

## Live audit evidence

A live audit across all active Phoenix perp markets shows this is not an edge case — it is systematic:

| Outcome | Markets | Share of audited |
| --- | --- | --- |
| Stop would **fully** fill | 31 of 41 | 75.6% |
| Stop would **partially** fill | 0 of 41 | 0.0% |
| Stop would **not fill at all** | 10 of 41 | 24.4% |

**24.4% of audited markets could not absorb a $50,000 long exit inside a 10.0% slippage band.** Across all audited markets, $500,000 of that standard position would have remained exposed when the stop fired.

Worst offenders (fill ratio / unfilled at stop):
- **BP** — 0.0% fill — $50,000 exposed
- **SKR** — 0.0% fill — $50,000 exposed
- **PEARL** — 0.0% fill — $50,000 exposed
- **DRV** — 100.0% fill — $0 exposed
- **CHIP** — 100.0% fill — $0 exposed

Full audit: `demo/exitability-audit.md`. Reproduce with `node scripts/run-audit.mjs --notional 50000 --slippage 0.10`.

## What SLEW changes

SLEW calculates how much of a position can actually exit through the live Phoenix order book under the stop's execution constraints. Phoenix stop-losses are submitted as IOC (Immediate or Cancel) orders: if the full position cannot execute within the slippage band, the entire order is cancelled and nothing fills. SLEW walks the real book, applies the slippage cap, and shows exactly whether your stop would execute in full or not at all — before the stop is ever needed.

The mechanism is one number: coverage. 100% means the stop can close the whole position inside the slippage band. Anything less means the stop won't execute at all — your position stays fully exposed.

## Why Phoenix and Solana

Phoenix is the trading venue and the source of execution liquidity. Its order book — not an external price feed — determines whether a stop can be filled. Solana provides the account state and transaction layer for the real position and any corrective order that follows. Removing either one changes nothing about the product; the order book and the onchain account are the solution, not decoration.

## How the user experiences it

1. Open SLEW and pick a Phoenix market (live market data loads from Phoenix's public API — no wallet required).
2. Enter your position: side, size, entry price, stop trigger, slippage cap.
3. SLEW reads the live order book and shows whether your stop would fully execute inside the slippage band — or whether nothing would fill at all.
4. If coverage is below 100%, SLEW builds a reduce-only corrective order for the full position. You review it — SLEW never signs or submits anything on your behalf.
5. Watch the coverage trend as the book changes. A stop that was safe when configured can deteriorate to no-fill while you hold the position.

## What you can verify

Every snapshot carries its Solana slot and source URL, pulled directly from `https://perp-api.phoenix.trade/v1/view/orderbook/{symbol}`. The coverage calculation is reproducible: walk the bids, apply the slippage floor, sum executable size. The corrective order payload is shown in full before any signature. SLEW does not fabricate fills, signatures, or transaction hashes.

## How to use it

Run locally:

```bash
npm install
npm run dev
```

Open http://localhost:5173. Select a market, enter your position and stop, and load the live book. No wallet connection is required to read the market data and see the exitability verdict.
