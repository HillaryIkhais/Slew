/**
 * tests/liquidity-waterfall.test.js — Unit tests for src/liquidity-waterfall.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  buildWaterfall,
  unprotectedRemainder,
  formatWaterfallLevel,
} from '../src/liquidity-waterfall.js'

const filledLevels = [
  { price: 91.00, size: 300 },
  { price: 90.90, size: 300 },
]

// ---------------------------------------------------------------------------
// buildWaterfall
// ---------------------------------------------------------------------------

const waterfall = buildWaterfall(filledLevels, 1000, 81.00, 'long')

assert.strictEqual(waterfall.length, 2)
assert.strictEqual(waterfall[0].price, 91.00)
assert.strictEqual(waterfall[0].size, 300)
assert.strictEqual(waterfall[0].cumulativeSize, 300)
assert.strictEqual(waterfall[0].cumulativePct, 0.3)
assert.strictEqual(waterfall[1].price, 90.90)
assert.strictEqual(waterfall[1].size, 300)
assert.strictEqual(waterfall[1].cumulativeSize, 600)
assert.strictEqual(waterfall[1].cumulativePct, 0.6)
assert.strictEqual(waterfall[1].withinSlippage, true)

// ---------------------------------------------------------------------------
// unprotectedRemainder
// ---------------------------------------------------------------------------

assert.strictEqual(unprotectedRemainder(1000, 600), 400)
assert.strictEqual(unprotectedRemainder(1000, 1000), 0)
assert.strictEqual(unprotectedRemainder(1000, 0), 1000)
assert.strictEqual(unprotectedRemainder(1000, 1200), 0)

// ---------------------------------------------------------------------------
// formatWaterfallLevel
// ---------------------------------------------------------------------------

const formatted = formatWaterfallLevel(waterfall[0], 1000)
assert.strictEqual(formatted.price, '91.00')
assert.strictEqual(formatted.size, '300.00')
assert.strictEqual(formatted.cumulativeSize, '300.00')
assert.strictEqual(formatted.cumulativePct, '30.0%')
assert.strictEqual(formatted.withinSlippage, true)

console.log('liquidity-waterfall.test.js: all assertions passed')
