/**
 * orderbook.js — Order book liquidity simulation for stop-loss exitability.
 *
 * Phoenix stop-losses submit market orders with a slippage cap (default 10%).
 * The trigger price is not a guaranteed execution price. This module simulates
 * how much of a position can actually execute against the live order book
 * within the slippage band, and how much remains exposed.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

/**
 * A single order-book level.
 * @typedef {Object} BookLevel
 * @property {number} price
 * @property {number} size — cumulative or per-level size (contracts)
 */

/**
 * Order book snapshot.
 * @typedef {Object} OrderBook
 * @property {string} symbol
 * @property {BookLevel[]} bids — sorted descending by price
 * @property {BookLevel[]} asks — sorted ascending by price
 * @property {string} timestamp
 */

/**
 * Walk the bid side (for a long stop-loss = market sell) and accumulate
 * executable size within a slippage band below a reference price.
 *
 * @param {OrderBook} book
 * @param {number} referencePrice — the stop trigger price
 * @param {number} slippageCap — fraction (e.g. 0.10 = 10%)
 * @param {number} maxSize — maximum size to fill (position size)
 * @returns {Object} { executableSize, averageFillPrice, remainingSize, filledLevels, slippageFloor }
 */
export function simulateMarketSell(book, referencePrice, slippageCap = 0.10, maxSize = Infinity) {
  const bids = (book.bids || []).slice().sort((a, b) => b.price - a.price)
  const slippageFloor = referencePrice * (1 - slippageCap)

  let remaining = maxSize
  let filled = 0
  let filledNotional = 0
  const filledLevels = []

  for (const level of bids) {
    if (remaining <= 0) break
    if (level.price < slippageFloor) break // outside slippage band — stop

    const take = Math.min(level.size, remaining)
    filled += take
    filledNotional += take * level.price
    remaining -= take
    filledLevels.push({ price: level.price, size: take })
  }

  const executableSize = filled
  const averageFillPrice = filled > 0 ? filledNotional / filled : null
  const remainingSize = maxSize - executableSize

  return {
    executableSize,
    averageFillPrice,
    remainingSize,
    filledLevels,
    slippageFloor,
    // A fill is "complete" when the shortfall is floating-point dust, not
    // literally zero. Without the epsilon a 100.0% fill is reported as
    // partial, which would be a false claim in the audit.
    fullyFilled: remainingSize <= maxSize * 1e-9,
  }
}

/**
 * Walk the ask side (for a short stop-loss = market buy) and accumulate
 * executable size within a slippage band above a reference price.
 *
 * @param {OrderBook} book
 * @param {number} referencePrice — the stop trigger price
 * @param {number} slippageCap — fraction (e.g. 0.10 = 10%)
 * @param {number} maxSize — maximum size to fill (position size)
 * @returns {Object} same shape as simulateMarketSell
 */
export function simulateMarketBuy(book, referencePrice, slippageCap = 0.10, maxSize = Infinity) {
  const asks = (book.asks || []).slice().sort((a, b) => a.price - b.price)
  const slippageCeil = referencePrice * (1 + slippageCap)

  let remaining = maxSize
  let filled = 0
  let filledNotional = 0
  const filledLevels = []

  for (const level of asks) {
    if (remaining <= 0) break
    if (level.price > slippageCeil) break // outside slippage band — stop

    const take = Math.min(level.size, remaining)
    filled += take
    filledNotional += take * level.price
    remaining -= take
    filledLevels.push({ price: level.price, size: take })
  }

  const executableSize = filled
  const averageFillPrice = filled > 0 ? filledNotional / filled : null
  const remainingSize = maxSize - executableSize

  return {
    executableSize,
    averageFillPrice,
    remainingSize,
    filledLevels,
    slippageCeil,
    // See simulateMarketSell: treat floating-point dust as a complete fill.
    fullyFilled: remainingSize <= maxSize * 1e-9,
  }
}

import { liquidationPrice } from './margin.js'

/**
 * Simulate a stop-loss exit for a position and determine whether it
 * fully executes before liquidation.
 *
 * @param {Object} position — { symbol, side, size, entryPrice, markPrice, collateral, ... }
 * @param {OrderBook} book
 * @param {Object} stop — { triggerPrice, slippageCap?, side? }
 * @returns {Object} exitability result
 */
export function simulateStopExit(position, book, stop) {
  const triggerPrice = stop.triggerPrice
  const slippageCap = stop.slippageCap ?? 0.10
  const size = stop.size ?? position.size

  if (!triggerPrice || triggerPrice <= 0) {
    return {
      executableSize: 0,
      remainingSize: size,
      fullyFilled: false,
      reason: 'no trigger price',
      averageFillPrice: null,
      slippageFloor: null,
      slippageCeil: null,
      filledLevels: [],
    }
  }

  let result
  if (position.side === 'long') {
    // Long stop-loss = market sell, hits bids, floor below trigger
    result = simulateMarketSell(book, triggerPrice, slippageCap, size)
  } else if (position.side === 'short') {
    // Short stop-loss = market buy, hits asks, ceiling above trigger
    result = simulateMarketBuy(book, triggerPrice, slippageCap, size)
  } else {
    return {
      executableSize: 0,
      remainingSize: size,
      fullyFilled: false,
      reason: 'unknown position side',
      averageFillPrice: null,
      slippageFloor: null,
      slippageCeil: null,
      filledLevels: [],
    }
  }

  // Determine whether the remaining exposure reaches liquidation
  const liq = liquidationPrice(position)
  const wouldLiquidateIfUnfilled =
    liq !== null &&
    ((position.side === 'long' && result.averageFillPrice !== null && result.averageFillPrice <= liq) ||
      (position.side === 'short' && result.averageFillPrice !== null && result.averageFillPrice >= liq))

  return {
    ...result,
    symbol: position.symbol,
    side: position.side,
    positionSize: size,
    triggerPrice,
    slippageCap,
    liquidationPrice: liq,
    wouldLiquidateIfUnfilled,
    remainingExposureNotional: result.averageFillPrice
      ? result.remainingSize * result.averageFillPrice
      : result.remainingSize * (book.bids?.[0]?.price || triggerPrice),
  }
}
