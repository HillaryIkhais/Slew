/**
 * tests/liquidity-fragility.test.js — Unit tests for src/liquidity-fragility.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  calculateFragilityCurve,
  withdrawDepth,
  formatScenario,
} from '../src/liquidity-fragility.js'

// ---------------------------------------------------------------------------
// withdrawDepth — removes from top of book first
// ---------------------------------------------------------------------------

const bids = [
  { price: 100, size: 10 },
  { price: 99, size: 20 },
  { price: 98, size: 30 },
]

// 0% withdrawal → unchanged
const w0 = withdrawDepth(bids, 0)
assert.strictEqual(w0[0].size, 10)
assert.strictEqual(w0[1].size, 20)
assert.strictEqual(w0[2].size, 30)

// 100% withdrawal → all zero
const w100 = withdrawDepth(bids, 100)
assert.strictEqual(w100[0].size, 0)
assert.strictEqual(w100[1].size, 0)
assert.strictEqual(w100[2].size, 0)

// 50% withdrawal → removes from top first (total depth = 60, target remove = 30)
// First level: remove 10 (total removed = 10), second level: remove 20 (total removed = 30)
const w50 = withdrawDepth(bids, 50)
assert.strictEqual(w50[0].size, 0)
assert.strictEqual(w50[1].size, 0)
assert.strictEqual(w50[2].size, 30)

// ---------------------------------------------------------------------------
// calculateFragilityCurve — long position against bid book
// ---------------------------------------------------------------------------

const book = {
  bids: [
    { price: 100, size: 5 },
    { price: 99, size: 5 },
    { price: 98, size: 5 },
    { price: 97, size: 5 },
    { price: 96, size: 5 },
  ],
  asks: [],
}

const position = { symbol: 'BTC', side: 'long', size: 20, entryPrice: 100 }
const stop = { triggerPrice: 99, slippageCap: 0.05 } // 5% slippage: floor = 94.05

const curve = calculateFragilityCurve(position, book, stop, [0, 20, 40, 60, 80, 100])

assert.strictEqual(curve.symbol, 'BTC')
assert.strictEqual(curve.side, 'long')
assert.strictEqual(curve.positionSize, 20)
assert.strictEqual(curve.triggerPrice, 99)
assert.ok(Array.isArray(curve.scenarios))
assert.strictEqual(curve.scenarios.length, 6)

// Base scenario (0% withdrawal): all bids >= 94.05, so all 25 contracts executable
const base = curve.scenarios[0]
assert.strictEqual(base.label, 'Current book')
assert.strictEqual(base.depthWithdrawalPct, 0)
assert.ok(base.fullyCovered, 'base case should be fully covered')
assert.strictEqual(base.executableSize, 20)

// 100% withdrawal: no liquidity, 0 executable
const full = curve.scenarios[curve.scenarios.length - 1]
assert.strictEqual(full.label, 'Best levels gone')
assert.strictEqual(full.depthWithdrawalPct, 100)
assert.strictEqual(full.executableSize, 0)
assert.strictEqual(full.remainingSize, 20)
assert.strictEqual(full.coveragePct, 0)

// fragilityThresholdPct should be > 0 (some withdrawal level breaks coverage)
assert.ok(curve.fragilityThresholdPct !== null, 'should have a fragility threshold')
assert.ok(curve.fragilityThresholdPct > 0, 'threshold should be above 0%')
assert.ok(curve.fragilityThresholdPct <= 100, 'threshold should be at most 100%')

// ---------------------------------------------------------------------------
// formatScenario
// ---------------------------------------------------------------------------

const formatted = formatScenario(base)
assert.strictEqual(formatted.label, 'Current book')
assert.strictEqual(formatted.coveragePct, '100.0')
assert.strictEqual(formatted.badge, 'safe')

const notCovered = formatScenario({ ...full, coveragePct: 0 })
assert.strictEqual(notCovered.badge, 'danger')

console.log('liquidity-fragility.test.js: all assertions passed')
