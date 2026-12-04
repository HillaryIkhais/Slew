/**
 * exposure.py — Gap-risk analysis for Phoenix perpetual positions.
 *
 * Calculates how much exposure to carry into a known pricing transition
 * (weekend/holiday reopen on Phoenix), and the exact position reduction
 * needed to stay within a trader's risk limit.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

import {
  liquidationPrice,
  unrealizedPnL,
  exposureUnderShock,
  accountExposureUnderShock,
  reductionNeededToSafety,
} from './margin.js'

/**
 * Shock scenarios to evaluate. Phoenix external index is available 24/5;
 * during weekends/holidays it derives from its own order book within a band.
 * When external pricing resumes, the index can snap.
 * @typedef {Object[]} ShockScenario
 * @property {string} label — human-readable label
 * @property {number} shockPct — price change as fraction
 */

/** Default shock scenarios evaluated by GAPLINE. */
export const DEFAULT_SHOCK_SCENARIOS = [
  { label: 'Reopen -5%', shockPct: -0.05 },
  { label: 'Reopen -10%', shockPct: -0.10 },
  { label: 'Reopen -20%', shockPct: -0.20 },
  { label: 'Reopen +5%', shockPct: 0.05 },
  { label: 'Reopen +10%', shockPct: 0.10 },
  { label: 'Reopen +20%', shockPct: 0.20 },
]

/**
 * Result of risk analysis for a single position under a set of shocks.
 * @typedef {Object} PositionRiskResult
 * @property {string} symbol
 * @property {string} side
 * @property {number} size
 * @property {number} entryPrice
 * @property {number} markPrice
 * @property {number} liquidationPrice
 * @property {Object[]} shocks — { label, shockPct, shockedPrice, pnl, pnlPctOfCollateral, wouldLiquidate }
 * @property {number} worstShockPct — the shock producing the largest loss
 * @property {number} worstLoss — the largest loss (negative number)
 * @property {Object} reductionToSafety — result of reductionNeededToSafety at the trader's limit price
 */

/**
 * Analyse a single account's positions under multiple shock scenarios.
 *
 * @param {import('./margin.js').AccountState} account
 * @param {import('./margin.js').RiskLimits} riskLimits
 * @param {ShockScenario[]} [scenarios=DEFAULT_SHOCK_SCENARIOS]
 * @returns {Object} { positions: PositionRiskResult[], account: {...} }
 */
export function analyseAccountRisk(account, riskLimits, scenarios = DEFAULT_SHOCK_SCENARIOS) {
  if (!account || !account.positions) {
    return { positions: [], account: null }
  }

  const positionResults = account.positions.map((pos) => {
    const shocks = scenarios.map((s) => {
      const shockedPrice = pos.markPrice * (1 + s.shockPct)
      const pnl = unrealizedPnL(pos, shockedPrice)
      const liq = liquidationPrice(pos)
      const wouldLiquidate =
        liq !== null &&
        ((pos.side === 'long' && shockedPrice <= liq) ||
          (pos.side === 'short' && shockedPrice >= liq))

      return {
        label: s.label,
        shockPct: s.shockPct,
        shockedPrice,
        pnl,
        pnlPctOfCollateral: pos.collateral > 0 ? pnl / pos.collateral : 0,
        liquidationPrice: liq,
        wouldLiquidate,
      }
    })

    const worst = shocks.reduce(
      (a, b) => (a.pnl < b.pnl ? a : b),
      shocks[0] || { pnl: 0 }
    )

    // Determine the safety price based on risk limits.
    // For a long, we worry about downside shocks; for a short, upside.
    const liq = liquidationPrice(pos)
    const mark = pos.markPrice || pos.entryPrice

    // The target safety price: where we want liquidation to be relative to mark.
    // Use maxLossPct of collateral to derive a maximum tolerable loss, then
    // back out a target price. Simplified: target price = mark * (1 ∓ maxLossPct).
    let targetPrice
    if (pos.side === 'long') {
      targetPrice = mark * (1 - (riskLimits.maxLossPct || 0.10))
    } else {
      targetPrice = mark * (1 + (riskLimits.maxLossPct || 0.10))
    }

    const reduction = reductionNeededToSafety(pos, targetPrice)

    return {
      symbol: pos.symbol,
      side: pos.side,
      size: pos.size,
      entryPrice: pos.entryPrice,
      markPrice: mark,
      liquidationPrice: liq,
      shocks,
      worstShock: worst.label,
      worstLoss: worst.pnl,
      worstLossPctOfCollateral: worst.pnlPctOfCollateral,
      reductionToSafety: reduction,
      targetPrice,
    }
  })

  // Account-level rollup
  const totalCollateral =
    account.totalCollateral ||
    positionResults.reduce((sum, p) => sum + p.size * p.entryPrice * 0.1, 0) // approx
  const totalWorstLoss = positionResults.reduce((sum, p) => sum + p.worstLoss, 0)
  const anyLiquidation = positionResults.some((p) =>
    p.shocks.some((s) => s.wouldLiquidate)
  )

  const totalReduceBy = positionResults.reduce(
    (sum, p) => sum + p.reductionToSafety.reduceBy,
    0
  )

  return {
    positions: positionResults,
    account: {
      totalCollateral,
      totalWorstLoss,
      totalWorstLossPctOfCollateral:
        totalCollateral > 0 ? totalWorstLoss / totalCollateral : 0,
      anyLiquidation,
      totalReduceBy,
      liquidatingSymbols: positionResults
        .filter((p) => p.shocks.some((s) => s.wouldLiquidate))
        .map((p) => p.symbol),
    },
  }
}

/**
 * Generate a recommended action for the trader.
 *
 * @param {Object} riskResult — output of analyseAccountRisk
 * @returns {Object} { action, reduceOnlyOrders: [...], explanation }
 */
export function recommendAction(riskResult) {
  const { positions, account } = riskResult

  const orders = []
  let explanation = ''

  if (account.anyLiquidation) {
    explanation =
      'One or more positions would be liquidated under a weekend price reopen. ' +
      'Reduce exposure before the gap.'
  } else if (account.totalReduceBy > 0) {
    explanation =
      'No immediate liquidation risk, but reducing exposure adds a safety buffer ' +
      'against the reopen snap.'
  } else {
    explanation =
      'Positions appear within risk limits across all evaluated shock scenarios.'
  }

  for (const pos of positions) {
    const red = pos.reductionToSafety
    if (red.reduceBy > 0 && red.remainingSize > 0) {
      const side = pos.side === 'long' ? 'sell' : 'buy'
      orders.push({
        symbol: pos.symbol,
        side,
        size: red.reduceBy,
        type: 'reduce_only',
        reason: `Reduce ${pos.symbol} ${pos.side} by ${red.reduceBy} to stay beyond liquidation at ${pos.targetPrice.toFixed(4)}`,
        targetPrice: pos.targetPrice,
        newLiquidationPrice: red.newLiquidationPrice,
      })
    } else if (red.reduceBy > 0 && red.remainingSize === 0) {
      const side = pos.side === 'long' ? 'sell' : 'buy'
      orders.push({
        symbol: pos.symbol,
        side,
        size: pos.size,
        type: 'reduce_only',
        reason: `Close ${pos.symbol} ${pos.side} entirely — cannot reach safety with partial reduction`,
        targetPrice: pos.targetPrice,
        newLiquidationPrice: null,
      })
    }
  }

  return {
    action: orders.length > 0 ? 'REDUCE' : 'HOLD',
    orders,
    explanation,
    totalReduceBy: account.totalReduceBy,
  }
}
