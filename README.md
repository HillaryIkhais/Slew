# GAPLINE — Phoenix stop-loss exitability guard

**Hackathon:** Solana / Phoenix — $50,000 main prize pool ($9,900 first place)
**Build window closes:** December 8, 10:00pm WAT
**Status:** Build first (per hackathon register rank #1)
**Ranked:** #1 over AFTERSHOCK (stronger reuse, moderate execution difficulty, Phoenix-native)

## The problem

Phoenix's own documentation warns that a stop-loss submits a market order with a slippage limit (10% by default). **The trigger price is not a guaranteed execution price.** The order can fill differently, partially, or fail to fill entirely — leaving the trader exposed to liquidation even though their stop "triggered."

## The core question GAPLINE answers

**"If my stop-loss triggers right now, will I actually get out before liquidation?"**

Not by comparing two prices. By evaluating execution conditions against the live order book.

## What GAPLINE does

1. **Connects** to a Phoenix trader account — reads positions, collateral, margin, open orders, and stop-loss conditions.
2. **Reads the live order book** — bids and asks with available liquidity at each price level.
3. **Simulates the stop's executable quantity** against the actual order book, accounting for its slippage cap (default 10%).
4. **Shows the trader** how much of the position would remain exposed after the stop executes, including distance to liquidation.
5. **Builds a reduce-only corrective order** for the unsafe remainder. The trader reviews and signs it.
6. **Reconciles actual fills** and produces a transaction-backed proof record of the exposure removed.
7. **Investigates previous stop executions** against liquidation events — Phoenix exposes structured stop-order, execution, trade, and liquidation events for evidence-backed history.

## Non-negotiable proof (per the register)

- One real Phoenix account
- One signed reduce-only (corrective) transaction
- One recorded exitability simulation + fill reconciliation

A read-only liquidation calculator is not enough — the product must demonstrate signed execution and fill verification.

## Why this competitive position

| Competitor | What it does | Where GAPLINE differs |
|------------|--------------|----------------------|
| [Tetherline](https://github.com/Kaikidus717/Tetherline) | On-chain risk enforcement for AI agents executing Phoenix orders | GAPLINE protects human traders' existing positions and tests whether their exits are actually executable |
| [AEGIS](https://github.com/xDi8blox/aegis-terminal) | Hedges perps with prediction-market positions | GAPLINE addresses failed execution, not another price-outcome hedge |
| [StrikePulse](https://github.com/HasanAsgap/strikepulse) | Rolling price-strike markets with Pyth resolution | GAPLINE works with actual position and order execution state |
| [PerpMetric](https://perpmetric.xyz/) | Weekend gap monitoring on Hyperliquid | GAPLINE is an actionable Phoenix exitability product, not another gap monitor |

Tetherline is serious (14 LiteSVM tests, 30 TypeScript tests) but reports no live trading on devnet and its hosted UI is still planned. The differentiation has to be **execution evidence** — signed corrective orders with reconciled fills.

## Project structure

```
gapline/
├── package.json          # Vite + @solana/web3.js
├── vite.config.js
├── index.html
├── src/
│   ├── main.js           # App orchestration + UI
│   ├── style.css
│   ├── margin.js         # Liquidation price, PnL, margin, distance-to-liq (tested)
│   ├── orderbook.js      # Order book liquidity simulation, slippage-capped exit modeling (tested)
│   ├── exitability.js    # Stop-loss exitability analysis + corrective reduce-only orders (tested)
│   ├── phoenix-client.js # Phoenix API adapter: mock + live skeleton (account, order book, stops, liquidations)
│   ├── order.js          # Reduce-only order builder + validation + Rise SDK skeleton
│   └── reconcile.js      # Fill reconciliation + price-transition recording + proof record (tested)
└── tests/
    ├── margin.test.js
    ├── orderbook.test.js
    ├── exitability.test.js
    └── reconcile.test.js
```

## Getting started

```bash
cd /Users/ikhaisoshuare/Downloads/HOBBY/gapline
npm install
npm run dev
```

Open http://localhost:5174. Default mode is **mock** (deterministic fixtures, no mainnet).

```bash
npm test        # 5 test files, all passing
npm run build   # Production build succeeds
npm run preview # Preview production build
```

## Live mainnet wiring (before submitting)

To sign real corrective reduce-only orders on Phoenix mainnet:

1. Obtain Phoenix API credentials (API key / secret).
2. Wire `PhoenixLiveClient` in `src/phoenix-client.js` to Phoenix's authenticated REST endpoints (account state, order book, stop orders, liquidation events).
3. Integrate the Rise SDK (`@phoenix/rise-sdk`) for order building and margin calculation in `src/order.js`.
4. Sign and submit reduce-only orders via the trader's wallet.
5. Switch `createPhoenixClient({ live: true })` with credentials.

Until credentials exist, the live client throws on every call — GAPLINE never silently sends fake orders to mainnet.

## Test results

```
✓ tests/margin.test.js      — liquidation price, PnL, notional, margin, distance-to-liq, reduction-to-safety
✓ tests/orderbook.test.js   — slippage-capped market sell/buy simulation, full/partial/no-fill stops
✓ tests/exitability.test.js — SAFE/PARTIAL/CRITICAL classification, corrective order generation, account rollup
✓ tests/reconcile.test.js   — price transition recording, fill reconciliation, exposure difference, proof record
```

All 5 test files pass (0 failures).

## Key constraints from the register

- **SPUR / ALIBI / VERITY** — Celo entries predating the Nov 20 build start are not eligible. GAPLINE is a fresh Solana/Phoenix build, so this doesn't apply.
- **WAIVE** — Netlify's Dec 1 new-app rule doesn't apply; GAPLINE is new for this hackathon.
- **MORPH** — Base stock finance has established competitors (Coinbase tokenized stocks, Aave Equities Hub). GAPLINE attacks a different, Phoenix-specific execution failure, not a crowded stock-backed-loan dashboard.
- **RUSE / PATCHPAY** — Binance Agent ID requires 30 distinct Agent ID addresses. GAPLINE doesn't depend on Binance distribution.
- **HUBPASS** — Conditional on Warri Tech Hub participation; not being pursued in parallel with GAPLINE.

## Decision

Per the hackathon register, GAPLINE (exitability guard) is rank #1: build first. Its main risk is getting a real eligible Phoenix trader to demonstrate the account-specific workflow and signed transaction — not the product concept. The stop-loss execution-failure framing is the stronger wedge; the original weekend-gap framing is too easy to imitate and should not be claimed as a winning advantage.