/**
 * margin.js — Margin and liquidation math for Phoenix perpetual positions.
 *
 * Phoenix is a Solana-based perpetual exchange. This module models margin,
 * liquidation thresholds, and price-shock exposure in a way that can be
 * parameterised to Phoenix's actual risk parameters once they are known.
 *
 * All functions are pure and deterministic so they can be unit-tested
 * without a live Phoenix connection.
 */

/**
 * Position state as read from Phoenix trader state API.
 * @typedef {Object} Position
 * @property {string} symbol — e.g. "ANT-PERP", "TSLA-PERP"
 * @property {string} side — "long" | "short"
 * @property {number} size — contract size (positive)
 * @property {number} entryPrice — average entry price
 * @property {number} markPrice — current mark/index price
 * @property {number} collateral — collateral allocated to this position (quote currency)
 * @property {number} maintenanceMarginRate — e.g. 0.05 for 5%
 * @property {number} initialMarginRate — e.g. 0.10 for 10%
 */

/**
 * Account-level state.
 * @typedef {Object} AccountState
 * @property {number} totalCollateral
 * @property {number} availableMargin
 * @property {number} marginUsed
 * @property {Position[]} positions
 * @property {Object[]} openOrders — { symbol, size, price, side }
 */

/**
 * Risk limits the trader sets.
 * @typedef {Object} RiskLimits
 * @property {number} maxLossPct — max loss as fraction of collateral (e.g. 0.10 = 10%)
 * @property {number} maxDrawdownPct — max account drawdown as fraction (e.g. 0.15 = 15%)
 * @property {number} minBufferPct — minimum buffer above liquidation price (e.g. 0.20 = 20%)
 */

/**
 * Calculate the liquidation price for a position.
 *
 * If the position carries `venueLiquidationPrice` (the authoritative value
 * copied from the venue's own UI/API), that value wins. SLEW never silently
 * substitutes its own estimate for the venue's number — the estimate is only
 * used when the trader did not supply one, and the UI labels which it is.
 *
 * For a long position: price falls → unrealised loss grows → liquidation when
 * loss equals available margin above maintenance.
 *
 * For a short position: price rises → same logic inverted.
 *
 * Simplified model (configurable):
 *   liquidationPrice = entryPrice * (1 ∓ (collateral / (size * entryPrice)) ± maintenanceBuffer)
 *
 * @param {Position} pos
 * @returns {number | null} liquidation price, or null if not calculable
 */
export function liquidationPrice(pos) {
  if (!pos || pos.size <= 0 || pos.entryPrice <= 0) return null
  if (pos.venueLiquidationPrice != null && Number.isFinite(Number(pos.venueLiquidationPrice))) {
    return Number(pos.venueLiquidationPrice)
  }
  const notional = pos.size * pos.entryPrice
  if (notional <= 0) return null

  // Equity above maintenance margin = collateral - maintenance margin required
  const maintenanceReq = notional * (pos.maintenanceMarginRate || 0.05)
  const equityAboveMaint = pos.collateral - maintenanceReq
  if (equityAboveMaint <= 0) return null // already under-maintained

  // Price move that wipes out equity above maintenance
  const lossFraction = equityAboveMaint / notional

  if (pos.side === 'long') {
    return pos.entryPrice * (1 - lossFraction)
  }
  if (pos.side === 'short') {
    return pos.entryPrice * (1 + lossFraction)
  }
  return null
}

/**
 * Calculate unrealised PnL for a position at a given price.
 * @param {Position} pos
 * @param {number} price
 * @returns {number} PnL in quote currency (positive = profit)
 */
export function unrealizedPnL(pos, price) {
  if (!pos) return 0
  const priceDiff = price - pos.entryPrice
  return pos.side === 'long' ? pos.size * priceDiff : -pos.size * priceDiff
}

/**
 * Calculate position notional value at current mark price.
 * @param {Position} pos
 * @returns {number}
 */
export function positionNotional(pos) {
  if (!pos) return 0
  return pos.size * (pos.markPrice || pos.entryPrice)
}

/**
 * Calculate margin required for a position at initial margin rate.
 * @param {Position} pos
 * @returns {number}
 */
export function marginRequired(pos) {
  if (!pos) return 0
  return positionNotional(pos) * (pos.initialMarginRate || 0.10)
}

/**
 * Calculate the distance from current mark price to liquidation price,
 * as a percentage of the mark price.
 * @param {Position} pos
 * @returns {number | null} percentage (e.g. 0.15 = 15% away), null if no liq price
 */
export function distanceToLiquidationPct(pos) {
  const liq = liquidationPrice(pos)
  if (liq === null) return null
  const mark = pos.markPrice || pos.entryPrice
  if (pos.side === 'long') {
    return (mark - liq) / mark
  }
  if (pos.side === 'short') {
    return (liq - mark) / mark
  }
  return null
}

/**
 * Calculate how much position size must be reduced so that the remaining
 * position's liquidation price moves beyond a target safety price.
 *
 * For a long: reduce size → liquidation price falls further → safer against downside.
 * For a short: reduce size → liquidation price rises further → safer against upside.
 *
 * @param {Position} pos
 * @param {number} targetPrice — price we want the liquidation threshold to stay beyond
 * @param {number} [minRemainingFraction=0] — fraction of current size to keep at minimum
 * @returns {Object} { reduceBy, remainingSize, newLiquidationPrice, feasible }
 */
export function reductionNeededToSafety(pos, targetPrice, minRemainingFraction = 0) {
  const result = {
    reduceBy: 0,
    remainingSize: pos.size,
    newLiquidationPrice: liquidationPrice(pos),
    feasible: true,
    reason: null,
  }

  if (!pos || pos.size <= 0) {
    result.feasible = false
    result.reason = 'no position'
    return result
  }

  const liq = liquidationPrice(pos)
  if (liq === null) {
    result.feasible = false
    result.reason = 'cannot calculate liquidation price'
    return result
  }

  // Check if already safe
  let alreadySafe
  if (pos.side === 'long') {
    alreadySafe = liq < targetPrice // liq below target = safe buffer
  } else {
    alreadySafe = liq > targetPrice // liq above target = safe buffer
  }

  if (alreadySafe) {
    result.reduceBy = 0
    result.remainingSize = pos.size
    result.newLiquidationPrice = liq
    result.reason = 'already safe'
    return result
  }

  // Binary search for the size that puts liquidation price at targetPrice
  // Reducing size moves liq away from the mark in the safe direction.
  let low = pos.size * minRemainingFraction
  let high = pos.size
  let best = null

  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2
    const testPos = { ...pos, size: mid }
    const testLiq = liquidationPrice(testPos)
    if (testLiq === null) {
      high = mid
      continue
    }

    let safe
    if (pos.side === 'long') safe = testLiq < targetPrice
    else safe = testLiq > targetPrice

    if (safe) {
      best = { size: mid, liq: testLiq }
      high = mid // try reducing more
    } else {
      low = mid // need to reduce more
    }
  }

  if (best === null) {
    // Even reducing to minRemainingFraction isn't enough — close entirely
    result.reduceBy = pos.size
    result.remainingSize = 0
    result.newLiquidationPrice = null
    result.feasible = false
    result.reason = 'must close entirely to reach safety'
    return result
  }

  result.reduceBy = pos.size - best.size
  result.remainingSize = best.size
  result.newLiquidationPrice = best.liq
  result.reason = null
  return result
}

/**
 * Calculate account-level exposure under a price shock for each position.
 *
 * @param {AccountState} account
 * @param {number} shockPct — price change as fraction (e.g. -0.10 = -10%)
 * @returns {Object[]} per-position exposure results
 */
export function exposureUnderShock(account, shockPct) {
  if (!account || !account.positions) return []

  return account.positions.map((pos) => {
    const shockedPrice = pos.markPrice * (1 + shockPct)
    const pnl = unrealizedPnL(pos, shockedPrice)
    const liq = liquidationPrice(pos)
    const wouldLiquidate =
      liq !== null &&
      ((pos.side === 'long' && shockedPrice <= liq) ||
        (pos.side === 'short' && shockedPrice >= liq))

    return {
      symbol: pos.symbol,
      side: pos.side,
      size: pos.size,
      entryPrice: pos.entryPrice,
      markPrice: pos.markPrice,
      shockedPrice,
      shockPct,
      collateral: pos.collateral,
      unrealizedPnL: pnl,
      pnlPctOfCollateral: pos.collateral > 0 ? pnl / pos.collateral : 0,
      liquidationPrice: liq,
      wouldLiquidate,
      distanceToLiqPct: distanceToLiquidationPct(pos),
    }
  })
}

/**
 * Calculate total account PnL under a shock and whether any position
 * would be liquidated.
 * @param {AccountState} account
 * @param {number} shockPct
 * @returns {Object}
 */
export function accountExposureUnderShock(account, shockPct) {
  const positions = exposureUnderShock(account, shockPct)
  const totalPnL = positions.reduce((sum, p) => sum + p.unrealizedPnL, 0)
  const totalCollateral =
    account.totalCollateral ||
    positions.reduce((sum, p) => sum + p.collateral, 0)
  const anyLiquidation = positions.some((p) => p.wouldLiquidate)

  return {
    shockPct,
    totalPnL,
    totalCollateral,
    pnlPctOfCollateral: totalCollateral > 0 ? totalPnL / totalCollateral : 0,
    anyLiquidation,
    liquidatingPositions: positions.filter((p) => p.wouldLiquidate).map((p) => p.symbol),
    positions,
  }
}
