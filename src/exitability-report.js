/**
 * exitability-report.js — Exitability Report for GAPLINE.
 *
 * Generates a structured report answering: "If my stop-loss triggers right
 * now, will I actually get out before liquidation?"
 *
 * Combines position data, stop configuration, order book liquidity,
 * slippage cap, and margin state into an executable quantity, residual
 * exposure, and corrective reduce-only order recommendation.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

/**
 * An exitability report for one position.
 * @typedef {Object} ExitabilityReport
 * @property {string} symbol
 * @property {string} side — 'long' | 'short'
 * @property {string} coverage — 'SAFE' | 'PARTIAL' | 'CRITICAL'
 * @property {number} positionSize — total position size
 * @property {number} executableSize — how much the stop would fill
 * @property {number} residualSize — how much remains exposed
 * @property {number | null} averageFillPrice
 * @property {number | null} slippageFloorOrCeil
 * @property {number | null} liquidationPrice
 * @property {number | null} distanceToLiqPct — distance from mark to liq
 * @property {number | null} residualLiqDistancePct — distance after residual
 * @property {Object} correctiveOrder — reduce-only order for residual, or null
 * @property {Object[]} liquidityWaterfall — filled levels
 * @property {Object} stopConfig — { triggerPrice, slippageCap }
 * @property {Object} marginState — { collateral, marginUsed, availableMargin }
 * @property {string} reason — human-readable explanation
 */

/**
 * Generate an exitability report from exitability analysis results.
 *
 * @param {Object} result — output of analyseExitability
 * @param {Object} position — Phoenix position
 * @param {Object} marginState — account margin state
 * @returns {ExitabilityReport}
 */
export function generateExitabilityReport(result, position, marginState) {
  const {
    symbol, side, positionSize, triggerPrice, slippageCap,
    executableSize, remainingSize, averageFillPrice,
    slippageFloorOrCeil, fullyFilled, liquidationPrice,
    distanceToLiqPct, correctiveOrder, riskLevel, reason,
    filledLevels,
  } = result

  // Calculate residual liquidation distance — if only residual remains,
  // how close is the average fill price to liquidation?
  let residualLiqDistancePct = null
  if (remainingSize > 0 && averageFillPrice && liquidationPrice) {
    if (side === 'long') {
      residualLiqDistancePct = (averageFillPrice - liquidationPrice) / averageFillPrice
    } else {
      residualLiqDistancePct = (liquidationPrice - averageFillPrice) / liquidationPrice
    }
  }

  return {
    symbol,
    side,
    coverage: riskLevel,
    positionSize,
    executableSize,
    residualSize: remainingSize,
    averageFillPrice,
    slippageFloorOrCeil,
    liquidationPrice,
    distanceToLiqPct,
    residualLiqDistancePct,
    correctiveOrder,
    liquidityWaterfall: filledLevels || [],
    stopConfig: { triggerPrice, slippageCap },
    marginState,
    reason,
  }
}

/**
 * Determine the coverage color/class for UI rendering.
 * @param {string} coverage — 'SAFE' | 'PARTIAL' | 'CRITICAL'
 * @returns {string} CSS class name
 */
export function coverageClass(coverage) {
  switch (coverage) {
    case 'SAFE': return 'safe'
    case 'PARTIAL': return 'partial'
    case 'CRITICAL': return 'critical'
    default: return 'unknown'
  }
}

/**
 * Format a coverage label for display.
 * @param {string} coverage
 * @returns {string}
 */
export function coverageLabel(coverage) {
  switch (coverage) {
    case 'SAFE': return 'FULLY COVERED'
    case 'PARTIAL': return 'PARTIALLY COVERED'
    case 'CRITICAL': return 'NOT COVERED'
    default: return 'UNKNOWN'
  }
}
