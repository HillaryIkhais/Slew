/**
 * tests/exitability.test.js — Unit tests for src/exitability.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  analyseExitability,
  analyseAccountExitability,
} from '../src/exitability.js'

const longPosition = {
  symbol: 'ANT-PERP',
  side: 'long',
  size: 1000,
  entryPrice: 91.20,
  markPrice: 91.20,
  collateral: 10000,
  maintenanceMarginRate: 0.05,
  initialMarginRate: 0.10,
}

const deepBook = {
  symbol: 'ANT-PERP',
  bids: [
    { price: 91.00, size: 300 },
    { price: 90.90, size: 300 },
    { price: 90.80, size: 300 },
    { price: 90.70, size: 300 },
    { price: 90.60, size: 300 },
  ],
  asks: [],
}

// ---------------------------------------------------------------------------
// analyseExitability
// ---------------------------------------------------------------------------

// Fully filled within slippage band → SAFE
const safe = analyseExitability(longPosition, deepBook, {
  triggerPrice: 90.00,
  slippageCap: 0.10,
})
assert.strictEqual(safe.riskLevel, 'SAFE', 'fully filled stop is SAFE')
assert.strictEqual(safe.fullyFilled, true, 'fully filled')
assert.strictEqual(safe.correctiveOrder, null, 'no corrective order needed')
assert.ok(safe.reason.includes('fully execute'), 'reason mentions full execution')

// No fill → CRITICAL with corrective order for full position
const thinBook = {
  symbol: 'ANT-PERP',
  bids: [{ price: 91.00, size: 200 }],
  asks: [],
}
const partial = analyseExitability(longPosition, thinBook, {
  triggerPrice: 90.00,
  slippageCap: 0.10,
})
assert.strictEqual(partial.riskLevel, 'CRITICAL', 'IOC not fully filled is CRITICAL')
assert.strictEqual(partial.executableSize, 0, 'nothing executable within band')
assert.strictEqual(partial.remainingSize, 1000, 'all remains exposed')
assert.ok(partial.correctiveOrder !== null, 'corrective order built')
assert.strictEqual(partial.correctiveOrder.type, 'reduce_only', 'corrective order is reduce_only')
assert.strictEqual(partial.correctiveOrder.side, 'sell', 'long position → sell corrective')
assert.strictEqual(partial.correctiveOrder.size, 1000, 'corrective order for full position')

// No fill at all → CRITICAL with corrective order for full position
const emptyBook = {
  symbol: 'ANT-PERP',
  bids: [],
  asks: [],
}
const critical = analyseExitability(longPosition, emptyBook, {
  triggerPrice: 90.00,
  slippageCap: 0.10,
})
assert.strictEqual(critical.riskLevel, 'CRITICAL', 'no fill is CRITICAL')
assert.strictEqual(critical.executableSize, 0, 'nothing executable')
assert.strictEqual(critical.remainingSize, 1000, 'all remains exposed')
assert.ok(critical.correctiveOrder !== null, 'corrective order built')
assert.strictEqual(critical.correctiveOrder.size, 1000, 'corrective order for full position')

// ---------------------------------------------------------------------------
// analyseAccountExitability
// ---------------------------------------------------------------------------

const positions = [longPosition]
const stops = [
  { symbol: 'ANT-PERP', side: 'long', triggerPrice: 90.00, slippageCap: 0.10 },
]

const accountResult = analyseAccountExitability(positions, deepBook, stops)
assert.strictEqual(accountResult.results.length, 1, 'one result')
assert.ok(accountResult.summary !== null, 'summary present')
assert.strictEqual(accountResult.summary.totalPositions, 1, 'one position')
assert.strictEqual(accountResult.summary.safe, 1, 'one safe')
assert.strictEqual(accountResult.summary.anyCritical, false, 'no critical')

// Critical scenario
const criticalAccount = analyseAccountExitability(positions, emptyBook, stops)
assert.strictEqual(criticalAccount.summary.critical, 1, 'one critical')
assert.strictEqual(criticalAccount.summary.anyCritical, true, 'any critical flag')
assert.deepStrictEqual(criticalAccount.summary.criticalSymbols, ['ANT-PERP'], 'critical symbol listed')

console.log('exitability.test.js: all assertions passed')
