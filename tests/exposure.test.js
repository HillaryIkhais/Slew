/**
 * tests/exposure.test.js — Unit tests for src/exposure.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  analyseAccountRisk,
  recommendAction,
  DEFAULT_SHOCK_SCENARIOS,
} from '../src/exposure.js'

const account = {
  totalCollateral: 10000,
  availableMargin: 6000,
  marginUsed: 4000,
  positions: [
    {
      symbol: 'ANT-PERP',
      side: 'long',
      size: 1000,
      entryPrice: 91.20,
      markPrice: 91.20,
      collateral: 4000,
      maintenanceMarginRate: 0.05,
      initialMarginRate: 0.10,
    },
  ],
  openOrders: [],
}

const riskLimits = {
  maxLossPct: 0.10,
  maxDrawdownPct: 0.15,
  minBufferPct: 0.20,
}

// ---------------------------------------------------------------------------
// analyseAccountRisk
// ---------------------------------------------------------------------------

const result = analyseAccountRisk(account, riskLimits, DEFAULT_SHOCK_SCENARIOS)
assert.strictEqual(result.positions.length, 1, 'one position analysed')
assert.strictEqual(result.positions[0].symbol, 'ANT-PERP', 'symbol correct')
assert.strictEqual(result.positions[0].side, 'long', 'side correct')

// shocks array present
assert.ok(Array.isArray(result.positions[0].shocks), 'shocks is array')
assert.strictEqual(result.positions[0].shocks.length, DEFAULT_SHOCK_SCENARIOS.length, 'all scenarios covered')

// worst shock identified
assert.ok(typeof result.positions[0].worstShock === 'string', 'worstShock is a string')
assert.ok(typeof result.positions[0].worstLoss === 'number', 'worstLoss is a number')

// reductionToSafety present
assert.ok(result.positions[0].reductionToSafety !== null, 'reductionToSafety present')

// account rollup
assert.ok(result.account !== null, 'account rollup present')
assert.ok(typeof result.account.totalWorstLoss === 'number', 'totalWorstLoss is number')
assert.ok(typeof result.account.anyLiquidation === 'boolean', 'anyLiquidation is boolean')

// ---------------------------------------------------------------------------
// recommendAction
// ---------------------------------------------------------------------------

const action = recommendAction(result)
assert.ok(['REDUCE', 'HOLD'].includes(action.action), 'action is REDUCE or HOLD')
assert.ok(typeof action.explanation === 'string', 'explanation is string')
assert.ok(Array.isArray(action.orders), 'orders is array')

// If REDUCE, each order has required fields
if (action.action === 'REDUCE') {
  for (const o of action.orders) {
    assert.ok(o.symbol, 'order has symbol')
    assert.ok(['buy', 'sell'].includes(o.side), 'order side is buy/sell')
    assert.ok(o.size > 0, 'order size positive')
    assert.strictEqual(o.type, 'reduce_only', 'order type is reduce_only')
    assert.ok(o.reason, 'order has reason')
  }
}

console.log('exposure.test.js: all assertions passed')
