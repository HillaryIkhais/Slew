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
const currPartial = { symbol: 'ANT-PERP', timestamp: 2000, coverage: 'PARTIAL', executableSize: 600, residualSize: 400, averageFillPrice: 89.50, distanceToLiqPct: 0.05 }
const currCritical = { symbol: 'ANT-PERP', timestamp: 3000, coverage: 'CRITICAL', executableSize: 0, residualSize: 1000, averageFillPrice: null, distanceToLiqPct: 0.02 }

const safeToPartial = compareCoverage(prevSafe, currPartial)
assert.strictEqual(safeToPartial.deteriorated, true)
assert.strictEqual(safeToPartial.change, 1)
assert.ok(safeToPartial.alert.includes('PARTIAL'))

const partialToCritical = compareCoverage(currPartial, currCritical)
assert.strictEqual(partialToCritical.deteriorated, true)
assert.strictEqual(partialToCritical.change, 1)
assert.ok(partialToCritical.alert.includes('CRITICAL'))

// ---------------------------------------------------------------------------
// compareCoverage — no deterioration
// ---------------------------------------------------------------------------

const partialToSafe = compareCoverage(currPartial, prevSafe)
assert.strictEqual(partialToSafe.deteriorated, false)
assert.strictEqual(partialToSafe.change, -1)
assert.strictEqual(partialToSafe.alert, null)

const safeToSafe = compareCoverage(prevSafe, prevSafe)
assert.strictEqual(safeToSafe.deteriorated, false)
assert.strictEqual(safeToSafe.alert, null)

// ---------------------------------------------------------------------------
// coverageAlertMessage
// ---------------------------------------------------------------------------

const msg = coverageAlertMessage(safeToPartial, 'ANT-PERP')
assert.ok(msg.includes('ANT-PERP'))
assert.ok(msg.includes('PARTIAL'))

const noMsg = coverageAlertMessage(partialToSafe, 'ANT-PERP')
assert.strictEqual(noMsg, null)

console.log('stop-coverage-monitor.test.js: all assertions passed')
