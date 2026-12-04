/**
 * tests/reconcile.test.js — Unit tests for src/reconcile.js
 * Run with: node --test tests/*.test.js
 */

import assert from 'node:assert/strict'
import {
  recordPriceTransition,
  reconcileFill,
  exposureDifference,
  buildProofRecord,
} from '../src/reconcile.js'

// ---------------------------------------------------------------------------
// recordPriceTransition
// ---------------------------------------------------------------------------

const transition = recordPriceTransition(
  'ANT-PERP',
  91.20,
  90.03,
  '2026-12-04T16:00:00Z',
  '2026-12-07T08:00:00Z'
)

assert.strictEqual(transition.symbol, 'ANT-PERP')
assert.strictEqual(transition.fridayClosePrice, 91.20)
assert.strictEqual(transition.mondayOpenPrice, 90.03)
assert.ok(Math.abs(transition.jumpPct - ((90.03 - 91.20) / 91.20)) < 0.0001, 'jumpPct correct')
assert.strictEqual(transition.jumpPct < 0, true, 'downward jump is negative')

// ---------------------------------------------------------------------------
// reconcileFill
// ---------------------------------------------------------------------------

const fill = reconcileFill(
  { clientOrderId: 'gapline_1', symbol: 'ANT-PERP', side: 'sell', size: 300 },
  { filledSize: 300, fillPrice: 90.50, txSignature: 'sig_abc123' }
)

assert.strictEqual(fill.orderId, 'gapline_1')
assert.strictEqual(fill.symbol, 'ANT-PERP')
assert.strictEqual(fill.side, 'sell')
assert.strictEqual(fill.requestedSize, 300)
assert.strictEqual(fill.filledSize, 300)
assert.strictEqual(fill.fillPrice, 90.50)
assert.strictEqual(fill.txSignature, 'sig_abc123')

// ---------------------------------------------------------------------------
// exposureDifference
// ---------------------------------------------------------------------------

const position = {
  symbol: 'ANT-PERP',
  size: 1000,
  entryPrice: 91.20,
  markPrice: 91.20,
}

const diff = exposureDifference(position, 700, 91.20)
assert.strictEqual(diff.originalSize, 1000)
assert.strictEqual(diff.reducedSize, 700)
assert.strictEqual(diff.originalNotional, 1000 * 91.20)
assert.strictEqual(diff.reducedNotional, 700 * 91.20)
assert.strictEqual(diff.notionalReduced, 300 * 91.20)
assert.ok(Math.abs(diff.notionalReductionPct - 0.3) < 0.0001, '30% reduction')

// ---------------------------------------------------------------------------
// buildProofRecord
// ---------------------------------------------------------------------------

const proof = buildProofRecord(transition, fill, diff, {
  symbol: 'ANT-PERP',
  positionSize: 1000,
  stopTrigger: 90.00,
  executableSize: 300,
  remainingSize: 700,
  riskLevel: 'PARTIAL',
  hasExitabilitySimulation: true,
})

assert.strictEqual(proof.symbol, 'ANT-PERP')
assert.strictEqual(proof.positionSize, 1000)
assert.strictEqual(proof.stopTrigger, 90.00)
assert.strictEqual(proof.executableSize, 300)
assert.strictEqual(proof.remainingSize, 700)
assert.strictEqual(proof.riskLevel, 'PARTIAL')
assert.strictEqual(proof.transition, transition)
assert.strictEqual(proof.fill, fill)
assert.strictEqual(proof.exposure, diff)
assert.strictEqual(proof.hasSignedTransaction, true, 'has tx signature')
assert.strictEqual(proof.hasPriceTransition, true, 'non-zero jump')
assert.strictEqual(proof.hasFillReconciliation, true, 'fill > 0')
assert.strictEqual(proof.hasExitabilitySimulation, true, 'has exitability simulation')

// Missing tx signature
const proofNoTx = buildProofRecord(transition, { ...fill, txSignature: null }, diff, {})
assert.strictEqual(proofNoTx.hasSignedTransaction, false)

// No exitability simulation
const proofNoSim = buildProofRecord(transition, fill, diff, {})
assert.strictEqual(proofNoSim.hasExitabilitySimulation, false)

console.log('reconcile.test.js: all assertions passed')
