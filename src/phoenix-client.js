/**
 * phoenix-client.js — Phoenix API client adapter.
 *
 * SLEW needs Phoenix market data, trader state, funding and fills, plus the
 * Rise SDK for building orders and margin calculations.
 *
 * This module defines the interface SLEW depends on. Two implementations
 * are provided:
 *  - PhoenixMockClient — deterministic fixture-backed client for development,
 *    testing and demos (no API key required).
 *  - PhoenixLiveClient — skeleton for wiring to real Phoenix APIs once
 *    credentials and a real trader account are available.
 *
 * The rest of SLEW only imports `createPhoenixClient`, so swapping in the
 * live client is a one-line change.
 */

/** Trader position as returned by Phoenix. */
export class PhoenixPosition {
  constructor(data) {
    this.symbol = data.symbol
    this.side = data.side // 'long' | 'short'
    this.size = Number(data.size || 0)
    this.entryPrice = Number(data.entryPrice || 0)
    this.markPrice = Number(data.markPrice || data.entryPrice || 0)
    this.collateral = Number(data.collateral || 0)
    this.maintenanceMarginRate = Number(data.maintenanceMarginRate ?? 0.05)
    this.initialMarginRate = Number(data.initialMarginRate ?? 0.10)
  }
}

/** Account state as returned by Phoenix trader-state endpoint. */
export class PhoenixAccountState {
  constructor(data) {
    this.totalCollateral = Number(data.totalCollateral || 0)
    this.availableMargin = Number(data.availableMargin || 0)
    this.marginUsed = Number(data.marginUsed || 0)
    this.positions = (data.positions || []).map((p) => new PhoenixPosition(p))
    this.openOrders = (data.openOrders || []).map((o) => ({
      symbol: o.symbol,
      size: Number(o.size || 0),
      price: Number(o.price || 0),
      side: o.side,
    }))
  }
}

/**
 * Interface that SLEW depends on.
 * @interface PhoenixClient
 */
export class PhoenixClient {
  /** Fetch the trader's account state (positions, margin, open orders). */
  async getAccountState() {
    throw new Error('not implemented')
  }

  /** Fetch market data (mark price, index price, funding) for a symbol. */
  async getMarketData(symbol) {
    throw new Error('not implemented')
  }

  /** Fetch recent fills for the trader. */
  async getFills(symbol, limit = 50) {
    throw new Error('not implemented')
  }

  /** Fetch the live order book for a symbol (bids and asks). */
  async getOrderBook(symbol) {
    throw new Error('not implemented')
  }

  /** Fetch the trader's active stop-loss conditions. */
  async getStopOrders() {
    throw new Error('not implemented')
  }

  /** Fetch recent liquidation events for evidence-backed history. */
  async getLiquidationEvents(symbol, limit = 50) {
    throw new Error('not implemented')
  }

  /** Build and submit a reduce-only order via the Rise SDK. Returns the signed tx. */
  async submitReduceOnlyOrder(order) {
    throw new Error('not implemented')
  }
}

/**
 * Mock client backed by deterministic fixtures. Used for development, testing
 * and demos when no live Phoenix credentials are available.
 */
export class PhoenixMockClient extends PhoenixClient {
  constructor(fixtures = {}) {
    super()
    this.fixtures = fixtures
    this._submittedOrders = []
  }

  async getAccountState() {
    await this._delay(50)
    const data = this.fixtures.accountState || defaultAccountState
    return new PhoenixAccountState(data)
  }

  async getMarketData(symbol) {
    await this._delay(30)
    const markets = this.fixtures.markets || defaultMarkets
    return markets[symbol] || markets['ANT-PERP']
  }

  async getFills(symbol, limit = 50) {
    await this._delay(30)
    return this.fixtures.fills || defaultFills
  }

  async getOrderBook(symbol) {
    await this._delay(30)
    const books = this.fixtures.orderBooks || defaultOrderBooks
    return books[symbol] || books['ANT-PERP']
  }

  async getStopOrders() {
    await this._delay(30)
    return this.fixtures.stopOrders || defaultStopOrders
  }

  async getLiquidationEvents(symbol, limit = 50) {
    await this._delay(30)
    const events = this.fixtures.liquidationEvents || defaultLiquidationEvents
    return events.filter((e) => !symbol || e.symbol === symbol).slice(0, limit)
  }

  async submitReduceOnlyOrder(order) {
    await this._delay(100)
    const tx = {
      signature: 'mock_tx_' + Math.random().toString(36).slice(2, 12),
      symbol: order.symbol,
      side: order.side,
      size: order.size,
      type: 'reduce_only',
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      order,
    }
    this._submittedOrders.push(tx)
    return tx
  }

  _delay(ms) {
    return new Promise((r) => setTimeout(r, ms))
  }
}

/**
 * Skeleton live client. To wire to real Phoenix:
 *   1. Obtain Phoenix API credentials (API key / secret).
 *   2. Implement authenticated fetch against Phoenix's REST endpoints
 *      (market data, trader state, fills).
 *   3. Integrate the Rise SDK for order building and margin calculation.
 *   4. Sign and submit reduce-only orders via the trader's wallet.
 *
 * Until credentials exist, this client throws on every call so SLEW never
 * silently sends fake orders to mainnet.
 */
export class PhoenixLiveClient extends PhoenixClient {
  constructor({ apiKey, apiSecret, wallet, env = 'mainnet-beta' } = {}) {
    super()
    if (!apiKey || !apiSecret) {
      throw new Error(
        'PhoenixLiveClient requires apiKey and apiSecret. Use PhoenixMockClient for development.'
      )
    }
    this.apiKey = apiKey
    this.apiSecret = apiSecret
    this.wallet = wallet
    this.env = env
    this.baseURL = env === 'mainnet-beta'
      ? 'https://api.phoenix.trade'
      : 'https://api.devnet.phoenix.trade'
  }

  async getAccountState() {
    throw new Error(
      'PhoenixLiveClient.getAccountState not yet wired. Implement authenticated Phoenix REST call.'
    )
  }

  async getMarketData(symbol) {
    // Phoenix provides public market data via REST API.
    try {
      const res = await fetch(`https://perp-api.phoenix.trade/v1/markets/${symbol}`)
      if (!res.ok) throw new Error(`Phoenix market API: ${res.status}`)
      const data = await res.json()
      return {
        symbol,
        markPrice: Number(data.markPrice || data.price || 0),
        indexPrice: Number(data.indexPrice || data.markPrice || data.price || 0),
        fundingRate: Number(data.fundingRate || 0),
        priceBand: data.priceBand
          ? { lower: Number(data.priceBand.lower), upper: Number(data.priceBand.upper) }
          : null,
      }
    } catch (err) {
      throw new Error(
        `PhoenixLiveClient.getMarketData failed: ${err.message}. Check network and symbol.`
      )
    }
  }

  async getOrderBook(symbol) {
    // Phoenix provides public market data and order book via REST API.
    // No credentials required for read-only market data.
    try {
      const res = await fetch(`https://perp-api.phoenix.trade/v1/orderbook/${symbol}`)
      if (!res.ok) throw new Error(`Phoenix orderbook API: ${res.status}`)
      const data = await res.json()
      return {
        symbol,
        timestamp: data.timestamp || new Date().toISOString(),
        bids: (data.bids || []).map((b) => ({ price: Number(b[0]), size: Number(b[1]) })),
        asks: (data.asks || []).map((a) => ({ price: Number(a[0]), size: Number(a[1]) })),
      }
    } catch (err) {
      throw new Error(
        `PhoenixLiveClient.getOrderBook failed: ${err.message}. Check network and symbol.`
      )
    }
  }

  async getFills(symbol, limit = 50) {
    throw new Error(
      'PhoenixLiveClient.getFills not yet wired. Implement authenticated Phoenix REST call.'
    )
  }

  async submitReduceOnlyOrder(order) {
    throw new Error(
      'PhoenixLiveClient.submitReduceOnlyOrder not yet wired. Integrate Rise SDK + wallet signing.'
    )
  }
}

/**
 * Factory: choose mock or live client.
 * @param {Object} opts
 * @param {boolean} [opts.live=false] — use live client (requires credentials)
 * @param {Object} [opts.credentials] — { apiKey, apiSecret, wallet, env }
 * @param {Object} [opts.fixtures] — mock fixtures
 * @returns {PhoenixClient}
 */
export function createPhoenixClient(opts = {}) {
  if (opts.live) {
    return new PhoenixLiveClient(opts.credentials)
  }
  return new PhoenixMockClient(opts.fixtures)
}

// ---------------------------------------------------------------------------
// Default fixtures for development / demo
// ---------------------------------------------------------------------------

const defaultAccountState = {
  totalCollateral: 10000,
  availableMargin: 6000,
  marginUsed: 4000,
  positions: [
    {
      symbol: 'ANT-PERP',
      side: 'long',
      size: 1000,
      entryPrice: 91.20,
      markPrice: 91.20,
      collateral: 4000,
      maintenanceMarginRate: 0.05,
      initialMarginRate: 0.10,
    },
  ],
  openOrders: [],
}

const defaultMarkets = {
  'ANT-PERP': {
    symbol: 'ANT-PERP',
    markPrice: 91.20,
    indexPrice: 91.20,
    fundingRate: 0.0001,
    priceBand: { lower: 86.64, upper: 95.76 }, // +/- 5% weekend band
  },
}

const defaultFills = [
  {
    symbol: 'ANT-PERP',
    side: 'buy',
    size: 1000,
    price: 91.20,
    timestamp: new Date(Date.now() - 86400000).toISOString(),
  },
]

const defaultOrderBooks = {
  'ANT-PERP': {
    symbol: 'ANT-PERP',
    timestamp: new Date().toISOString(),
    // Bids sorted descending — a thin book with a large gap below the trigger
    bids: [
      { price: 91.10, size: 200 },
      { price: 90.95, size: 150 },
      { price: 90.80, size: 300 },
      { price: 90.50, size: 100 },
      { price: 89.00, size: 500 }, // below 10% slippage floor from 91.20 (82.08) — actually within band
      { price: 85.00, size: 200 },
    ],
    asks: [
      { price: 91.30, size: 200 },
      { price: 91.45, size: 150 },
      { price: 91.60, size: 300 },
      { price: 92.00, size: 100 },
    ],
  },
}

const defaultStopOrders = [
  {
    symbol: 'ANT-PERP',
    side: 'long', // position side being protected
    triggerPrice: 90.00,
    slippageCap: 0.10,
    size: 1000,
    status: 'active',
  },
]

const defaultLiquidationEvents = [
  {
    symbol: 'ANT-PERP',
    side: 'long',
    size: 800,
    price: 88.50,
    notional: 70800,
    timestamp: new Date(Date.now() - 172800000).toISOString(),
    transaction: '5Kg...xyz',
  },
  {
    symbol: 'SOL-PERP',
    side: 'long',
    size: 500,
    price: 140.00,
    notional: 70000,
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    transaction: '5Kg...abc',
  },
]
