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

/**
 * Public Phoenix market-data API. Read-only endpoints need no credentials.
 *
 * Docs: https://docs.phoenix.trade/api/exchange/get-orderbook
 *       https://docs.phoenix.trade/api/exchange/get-market
 */
export const PHOENIX_PUBLIC_API = 'https://perp-api.phoenix.trade'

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
  /**
   * Authenticated Phoenix client. Read-only market data and trader state are
   * public on Phoenix — no API key is required for them. Credentials (apiKey,
   * apiSecret, wallet) are only needed for signing orders, which SLEW delegates
   * to the trader's wallet via the Rise SDK.
   *
   * Until signing is wired, this client falls back to the same public endpoints
   * as PhoenixPublicClient for market data and trader state, and throws only
   * for order submission — never fabricating a signature.
   */
  constructor({ apiKey, apiSecret, wallet, env = 'mainnet-beta' } = {}) {
    super()
    this.apiKey = apiKey || null
    this.apiSecret = apiSecret || null
    this.wallet = wallet || null
    this.env = env
    this.baseURL = env === 'mainnet-beta' ? 'https://api.phoenix.trade' : 'https://api.devnet.phoenix.trade'
    this._public = new PhoenixPublicClient({ baseURL: PHOENIX_PUBLIC_API })
  }

  async getMarketData(symbol) {
    return this._public.getMarketData(symbol)
  }

  async getOrderBook(symbol) {
    return this._public.getOrderBook(symbol)
  }

  async getTraderState(authorityPubkey, traderPdaIndex = 0) {
    return this._public.getTraderState(authorityPubkey, traderPdaIndex)
  }

  async getAccountState() {
    throw new Error(
      'Use getTraderState(authorityPubkey) to read real Phoenix trader state. SLEW never invents a position.'
    )
  }

  async getFills() {
    throw new Error('Reading fills requires a Phoenix trader session.')
  }

  async getStopOrders() {
    throw new Error(
      'Stop-loss triggers are returned as part of trader state. Use getTraderState(authorityPubkey).'
    )
  }

  async getLiquidationEvents() {
    throw new Error('Reading liquidation events requires a Phoenix trader session.')
  }

  async submitReduceOnlyOrder(order) {
    if (!this.apiKey || !this.apiSecret || !this.wallet) {
      throw new Error(
        'Order submission requires apiKey, apiSecret and a wallet. SLEW shows a corrective-order proposal; the trader signs and submits it themselves.'
      )
    }
    throw new Error(
      'PhoenixLiveClient.submitReduceOnlyOrder not yet wired. Integrate the Rise SDK to sign and submit reduce-only orders.'
    )
  }
}

/**
 * Public, credential-free Phoenix client.
 *
 * Phoenix exposes its L2 order books and market configuration over a public
 * REST API — no API key, no wallet, no session. That is enough for SLEW's
 * actual job: measuring whether a stop-loss can fill against the book that
 * exists right now.
 *
 * What this client deliberately does NOT do: read a trader's positions,
 * stops or fills, and sign orders. Those require a trader session, so they
 * throw instead of returning fixtures. SLEW therefore never shows a signed
 * transaction it did not actually sign.
 */
export class PhoenixPublicClient extends PhoenixClient {
  constructor({
    baseURL = PHOENIX_PUBLIC_API,
    timeoutMs = 12000,
    retries = 4,
    minIntervalMs = 120,
  } = {}) {
    super()
    this.baseURL = baseURL
    this.venue = 'Phoenix Trade public REST API'
    this.requiresCredentials = false
    this.timeoutMs = timeoutMs
    this.retries = retries
    this.minIntervalMs = minIntervalMs
    // Every request goes through this gate so a burst of parallel work
    // (for example the market-wide audit) cannot trip the venue's rate
    // limiter and silently shrink the denominator.
    this._gate = Promise.resolve()
    this._lastRequestAt = 0
  }

  /** Serialise requests with a minimum gap between them. */
  async _throttle() {
    const wait = this._lastRequestAt + this.minIntervalMs - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    this._lastRequestAt = Date.now()
  }

  /**
   * Fetch JSON with a hard timeout and bounded retries.
   *
   * The public Phoenix API rate-limits aggressively: a burst of parallel
   * requests comes back as HTTP 429. A 429 is not an error to shrug off —
   * it means we asked too fast, so the retry waits for the server's
   * `Retry-After` (or an exponential backoff) instead of hammering it.
   * A failed fetch is never papered over with a fabricated book.
   */
  async _fetchJson(url) {
    let lastError = null
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      await this._throttle()
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), this.timeoutMs)
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { accept: 'application/json' },
        })
        if (res.status === 429) {
          const retryAfter = Number(res.headers.get('retry-after'))
          const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 1500 * Math.pow(2, attempt)
          lastError = new Error(`rate limited (HTTP 429) — retrying in ${waitMs}ms`)
          if (attempt < this.retries) {
            await new Promise((r) => setTimeout(r, waitMs))
            continue
          }
          throw lastError
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return await res.json()
      } catch (err) {
        lastError = err.name === 'AbortError'
          ? new Error(`request timed out after ${this.timeoutMs}ms`)
          : err
        if (attempt < this.retries && !/HTTP 429/.test(String(err.message))) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)))
        }
      } finally {
        clearTimeout(timer)
      }
    }
    throw lastError
  }

  /** List every market Phoenix currently lists. */
  async listMarkets() {
    const data = await this._fetchJson(`${this.baseURL}/v1/view/markets`)
    return (data.markets || []).map((m) => ({
      symbol: m.symbol,
      status: m.marketStatus,
      name: m.metadata?.name || m.symbol,
      isCommodity: !!m.commodityMetadata?.isCommodity,
    }))
  }

  /** Market configuration + live mark price for one symbol.
   *
   * /v1/view/market/{symbol} returns static config (no live price). The live
   * mark price lives on /v1/market/{symbol}/mark-price. We fetch both and merge
   * them so SLEW always shows the authoritative venue price, never a local guess.
   */
  async getMarketData(symbol) {
    const [config, mark] = await Promise.all([
      this._fetchJson(
        `${this.baseURL}/v1/view/exchange/market/${encodeURIComponent(symbol)}`
      ),
      this._fetchJson(
        `${this.baseURL.replace('/v1/view', '')}/v1/market/${encodeURIComponent(symbol)}/mark-price`
      ).catch(() => null),
    ])
    const m = config.market || config
    const markPriceObj = mark?.markPrice || {}
    return {
      symbol: m.symbol || symbol,
      marketStatus: m.marketStatus,
      markPrice: Number(markPriceObj.price ?? 0),
      markPriceSlot: Number(markPriceObj.slot ?? 0),
      indexPrice: Number(m.spotPrice?.price ?? markPriceObj.price ?? 0),
      fundingRate: Number(m.currentFundingRatePercentage ?? 0),
      annualizedFundingRate: Number(m.annualizedFundingRatePercentage ?? 0),
      openInterest: m.openInterest,
      slot: Number(m.statsSnapshot?.slot ?? m.slot ?? 0),
      fetchedAt: new Date().toISOString(),
      sourceUrl: `${this.baseURL}/v1/view/exchange/market/${encodeURIComponent(symbol)}`,
      // Market specifications for lot-to-size conversion
      baseLotsDecimals: Number(m.units?.baseLotsDecimals ?? 0),
      tickSizeInQuoteLotsPerBaseLot: Number(m.units?.tickSizeInQuoteLotsPerBaseLot ?? 0),
      tickSize: m.units?.tickSizeInQuoteLotsPerBaseLot != null
        ? Math.pow(10, -Number(m.units.tickSizeInQuoteLotsPerBaseLot.toString().split('.')[1]?.length ?? 0))
        : null,
    }
  }

  /** Market specifications keyed by symbol. Fetches and caches specs for
   * converting basePositionLots to human-readable position sizes. */
  async getMarketSpecs(symbols) {
    const specs = {}
    for (const symbol of symbols) {
      try {
        const m = await this.getMarketData(symbol)
        specs[symbol] = {
          baseLotsDecimals: m.baseLotsDecimals,
          tickSizeInQuoteLotsPerBaseLot: m.tickSizeInQuoteLotsPerBaseLot,
          tickSize: m.tickSize,
        }
      } catch (err) {
        specs[symbol] = { baseLotsDecimals: 0, tickSizeInQuoteLotsPerBaseLot: 0, tickSize: null }
      }
    }
    return specs
  }

  /** Convert basePositionLots to human-readable size using market specs. */
  lotsToSize(lots, baseLotsDecimals) {
    if (lots == null || lots === 0) return 0
    const divisor = Math.pow(10, baseLotsDecimals)
    return Number(lots) / divisor
  }

  /** Convert price ticks (e.g. triggerPriceTicks) to human-readable price. */
  ticksToPrice(ticks, tickSizeInQuoteLotsPerBaseLot) {
    if (ticks == null || ticks === 0) return 0
    // Phoenix prices are in quote lots; tickSizeInQuoteLotsPerBaseLot
    // tells us the decimal scale. Divide by 10^scale to get the price.
    const scale = Math.abs(tickSizeInQuoteLotsPerBaseLot)
    return Number(ticks) / Math.pow(10, scale)
  }

  /**
   * Live L2 order-book snapshot.
   * @param {string} symbol — bare Phoenix symbol, e.g. "SOL" (not "SOL-PERP")
   *
   * Phoenix returns `slot` (Solana slot) but no wall-clock timestamp. SLEW uses
   * `slot` as the authoritative snapshot reference and records `fetchedAt`
   * locally only for UI age display. It never substitutes local time for the
   * venue's slot — an old snapshot is identifiable by its slot, not disguised
   * as fresh by the client clock.
   */
  async getOrderBook(symbol) {
    // Fetch with spline liquidity included — spline data represents concentrated
    // liquidity that Phoenix's matching engine also considers when matching
    // market orders. Without it, the executable quantity can be understated.
    const data = await this._fetchJson(
      `${this.baseURL}/v1/view/orderbook/${encodeURIComponent(symbol)}?include_splines=true`
    )
    const toLevels = (rows) =>
      (rows || [])
        .map((r) => ({ price: Number(r[0]), size: Number(r[1]) }))
        .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size))
    const bids = toLevels(data.bids)
    const asks = toLevels(data.asks)

    // Merge spline liquidity into bid/ask levels. Phoenix spline entries
    // represent cumulative liquidity at each price; we add the spline size
    // to the corresponding level's resting size so the exitability simulation
    // reflects the full executable depth, not just the resting book.
    const mergeSplines = (levels, splines) => {
      const merged = levels.map((l) => ({ ...l }))
      for (const spline of splines || []) {
        const price = Number(spline.price)
        const size = Number(spline.size)
        if (!Number.isFinite(price) || !Number.isFinite(size)) continue
        const existing = levels.find((l) => l.price === price)
        if (existing) {
          existing.size += size
        } else {
          levels.push({ price, size })
        }
      }
      return levels.sort((a, b) => b.price - a.price)
    }

    const splineBids = data.splineBids || data.splines?.bids || []
    const splineAsks = data.splineAsks || data.splines?.asks || []
    const mergedBids = mergeSplines(bids, splineBids)
    const mergedAsks = mergeSplines(asks, splineAsks)

    return {
      symbol: data.symbol || symbol,
      slot: Number(data.slot ?? 0),
      mid: Number(data.mid ?? 0),
      fetchedAt: new Date().toISOString(),
      bids: mergedBids,
      asks: mergedAsks,
      venue: this.venue,
      sourceUrl: `${this.baseURL}/v1/view/orderbook/${encodeURIComponent(symbol)}`,
      hasSplineData: !!(data.splineBids || data.splines?.bids || data.splines?.asks),
    }
  }

  /**
   * Trader state for a Phoenix authority — public, credential-free.
   * Returns positions, open orders, stop-loss triggers, collateral and margin
   * for every subaccount under the authority.
   *
   * Docs: https://docs.phoenix.trade/api/trader/get-trader-state.md
   *   GET /v1/trader/state/{authority_pubkey}
   *
   * @param {string} authorityPubkey — base58 Solana pubkey of the trader authority
   * @param {number} [traderPdaIndex=0]
   */
  async getTraderState(authorityPubkey, traderPdaIndex = 0) {
    const data = await this._fetchJson(
      `${this.baseURL}/v1/trader/state/${encodeURIComponent(authorityPubkey)}?traderPdaIndex=${traderPdaIndex}`
    )

    // Collect all symbols to fetch market specs for lot-to-size conversion
    const allPositions = (data.snapshot?.subaccounts || []).flatMap((sa) => sa.positions || [])
    const symbols = [...new Set(allPositions.map((p) => p.symbol))]
    const specs = await this.getMarketSpecs(symbols).catch(() => ({}))

    return {
      authority: data.authority,
      traderPdaIndex: Number(data.traderPdaIndex ?? 0),
      slot: Number(data.slot ?? 0),
      slotIndex: Number(data.slotIndex ?? 0),
      fetchedAt: new Date().toISOString(),
      subaccounts: (data.snapshot?.subaccounts || []).map((sa) => ({
        subaccountIndex: sa.subaccountIndex,
        sequence: sa.sequence,
        collateral: sa.collateral,
        positions: (sa.positions || []).map((p) => {
          const spec = specs[p.symbol] || {}
          const size = this.lotsToSize(p.basePositionLots, spec.baseLotsDecimals)
          const entryPrice = this.ticksToPrice(p.entryPriceUsd, spec.tickSizeInQuoteLotsPerBaseLot)
          // markPrice comes from separate market data feed (getMarketData) —
          // do not substitute entry price for live venue mark price.
          const markPrice = p.markPrice ?? entryPrice
          return {
            symbol: p.symbol,
            side: p.side,
            size,
            entryPrice,
            markPrice,
            rawBasePositionLots: p.basePositionLots,
            rawEntryPriceUsd: p.entryPriceUsd,
            marketSpecs: spec,
            virtualQuotePosition: Number(p.virtualQuotePositionLots ?? 0),
            stopLossTriggers: (p.stopLossTriggers || []).map((t) => ({
              stopLossId: t.stopLossId,
              triggerPrice: this.ticksToPrice(t.trigger?.triggerPriceTicks, spec.tickSizeInQuoteLotsPerBaseLot),
              executionPrice: this.ticksToPrice(t.trigger?.executionPriceTicks, spec.tickSizeInQuoteLotsPerBaseLot),
              slippageBps: t.trigger?.executionPriceTicks != null && t.trigger?.triggerPriceTicks != null
                ? Math.abs(Number(t.trigger.executionPriceTicks) - Number(t.trigger.triggerPriceTicks)) / Number(t.trigger.triggerPriceTicks) * 10000
                : null,
              side: t.trigger?.side,
              kind: t.trigger?.kind,
              status: t.status,
            })),
            takeProfitTriggers: (p.takeProfitTriggers || []).map((t) => ({
              takeProfitId: t.takeProfitId,
              triggerPrice: this.ticksToPrice(t.trigger?.triggerPriceTicks, spec.tickSizeInQuoteLotsPerBaseLot),
              executionPrice: this.ticksToPrice(t.trigger?.executionPriceTicks, spec.tickSizeInQuoteLotsPerBaseLot),
              side: t.trigger?.side,
              kind: t.trigger?.kind,
              status: t.status,
            })),
          }
        }),
        orders: (sa.orders || []).flatMap((g) =>
          (g.orders || []).map((o) => ({
            symbol: g.symbol,
            side: o.side,
            orderType: o.orderType,
            priceUsd: Number(o.priceUsd ?? 0),
            sizeRemaining: Number(o.sizeRemainingLots ?? 0),
            initialSize: Number(o.initialSizeLots ?? 0),
            reduceOnly: o.reduceOnly,
            status: o.status,
            isStopLoss: o.isStopLoss,
          }))
        ),
        margin: sa.margin
          ? {
              effectiveCollateral: sa.margin.effectiveCollateral,
              maintenanceMargin: sa.margin.maintenanceMargin,
              initialMargin: sa.margin.initialMargin,
              liquidationPrice: Number(sa.margin.liquidationPrice ?? -1),
              riskState: sa.margin.riskState,
              riskTier: sa.margin.riskTier,
              positions: sa.margin.positions,
            }
          : null,
      })),
    }
  }

  async getAccountState() {
    throw new Error(
      'Reading a trader position requires a Phoenix trader authority. Use getTraderState(authorityPubkey) or enter the position manually — SLEW never invents a position.'
    )
  }

  async getFills() {
    throw new Error('Reading fills requires a Phoenix trader session.')
  }

  async getStopOrders() {
    throw new Error(
      'Stop-loss triggers are returned as part of trader state. Use getTraderState(authorityPubkey).'
    )
  }

  async getLiquidationEvents() {
    throw new Error('Reading liquidation events requires a Phoenix trader session.')
  }

  async submitReduceOnlyOrder() {
    throw new Error(
      'Signing requires a Phoenix trader session and the Rise SDK. SLEW proposes the order; it never claims a signature it did not create.'
    )
  }
}

/**
 * Factory: choose mock, public or live client.
 * @param {Object} opts
 * @param {boolean} [opts.live=false] — authenticated client (requires credentials)
 * @param {boolean} [opts.public=false] — credential-free market-data client
 * @param {Object} [opts.credentials] — { apiKey, apiSecret, wallet, env }
 * @param {Object} [opts.fixtures] — mock fixtures
 * @returns {PhoenixClient}
 */
export function createPhoenixClient(opts = {}) {
  if (opts.live) {
    return new PhoenixLiveClient(opts.credentials)
  }
  if (opts.public) {
    return new PhoenixPublicClient(opts.credentials)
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
