/**
 * tests/exitability-report.test.js — Unit tests for src/exitability-report.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  generateExitabilityReport,
  coverageClass,
  coverageLabel,
} from '../src/exitability-report.js'

const result = {
  symbol: 'ANT-PERP',
  side: 'long',
  positionSize: 1000,
  triggerPrice: 90.00,
  slippageCap: 0.10,
  executableSize: 0,
  remainingSize: 1000,
  averageFillPrice: null,
  slippageFloorOrCeil: 81.00,
  fullyFilled: false,
  liquidationPrice: 85.00,
  distanceToLiqPct: 0.06,
  correctiveOrder: {
    symbol: 'ANT-PERP',
    side: 'sell',
    size: 1000,
    type: 'reduce_only',
  },
  riskLevel: 'CRITICAL',
  reason: 'Stop-loss unlikely to fill within slippage band. Position remains fully exposed to liquidation.',
  filledLevels: [],
}

const marginState = {
  collateral: 10000,
  availableMargin: 6000,
  marginUsed: 4000,
}

// ---------------------------------------------------------------------------
// generateExitabilityReport
// ---------------------------------------------------------------------------

const report = generateExitabilityReport(result, { symbol: 'ANT-PERP', side: 'long' }, marginState)

assert.strictEqual(report.symbol, 'ANT-PERP')
assert.strictEqual(report.side, 'long')
assert.strictEqual(report.coverage, 'PARTIAL')
assert.strictEqual(report.positionSize, 1000)
assert.strictEqual(report.executableSize, 600)
assert.strictEqual(report.residualSize, 400)
assert.strictEqual(report.averageFillPrice, 89.50)
assert.strictEqual(report.liquidationPrice, 85.00)
assert.strictEqual(report.distanceToLiqPct, 0.06)
assert.ok(report.correctiveOrder !== null)
assert.strictEqual(report.correctiveOrder.size, 400)
assert.strictEqual(report.liquidityWaterfall.length, 2)
assert.strictEqual(report.stopConfig.triggerPrice, 90.00)
assert.strictEqual(report.stopConfig.slippageCap, 0.10)
assert.strictEqual(report.marginState.collateral, 10000)
assert.ok(report.reason.includes('partially'))

// ---------------------------------------------------------------------------
// coverageClass
// ---------------------------------------------------------------------------

assert.strictEqual(coverageClass('SAFE'), 'safe')
assert.strictEqual(coverageClass('PARTIAL'), 'partial')
assert.strictEqual(coverageClass('CRITICAL'), 'critical')
assert.strictEqual(coverageClass('UNKNOWN'), 'unknown')

// ---------------------------------------------------------------------------
// coverageLabel
// ---------------------------------------------------------------------------

assert.strictEqual(coverageLabel('SAFE'), 'FULLY COVERED')
assert.strictEqual(coverageLabel('PARTIAL'), 'PARTIALLY COVERED')
assert.strictEqual(coverageLabel('CRITICAL'), 'NOT COVERED')
assert.strictEqual(coverageLabel('UNKNOWN'), 'UNKNOWN')

console.log('exitability-report.test.js: all assertions passed')
