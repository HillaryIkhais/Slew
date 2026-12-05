/**
 * exitability.js — Stop-loss exitability analysis for Phoenix positions.
 *
 * Answers the core question: "If my stop-loss triggers right now, will I
 * actually get out before liquidation?"
 *
 * Phoenix stop-losses submit market orders with a slippage cap (default 10%).
 * The trigger price is not a guaranteed execution price. This module simulates
 * the executable quantity against the live order book, accounting for the
 * slippage cap, and identifies the unsafe remainder that would stay exposed.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

import { simulateStopExit } from './orderbook.js'
import { liquidationPrice, distanceToLiquidationPct, reductionNeededToSafety } from './margin.js'
import { buildReduceOnlyOrder, validateReduceOnly } from './order.js'

/**
 * A stop-loss condition on a Phoenix position.
 * @typedef {Object} StopCondition
 * @property {string} symbol
 * @property {string} side — 'long' | 'short' (position side the stop protects)
 * @property {number} triggerPrice — price at which the stop fires
 * @property {number} [slippageCap=0.10] — max slippage fraction (default 10%)
 * @property {number} [size] — stop size (defaults to position size)
 */

/**
 * Result of exitability analysis for one position.
 * @typedef {Object} ExitabilityResult
 * @property {string} symbol
 * @property {string} side
 * @property {number} positionSize
 * @property {number} triggerPrice
 * @property {number} slippageCap
 * @property {number} executableSize — how much the stop would fill
 * @property {number} remainingSize — how much stays exposed
 * @property {number | null} averageFillPrice
 * @property {number | null} slippageFloorOrCeil
 * @property {boolean} fullyFilled
 * @property {number | null} liquidationPrice
 * @property {boolean} wouldLiquidateIfUnfilled
 * @property {number} distanceToLiqPct
 * @property {Object} correctiveOrder — reduce-only order for the unsafe remainder, or null
 * @property {string} riskLevel — 'SAFE' | 'PARTIAL' | 'CRITICAL'
 * @property {string} reason — human-readable explanation
 */

/**
 * Analyse whether a stop-loss will fully execute before liquidation.
 *
 * @param {Object} position — Phoenix position
 * @param {Object} book — order book snapshot
 * @param {StopCondition} stop — stop-loss condition
 * @returns {ExitabilityResult}
 */
export function analyseExitability(position, book, stop) {
  const sim = simulateStopExit(position, book, stop)
  const liq = liquidationPrice(position)
  const dist = distanceToLiquidationPct(position)

  // Determine corrective order for the unsafe remainder
  let correctiveOrder = null
  if (sim.remainingSize > 0 && sim.remainingSize < position.size) {
    // Partial fill — remaining is unsafe, build corrective reduce-only
    const exitSide = position.side === 'long' ? 'sell' : 'buy'
    correctiveOrder = buildReduceOnlyOrder({
      symbol: position.symbol,
      side: exitSide,
      size: sim.remainingSize,
      type: 'reduce_only',
    })
  } else if (sim.remainingSize >= position.size && sim.executableSize === 0) {
    // No fill at all — entire position unsafe
    const exitSide = position.side === 'long' ? 'sell' : 'buy'
    correctiveOrder = buildReduceOnlyOrder({
      symbol: position.symbol,
      side: exitSide,
      size: position.size,
      type: 'reduce_only',
    })
  }

  // Risk level
  let riskLevel
  let reason
  if (sim.fullyFilled && !sim.wouldLiquidateIfUnfilled) {
    riskLevel = 'SAFE'
    reason = 'Stop-loss should fully execute within slippage band; position likely exits before liquidation.'
  } else if (sim.executableSize > 0 && sim.remainingSize > 0) {
    riskLevel = 'PARTIAL'
    reason = `Stop-loss would partially fill (${sim.executableSize.toFixed(2)} / ${position.size.toFixed(2)}). ` +
      `${sim.remainingSize.toFixed(2)} remains exposed and could reach liquidation.`
  } else {
    riskLevel = 'CRITICAL'
    reason = 'Stop-loss unlikely to fill within slippage band. Position remains fully exposed to liquidation.'
  }

  return {
    symbol: position.symbol,
    side: position.side,
    positionSize: position.size,
    triggerPrice: sim.triggerPrice,
    slippageCap: sim.slippageCap,
    executableSize: sim.executableSize,
    remainingSize: sim.remainingSize,
    averageFillPrice: sim.averageFillPrice,
    slippageFloorOrCeil: sim.slippageFloor ?? sim.slippageCeil,
    fullyFilled: sim.fullyFilled,
    liquidationPrice: liq,
    liquidationPriceSource:
      position.venueLiquidationPrice != null &&
      Number.isFinite(Number(position.venueLiquidationPrice))
        ? 'venue'
        : 'estimate',
    wouldLiquidateIfUnfilled: sim.wouldLiquidateIfUnfilled,
    distanceToLiqPct: dist,
    correctiveOrder,
    riskLevel,
    reason,
    filledLevels: sim.filledLevels,
  }
}

/**
 * Analyse all positions with their stop conditions against the order book.
 *
 * @param {Object[]} positions — Phoenix positions
 * @param {Object} book — order book snapshot
 * @param {StopCondition[]} stops — stop conditions keyed by symbol
 * @returns {Object} { results: ExitabilityResult[], summary: {...} }
 */
export function analyseAccountExitability(positions, book, stops = []) {
  const stopMap = {}
  for (const s of stops) {
    stopMap[s.symbol] = s
  }

  const results = positions.map((pos) => {
    const stop = stopMap[pos.symbol] || {
      symbol: pos.symbol,
      side: pos.side,
      triggerPrice: null,
      slippageCap: 0.10,
    }
    return analyseExitability(pos, book, stop)
  })

  const critical = results.filter((r) => r.riskLevel === 'CRITICAL')
  const partial = results.filter((r) => r.riskLevel === 'PARTIAL')
  const safe = results.filter((r) => r.riskLevel === 'SAFE')

  const totalRemaining = results.reduce((sum, r) => sum + r.remainingSize, 0)
  const totalExecutable = results.reduce((sum, r) => sum + r.executableSize, 0)

  return {
    results,
    summary: {
      totalPositions: results.length,
      safe: safe.length,
      partial: partial.length,
      critical: critical.length,
      totalRemainingSize: totalRemaining,
      totalExecutableSize: totalExecutable,
      anyCritical: critical.length > 0,
      criticalSymbols: critical.map((r) => r.symbol),
    },
  }
}

/**
 * Validate a corrective reduce-only order against its position.
 * @param {Object} order
 * @param {Object} position
 * @returns {Object} { valid, reason }
 */
export function validateCorrectiveOrder(order, position) {
  return validateReduceOnly(order, position)
}
