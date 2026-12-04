# GAPLINE — Evidence Package

## Submission deadline: December 8, 10:00pm WAT (Solana)

## Track: Solana main track ($50,000 prize pool)

## Evidence to capture

### 1. Core question demonstration
Record a demonstration showing:
- [ ] Real Phoenix trader account connected
- [ ] Position, margin, stop order, and live order book read
- [ ] Stop-loss simulated against available liquidity within slippage cap
- [ ] Executable quantity calculated
- [ ] Residual exposure shown (position that would remain exposed)
- [ ] Liquidation distance recalculated for residual
- [ ] Corrective reduce-only order built for the unsafe remainder
- [ ] Trader reviews and signs the corrective order
- [ ] Fill reconciled and proof record produced

### 2. Exitability Report screen
- [ ] Position size, executable size, residual size displayed
- [ ] Coverage percentage (executable ÷ position)
- [ ] Order-book waterfall visualization
- [ ] Liquidation price and distance displayed
- [ ] Coverage classification: SAFE / PARTIAL / CRITICAL

### 3. Stop coverage monitoring
- [ ] Coverage snapshot recorded at point in time
- [ ] Deterioration detected when book thins (SAFE → PARTIAL → CRITICAL)
- [ ] Alert generated when coverage deteriorates

### 4. Real fills vs simulated distinction
- [ ] Simulated fill estimates clearly labeled as estimates
- [ ] Actual fills from signed transactions distinguished
- [ ] No claim that a snapshot guarantees future execution

## Code files for evidence
- `src/margin.js` — liquidation price, PnL, margin, distance-to-liq
- `src/orderbook.js` — slippage-capped market sell/buy simulation
- `src/exitability.js` — stop-loss exitability analysis + corrective orders
- `src/exitability-report.js` — Exitability Report generation
- `src/liquidity-waterfall.js` — order book waterfall visualization
- `src/stop-coverage-monitor.js` — continuous coverage monitoring
- `src/phoenix-client.js` — Phoenix API adapter (mock + live)
- `src/order.js` — reduce-only order builder + Rise SDK skeleton
- `src/reconcile.js` — fill reconciliation + proof record

## Tests (8 suites, all passing)
```
npm test
margin.test.js        ✓
orderbook.test.js     ✓
exitability.test.js   ✓
exposure.test.js      ✓
exitability-report.test.js ✓
liquidity-waterfall.test.js ✓
stop-coverage-monitor.test.js ✓
reconcile.test.js     ✓
```

## Registration requirements (Solana)
- [ ] Public GitHub repo URL
- [ ] Phoenix mainnet integration (live trader account)
- [ ] Rise SDK integration for order signing
- [ ] Deployed program/contract (if applicable)

## Important notes
- Do NOT bolt on PREDICT just for the $1,000 bounty — GAPLINE belongs in the $50,000 main competition
- Tetherline is the main competitor (execution guard for AI agents) — GAPLINE's differentiator is protecting human traders' existing stop-losses
- The main risk is getting a real eligible Phoenix trader to demonstrate the workflow
