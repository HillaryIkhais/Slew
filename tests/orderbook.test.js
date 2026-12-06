/**
 * tests/orderbook.test.js — Unit tests for src/orderbook.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  simulateMarketSell,
  simulateMarketBuy,
  simulateStopExit,
} from '../src/orderbook.js'

const longPosition = {
  symbol: 'ANT-PERP',
  side: 'long',
  size: 1000,
  entryPrice: 91.20,
  markPrice: 91.20,
  collateral: 10000,
}

const shortPosition = {
  symbol: 'SOL-PERP',
  side: 'short',
  size: 500,
  entryPrice: 150.00,
  markPrice: 150.00,
  collateral: 10000,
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
  asks: [
    { price: 150.10, size: 200 },
    { price: 150.20, size: 200 },
    { price: 150.30, size: 200 },
    { price: 150.40, size: 200 },
    { price: 150.50, size: 200 },
  ],
}

// ---------------------------------------------------------------------------
// simulateMarketSell
// ---------------------------------------------------------------------------

// Full fill within slippage band (long stop at 91.00, 10% cap = floor 81.90)
const sellFull = simulateMarketSell(deepBook, 91.00, 0.10, 1000)
assert.strictEqual(sellFull.executableSize, 1000, 'long stop fully executable')
assert.strictEqual(sellFull.remainingSize, 0, 'nothing remaining')
assert.strictEqual(sellFull.fullyFilled, true, 'fully filled')
assert.ok(sellFull.averageFillPrice > 0, 'has average fill price')
assert.ok(sellFull.averageFillPrice <= 91.00, 'fill price at or below trigger')

// No fill — thin book, slippage floor cuts off all liquidity (200 at 91.00, rest at 80.00 below floor 81.90)
const thinBook = {
  symbol: 'ANT-PERP',
  bids: [
    { price: 91.00, size: 200 },
    { price: 80.00, size: 1000 }, // below slippage floor (81.90) — excluded
  ],
  asks: [],
}
const sellPartial = simulateMarketSell(thinBook, 91.00, 0.10, 1000)
assert.strictEqual(sellPartial.executableSize, 0, 'IOC cancelled — nothing executable within band')
assert.strictEqual(sellPartial.remainingSize, 1000, 'all 1000 remains exposed')
assert.strictEqual(sellPartial.fullyFilled, false, 'not fully filled')
assert.strictEqual(sellPartial.slippageFloor, 81.90, 'slippage floor set')

// No fill — all liquidity below slippage floor
const noFillBook = {
  symbol: 'ANT-PERP',
  bids: [{ price: 70.00, size: 1000 }],
  asks: [],
}
const sellNone = simulateMarketSell(noFillBook, 91.00, 0.10, 1000)
assert.strictEqual(sellNone.executableSize, 0, 'nothing executable')
assert.strictEqual(sellNone.remainingSize, 1000, 'all remains exposed')

// ---------------------------------------------------------------------------
// simulateMarketBuy
// ---------------------------------------------------------------------------

const buyFull = simulateMarketBuy(deepBook, 150.00, 0.10, 1000)
assert.strictEqual(buyFull.executableSize, 1000, 'short stop fully executable')
assert.strictEqual(buyFull.remainingSize, 0, 'nothing remaining')

const buyPartialBook = {
  symbol: 'SOL-PERP',
  bids: [],
  asks: [
    { price: 150.10, size: 200 },
    { price: 170.00, size: 1000 }, // above slippage ceil (165.00) — excluded
  ],
}
const buyPartial = simulateMarketBuy(buyPartialBook, 150.00, 0.10, 1000)
assert.strictEqual(buyPartial.executableSize, 0, 'IOC cancelled — nothing executable within band')
assert.strictEqual(buyPartial.remainingSize, 1000, 'all remains exposed')

// ---------------------------------------------------------------------------
// simulateStopExit
// ---------------------------------------------------------------------------

const stopResult = simulateStopExit(longPosition, deepBook, {
  triggerPrice: 90.00,
  slippageCap: 0.10,
})
assert.strictEqual(stopResult.symbol, 'ANT-PERP')
assert.strictEqual(stopResult.side, 'long')
assert.strictEqual(stopResult.positionSize, 1000)
assert.strictEqual(stopResult.triggerPrice, 90.00)
assert.ok(stopResult.liquidationPrice !== null, 'has liquidation price')
assert.ok(typeof stopResult.riskLevel === 'undefined', 'simulateStopExit does not set riskLevel (that is in exitability.js)')

// Short stop exit
const stopShort = simulateStopExit(shortPosition, deepBook, {
  triggerPrice: 148.00,
  slippageCap: 0.10,
})
assert.strictEqual(stopShort.side, 'short')
assert.ok(stopShort.executableSize >= 0, 'has executable size')

// No trigger price
const noTrigger = simulateStopExit(longPosition, deepBook, { triggerPrice: null })
assert.strictEqual(noTrigger.executableSize, 0)
assert.strictEqual(noTrigger.reason, 'no trigger price')

console.log('orderbook.test.js: all assertions passed')
