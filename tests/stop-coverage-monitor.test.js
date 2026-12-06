/**
 * tests/stop-coverage-monitor.test.js — Unit tests for src/stop-coverage-monitor.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  compareCoverage,
  coverageAlertMessage,
} from '../src/stop-coverage-monitor.js'

// ---------------------------------------------------------------------------
// compareCoverage — deterioration
// ---------------------------------------------------------------------------

const prevSafe = { symbol: 'ANT-PERP', timestamp: 1000, coverage: 'SAFE', executableSize: 1000, residualSize: 0, averageFillPrice: 91.00, distanceToLiqPct: 0.10 }
const currCritical = { symbol: 'ANT-PERP', timestamp: 2000, coverage: 'CRITICAL', executableSize: 0, residualSize: 1000, averageFillPrice: null, distanceToLiqPct: 0.05 }
const currCritical2 = { symbol: 'ANT-PERP', timestamp: 3000, coverage: 'CRITICAL', executableSize: 0, residualSize: 1000, averageFillPrice: null, distanceToLiqPct: 0.02 }

const safeToCritical = compareCoverage(prevSafe, currCritical)
assert.strictEqual(safeToCritical.deteriorated, true)
assert.strictEqual(safeToCritical.change, 1)
assert.ok(safeToCritical.alert.includes('CRITICAL'))

const criticalToCritical = compareCoverage(currCritical, currCritical2)
assert.strictEqual(criticalToCritical.deteriorated, false)
assert.strictEqual(criticalToCritical.change, 0)
assert.strictEqual(criticalToCritical.alert, null)

// ---------------------------------------------------------------------------
// compareCoverage — no deterioration
// ---------------------------------------------------------------------------

const criticalToSafe = compareCoverage(currCritical, prevSafe)
assert.strictEqual(criticalToSafe.deteriorated, false)
assert.strictEqual(criticalToSafe.change, -1)
assert.strictEqual(criticalToSafe.alert, null)

const safeToSafe = compareCoverage(prevSafe, prevSafe)
assert.strictEqual(safeToSafe.deteriorated, false)
assert.strictEqual(safeToSafe.alert, null)

// ---------------------------------------------------------------------------
// coverageAlertMessage
// ---------------------------------------------------------------------------

const msg = coverageAlertMessage(safeToCritical, 'ANT-PERP')
assert.ok(msg.includes('ANT-PERP'))
assert.ok(msg.includes('CRITICAL'))

const noMsg = coverageAlertMessage(criticalToSafe, 'ANT-PERP')
assert.strictEqual(noMsg, null)

console.log('stop-coverage-monitor.test.js: all assertions passed')
