/**
 * order.js — Reduce-only order construction for Phoenix via the Rise SDK.
 *
 * Phoenix supports reduce-only orders. Rise SDK provides order building and
 * margin calculation. This module defines the order shape GAPLINE submits and
 * a builder that converts a risk-reduction recommendation into a
 * Phoenix-ready reduce-only order.
 *
 * The actual Rise SDK integration (signing, submitting) lives in the Phoenix
 * client implementation; this module only builds the order payload and
 * validates it.
 */

/**
 * A reduce-only order ready for Phoenix.
 * @typedef {Object} ReduceOnlyOrder
 * @property {string} symbol — e.g. "ANT-PERP"
 * @property {string} side — "buy" | "sell" (reduce-only direction)
 * @property {number} size — contract size to reduce
 * @property {string} type — "reduce_only"
 * @property {Object} margin — margin calculation from Rise SDK (when wired)
 * @property {number} [priceLimit] — optional limit price
 * @property {string} [clientOrderId]
 * @property {string} createdAt
 */

/**
 * Build a reduce-only order from a risk-reduction recommendation.
 * @param {Object} recommendation — one order from recommendAction()
 * @returns {ReduceOnlyOrder}
 */
export function buildReduceOnlyOrder(recommendation) {
  return {
    symbol: recommendation.symbol,
    side: recommendation.side,
    size: recommendation.size,
    type: 'reduce_only',
    clientOrderId: `gapline_${Date.now()}`,
    createdAt: new Date().toISOString(),
  }
}

/**
 * Validate that an order is genuinely reduce-only for the given position.
 *
 * For a long position, reduce-only means selling (side === 'sell').
 * For a short position, reduce-only means buying (side === 'buy').
 * @param {ReduceOnlyOrder} order
 * @param {import('./margin.js').Position} position
 * @returns {Object} { valid, reason }
 */
export function validateReduceOnly(order, position) {
  if (order.type !== 'reduce_only') {
    return { valid: false, reason: 'order type is not reduce_only' }
  }
  if (order.symbol !== position.symbol) {
    return { valid: false, reason: 'symbol mismatch' }
  }
  if (order.size <= 0) {
    return { valid: false, reason: 'size must be positive' }
  }
  if (order.size > position.size) {
    return {
      valid: false,
      reason: `reduce size ${order.size} exceeds position size ${position.size}`,
    }
  }

  const expectedSide = position.side === 'long' ? 'sell' : 'buy'
  if (order.side !== expectedSide) {
    return {
      valid: false,
      reason: `for a ${position.side} position, reduce-only side must be '${expectedSide}', got '${order.side}'`,
    }
  }

  return { valid: true, reason: null }
}

/**
 * Rise SDK order builder skeleton. To wire the real Rise SDK:
 *
 *   import { OrderBuilder } from '@phoenix/rise-sdk'
 *   const builder = new OrderBuilder({ connection, wallet })
 *   const tx = await builder.reduceOnly(order).signAndSend()
 *
 * Until the SDK is integrated, this throws so no fake order is silently
 * submitted to mainnet.
 * @param {ReduceOnlyOrder} order
 * @param {Object} riseSdk — Rise SDK instance (optional)
 * @returns {Promise<Object>} signed transaction result
 */
export async function submitViaRise(order, riseSdk) {
  if (!riseSdk) {
    throw new Error(
      'Rise SDK not provided. Integrate @phoenix/rise-sdk for mainnet submission.'
    )
  }
  throw new Error('Rise SDK integration not yet wired.')
}
