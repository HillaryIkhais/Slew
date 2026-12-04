/**
 * liquidity-waterfall.js — Order book liquidity waterfall for GAPLINE.
 *
 * Renders a waterfall of executable quantity at each price level within
 * the slippage cap, showing exactly how much of a stop-loss can fill
 * before the residual becomes exposed.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

/**
 * A single waterfall level.
 * @typedef {Object} WaterfallLevel
 * @property {number} price
 * @property {number} size — executable size at this level
 * @property {number} cumulativeSize — cumulative executable size
 * @property {number} cumulativePct — cumulative % of position
 * @property {boolean} withinSlippage — within the slippage band
 */

/**
 * Build a liquidity waterfall from filled levels.
 *
 * @param {Object[]} filledLevels — { price, size } from order book simulation
 * @param {number} positionSize — total position size
 * @param {number} slippageFloorOrCeil — slippage boundary price
 * @param {string} side — 'long' | 'short'
 * @returns {WaterfallLevel[]}
 */
export function buildWaterfall(filledLevels, positionSize, slippageFloorOrCeil, side) {
  let cumulative = 0
  return filledLevels.map((level, index) => {
    cumulative += level.size
    return {
      price: level.price,
      size: level.size,
      cumulativeSize: cumulative,
      cumulativePct: positionSize > 0 ? cumulative / positionSize : 0,
      withinSlippage: true, // filled levels are already within slippage band
    }
  })
}

/**
 * Calculate the unprotected remainder — how much of the position
 * cannot be filled within the slippage cap.
 *
 * @param {number} positionSize
 * @param {number} executableSize
 * @returns {number}
 */
export function unprotectedRemainder(positionSize, executableSize) {
  return Math.max(0, positionSize - executableSize)
}

/**
 * Format a waterfall level for UI display.
 * @param {WaterfallLevel} level
 * @param {number} positionSize
 * @returns {Object} display fields
 */
export function formatWaterfallLevel(level, positionSize) {
  return {
    price: level.price.toFixed(2),
    size: level.size.toFixed(2),
    cumulativeSize: level.cumulativeSize.toFixed(2),
    cumulativePct: (level.cumulativePct * 100).toFixed(1) + '%',
    withinSlippage: level.withinSlippage,
  }
}
