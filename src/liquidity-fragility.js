/**
 * liquidity-fragility.js — Stop-loss survivability under liquidity stress.
 *
 * SLEW's competitive differentiator: not just "can my stop fill now?" but
 * "how much liquidity can disappear before my stop stops protecting me?"
 *
 * Starting from a real Phoenix order-book snapshot, this module models
 * deterministic liquidity withdrawals across the bid/ask side, recalculates
 * executable quantity under each scenario, and identifies the liquidity
 * withdrawal threshold at which stop coverage falls below 100%.
 *
 * Every scenario is a calculation from a captured real snapshot. Percentages
    are illustrative stress scenarios, not forecasts.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

import { simulateMarketSell, simulateMarketBuy } from './orderbook.js'

/**
 * A single fragility scenario result.
 * @typedef {Object} FragilityScenario
 * @property {string} label — human-readable scenario name
 * @property {number} depthWithdrawalPct — % of book depth removed (0–100)
 * @property {number} executableSize — how much the stop would fill under this scenario
 * @property {number} remainingSize — how much stays exposed
 * @property {number} coveragePct — executableSize / positionSize * 100
 * @property {boolean} fullyCovered — coveragePct >= 99.9 (within dust tolerance)
 * @property {number | null} averageFillPrice
 * @property {number | null} slippageFloorOrCeil
 */

/**
 * A full fragility curve — coverage at progressive liquidity withdrawals.
 * @typedef {Object} FragilityCurve
 * @property {string} symbol
 * @property {string} side — 'long' | 'short'
 * @property {number} positionSize
 * @property {number} triggerPrice
 * @property {number} baseCoveragePct — coverage against the unstressed book
 * @property {FragilityScenario[]} scenarios — coverage at each withdrawal level
 * @property {number | null} fragilityThresholdPct — withdrawal % at which coverage first drops below 100%
 * @property {boolean} isFragile — coverage is already below 100% on the live book
 */

/**
 * Withdraw a percentage of depth from one side of the book, removing from
 * the top of the book (best prices first) — the most conservative stress,
 * since those are the levels a stop-loss would hit first.
 *
 * @param {Object[]} levels — book levels (bids descending or asks ascending)
 * @param {number} withdrawalPct — 0 to 100
 * @returns {Object[]} levels with reduced sizes
 */
export function withdrawDepth(levels, withdrawalPct) {
  if (withdrawalPct <= 0) return levels.map((l) => ({ ...l }))
  if (withdrawalPct >= 100) return levels.map((l) => ({ ...l, size: 0 }))

  // Remove depth from the top of the book first (most conservative stress,
  // since those are the levels a stop-loss would hit first).
  // Total depth on this side:
  const totalDepth = levels.reduce((sum, l) => sum + l.size, 0)
  if (totalDepth <= 0) return levels.map((l) => ({ ...l }))

  // Remove depth from the top of the book first (most conservative stress).
  const targetToRemove = totalDepth * (withdrawalPct / 100)
  let remainingToRemove = targetToRemove

  return levels.map((l) => {
    const removeFromThis = Math.min(l.size, remainingToRemove)
    remainingToRemove -= removeFromThis
    return { ...l, size: Math.max(0, l.size - removeFromThis) }
  })
}

/**
 * Run a liquidity-fragility stress test on a stop-loss against a real book.
 *
 * @param {Object} position — { symbol, side, size, entryPrice, ... }
 * @param {Object} book — { bids: [{price,size}], asks: [{price,size}] }
 * @param {Object} stop — { triggerPrice, slippageCap?, side? }
 * @param {number[]} [withdrawalLevels] — e.g. [0, 20, 40, 60, 80, 100]
 * @returns {FragilityCurve}
 */
export function calculateFragilityCurve(position, book, stop, withdrawalLevels = [0, 20, 40, 60, 80, 100]) {
  const side = position.side
  const size = position.size
  const triggerPrice = stop.triggerPrice
  const slippageCap = stop.slippageCap ?? 0.10

  const levels = side === 'long' ? (book.bids || []) : (book.asks || [])

  // Base coverage against the unstressed book
  const baseResult = side === 'long'
    ? simulateMarketSell(book, triggerPrice, slippageCap, size)
    : simulateMarketBuy(book, triggerPrice, slippageCap, size)
  const baseCoveragePct = size > 0 ? (baseResult.executableSize / size) * 100 : 0

  const scenarios = []
  let fragilityThresholdPct = null

  for (const withdrawalPct of withdrawalLevels) {
    const stressedLevels = withdrawDepth(levels, withdrawalPct)
    const stressedBook = {
      ...book,
      [side === 'long' ? 'bids' : 'asks']: stressedLevels,
    }

    const result = side === 'long'
      ? simulateMarketSell(stressedBook, triggerPrice, slippageCap, size)
      : simulateMarketBuy(stressedBook, triggerPrice, slippageCap, size)

    const coveragePct = size > 0 ? (result.executableSize / size) * 100 : 0
    const fullyCovered = coveragePct >= 99.9

    scenarios.push({
      label: withdrawalPct === 0
        ? 'Current book'
        : withdrawalPct === 100
          ? 'Best levels gone'
          : `${withdrawalPct}% depth withdrawn`,
      depthWithdrawalPct: withdrawalPct,
      executableSize: result.executableSize,
      remainingSize: result.remainingSize,
      coveragePct,
      fullyCovered,
      averageFillPrice: result.averageFillPrice,
      slippageFloorOrCeil: result.slippageFloor ?? result.slippageCeil,
    })

    // First point where coverage drops below 100%
    if (fragilityThresholdPct === null && !fullyCovered && withdrawalPct > 0) {
      fragilityThresholdPct = withdrawalPct
    }
  }

  // If coverage is already below 100% on the live book, the threshold is 0
  if (fragilityThresholdPct === null && baseCoveragePct < 99.9) {
    fragilityThresholdPct = 0
  }

  return {
    symbol: position.symbol,
    side,
    positionSize: size,
    triggerPrice,
    baseCoveragePct,
    scenarios,
    fragilityThresholdPct,
    isFragile: baseCoveragePct < 99.9,
  }
}

/**
 * Format a fragility scenario for UI display.
 * @param {FragilityScenario} s
 * @returns {Object} display fields
 */
export function formatScenario(s) {
  return {
    label: s.label,
    depthWithdrawalPct: s.depthWithdrawalPct,
    coveragePct: s.coveragePct.toFixed(1),
    executableSize: s.executableSize.toFixed(2),
    remainingSize: s.remainingSize.toFixed(2),
    fullyCovered: s.fullyCovered,
    averageFillPrice: s.averageFillPrice != null ? s.averageFillPrice.toFixed(2) : '—',
    slippageLimit: s.slippageFloorOrCeil != null ? s.slippageFloorOrCeil.toFixed(2) : '—',
    badge: s.fullyCovered ? 'safe' : s.coveragePct >= 50 ? 'warn' : 'danger',
  }
}
