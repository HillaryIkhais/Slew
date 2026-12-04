/**
 * tests/margin.test.js — Unit tests for src/margin.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  liquidationPrice,
  unrealizedPnL,
  positionNotional,
  marginRequired,
  distanceToLiquidationPct,
  reductionNeededToSafety,
  exposureUnderShock,
  accountExposureUnderShock,
} from '../src/margin.js'

const longPos = {
  symbol: 'ANT-PERP',
  side: 'long',
  size: 1000,
  entryPrice: 91.20,
  markPrice: 91.20,
  collateral: 10000,
  maintenanceMarginRate: 0.05,
  initialMarginRate: 0.10,
}

const shortPos = {
  symbol: 'TSLA-PERP',
  side: 'short',
  size: 500,
  entryPrice: 250.00,
  markPrice: 250.00,
  collateral: 15000,
  maintenanceMarginRate: 0.05,
  initialMarginRate: 0.10,
}

// ---------------------------------------------------------------------------
// liquidationPrice
// ---------------------------------------------------------------------------

assert.ok(liquidationPrice(longPos) !== null, 'long position has a liquidation price')
assert.ok(liquidationPrice(shortPos) !== null, 'short position has a liquidation price')

// Long: liq should be below entry price
const longLiq = liquidationPrice(longPos)
assert.ok(longLiq < longPos.entryPrice, 'long liq price below entry')
// Short: liq should be above entry price
const shortLiq = liquidationPrice(shortPos)
assert.ok(shortLiq > shortPos.entryPrice, 'short liq price above entry')

// Null for invalid input
assert.strictEqual(liquidationPrice(null), null)
assert.strictEqual(liquidationPrice({ size: 0 }), null)
assert.strictEqual(liquidationPrice({ entryPrice: 0 }), null)

// ---------------------------------------------------------------------------
// unrealizedPnL
// ---------------------------------------------------------------------------

assert.strictEqual(unrealizedPnL(longPos, 91.20), 0, 'no PnL at entry price')
assert.strictEqual(
  unrealizedPnL(longPos, 100.00),
  1000 * (100 - 91.20),
  'long profit when price rises'
)
assert.strictEqual(
  unrealizedPnL(longPos, 80.00),
  1000 * (80 - 91.20),
  'long loss when price falls'
)
assert.strictEqual(
  unrealizedPnL(shortPos, 240.00),
  -500 * (240 - 250),
  'short profit when price falls'
)

// ---------------------------------------------------------------------------
// positionNotional
// ---------------------------------------------------------------------------

assert.strictEqual(positionNotional(longPos), 1000 * 91.20, 'notional = size * mark')
assert.strictEqual(positionNotional(null), 0, 'null position -> 0')

// ---------------------------------------------------------------------------
// marginRequired
// ---------------------------------------------------------------------------

assert.strictEqual(
  marginRequired(longPos),
  1000 * 91.20 * 0.10,
  'margin = notional * initial margin rate'
)

// ---------------------------------------------------------------------------
// distanceToLiquidationPct
// ---------------------------------------------------------------------------

const dist = distanceToLiquidationPct(longPos)
assert.ok(dist !== null, 'distance to liq is not null')
assert.ok(dist > 0 && dist < 1, 'distance is a sane fraction')

assert.strictEqual(distanceToLiquidationPct(null), null, 'null -> null')

// ---------------------------------------------------------------------------
// reductionNeededToSafety
// ---------------------------------------------------------------------------

// Long position at 91.20, target price 85.00 (below current liq -> need to reduce)
const redLong = reductionNeededToSafety(longPos, 85.00)
assert.ok(redLong.feasible, 'long reduction feasible')
assert.ok(redLong.reduceBy >= 0, 'reduceBy non-negative')
assert.ok(redLong.remainingSize <= longPos.size, 'remaining <= original')
if (redLong.reduceBy > 0) {
  // After reduction, new liq should be at or below target
  assert.ok(redLong.newLiquidationPrice <= 85.00 || redLong.newLiquidationPrice === null, 'new liq below target')
}

// Short position at 250.00, target price 270.00 (above current liq -> need to reduce)
const redShort = reductionNeededToSafety(shortPos, 270.00)
assert.ok(redShort.feasible, 'short reduction feasible')
assert.ok(redShort.reduceBy >= 0, 'reduceBy non-negative')

// Already safe — target above current liq price (long is safe if liq < target)
const alreadySafe = reductionNeededToSafety(longPos, 90.00)
assert.strictEqual(alreadySafe.reduceBy, 0, 'already safe -> no reduction')
assert.strictEqual(alreadySafe.reason, 'already safe', 'reason is already safe')

// ---------------------------------------------------------------------------
// exposureUnderShock
// ---------------------------------------------------------------------------

const account = {
  totalCollateral: 10000,
  availableMargin: 6000,
  marginUsed: 4000,
  positions: [longPos],
  openOrders: [],
}

const shocks = exposureUnderShock(account, -0.10)
assert.strictEqual(shocks.length, 1, 'one position -> one shock result')
assert.ok(shocks[0].shockedPrice < longPos.markPrice, 'price shocked downward')
assert.ok(shocks[0].unrealizedPnL < 0, 'downward shock = loss for long')

// ---------------------------------------------------------------------------
// accountExposureUnderShock
// ---------------------------------------------------------------------------

const acctExp = accountExposureUnderShock(account, -0.20)
assert.ok(acctExp.totalPnL < 0, 'large downward shock = total loss')
assert.strictEqual(typeof acctExp.anyLiquidation, 'boolean', 'anyLiquidation is boolean')
assert.ok(Array.isArray(acctExp.positions), 'positions is array')

console.log('margin.test.js: all assertions passed')
