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

  // IOC all-or-none: if the full position cannot execute within the slippage
  // band, the order is cancelled and nothing fills.
  const fullyFilled = executableSize >= maxSize
  const executableSizeFinal = fullyFilled ? maxSize : 0
  const remainingSize = maxSize - executableSizeFinal

  return {
    executableSize: executableSizeFinal,
    averageFillPrice: executableSizeFinal > 0 ? filledNotional / filled : null,
    filledNotional: fullyFilled ? filledNotional : 0,
    remainingSize,
    filledLevels: fullyFilled ? filledLevels : [],
    slippageFloor,
    fullyFilled,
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
  const asks = (book.asks || []).slice().sort((a, b) => a.price - a.price)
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

  // IOC all-or-none: if the full position cannot execute within the slippage
  // band, the order is cancelled and nothing fills.
  const fullyFilled = executableSize >= maxSize
  const executableSizeFinal = fullyFilled ? maxSize : 0
  const remainingSize = maxSize - executableSizeFinal

  return {
    executableSize: executableSizeFinal,
    averageFillPrice: executableSizeFinal > 0 ? filledNotional / filled : null,
    filledNotional: fullyFilled ? filledNotional : 0,
    remainingSize,
    filledLevels: fullyFilled ? filledLevels : [],
    slippageCeil,
    fullyFilled,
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

  // Determine whether the remaining exposure reaches liquidation.
  // IOC all-or-none: if fully filled, the position is closed and nothing
  // remains to liquidate. If not fully filled, the full position remains
  // exposed — liquidation risk depends on mark price vs liquidation price.
  const liq = liquidationPrice(position)
  const wouldLiquidateIfUnfilled =
    liq !== null &&
    !result.fullyFilled &&
    ((position.side === 'long' && position.markPrice <= liq) ||
      (position.side === 'short' && position.markPrice >= liq))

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
