/**
 * reconcile.js — Fill reconciliation and price-transition recording.
 *
 * SLEW's non-negotiable proof is:
 *   1. one real Phoenix account,
 *   2. one signed reduce-only transaction,
 *   3. a recorded price transition.
 *
 * This module records the actual fill after a reduce-only order executes,
 * captures the external-price reopening, and computes the difference between
 * the original exposure and the reduced exposure.
 *
 * Pure, deterministic, testable without a live connection.
 */

/**
 * A recorded price transition (weekend/holiday reopen).
 * @typedef {Object} PriceTransition
 * @property {string} symbol
 * @property {number} fridayClosePrice — index price at last external close
 * @property {number} mondayOpenPrice — index price when external pricing resumes
 * @property {number} jumpPct — (mondayOpen - fridayClose) / fridayClose
 * @property {string} fridayCloseTimestamp
 * @property {string} mondayOpenTimestamp
 */

/**
 * A recorded fill reconciliation.
 * @typedef {Object} FillReconciliation
 * @property {string} orderId
 * @property {string} symbol
 * @property {string} side
 * @property {number} requestedSize
 * @property {number} filledSize
 * @property {number} fillPrice
 * @property {string} txSignature
 * @property {string} timestamp
 */

/**
 * Exposure snapshot before/after reduction.
 * @typedef {Object} ExposureSnapshot
 * @property {string} symbol
 * @property {number} originalSize
 * @property {number} reducedSize
 * @property {number} originalNotional
 * @property {number} reducedNotional
 * @property {number} notionalReduced
 * @property {number} notionalReductionPct
 */

/**
 * Record a price transition from Friday close to Monday open (external index
 * resumes after the weekend gap).
 * @param {string} symbol
 * @param {number} fridayClosePrice
 * @param {number} mondayOpenPrice
 * @param {string} fridayCloseTimestamp
 * @param {string} mondayOpenTimestamp
 * @returns {PriceTransition}
 */
export function recordPriceTransition(
  symbol,
  fridayClosePrice,
  mondayOpenPrice,
  fridayCloseTimestamp,
  mondayOpenTimestamp
) {
  const jumpPct = (mondayOpenPrice - fridayClosePrice) / fridayClosePrice
  return {
    symbol,
    fridayClosePrice,
    mondayOpenPrice,
    jumpPct,
    fridayCloseTimestamp,
    mondayOpenTimestamp,
  }
}

/**
 * Reconcile an executed reduce-only fill against the order request.
 * @param {Object} order — the order that was submitted
 * @param {Object} fill — the fill result from Phoenix
 * @returns {FillReconciliation}
 */
export function reconcileFill(order, fill) {
  return {
    orderId: order.clientOrderId || order.id,
    symbol: order.symbol,
    side: order.side,
    requestedSize: order.size,
    filledSize: Number(fill.filledSize || fill.size || 0),
    fillPrice: Number(fill.fillPrice || fill.price || 0),
    txSignature: fill.txSignature || fill.signature || null,
    timestamp: fill.timestamp || new Date().toISOString(),
  }
}

/**
 * Compute the exposure difference between original and reduced position.
 * @param {import('./margin.js').Position} originalPosition
 * @param {number} reducedSize
 * @param {number} markPrice
 * @returns {ExposureSnapshot}
 */
export function exposureDifference(originalPosition, reducedSize, markPrice) {
  const originalSize = originalPosition.size
  const originalNotional = originalSize * markPrice
  const reducedNotional = reducedSize * markPrice
  const notionalReduced = originalNotional - reducedNotional
  const notionalReductionPct =
    originalNotional > 0 ? notionalReduced / originalNotional : 0

  return {
    symbol: originalPosition.symbol,
    originalSize,
    reducedSize,
    originalNotional,
    reducedNotional,
    notionalReduced,
    notionalReductionPct,
  }
}

/**
 * Assemble the complete proof record for one exitability-guard action.
 *
 * @param {PriceTransition} transition
 * @param {FillReconciliation} fill
 * @param {ExposureSnapshot} exposure
 * @param {Object} riskContext — { symbol, positionSize, stopTrigger, executableSize, remainingSize, riskLevel, hasExitabilitySimulation, isDemo }
 * @returns {Object} proof record
 */
export function buildProofRecord(transition, fill, exposure, riskContext = {}) {
  return {
    recordedAt: new Date().toISOString(),
    symbol: transition.symbol,
    positionSize: riskContext.positionSize,
    stopTrigger: riskContext.stopTrigger,
    executableSize: riskContext.executableSize,
    remainingSize: riskContext.remainingSize,
    riskLevel: riskContext.riskLevel,
    transition,
    fill,
    exposure,
    riskContext,
    // The "non-negotiable proof" booleans
    // isDemo flags demo/mock records that must never be presented as real fills/signatures
    isDemo: !!riskContext.isDemo,
    hasSignedTransaction: !!riskContext.isDemo ? false : !!fill.txSignature,
    hasPriceTransition: transition.jumpPct !== 0,
    hasFillReconciliation: fill.filledSize > 0,
    hasExitabilitySimulation: !!riskContext.hasExitabilitySimulation,
  }
}
