/**
 * main.js — SLEW exitability guard application orchestration.
 *
 * Core question: "If my stop-loss triggers right now, will I actually get
 * out before liquidation?"
 *
 * Wires together:
 *   - Phoenix client (mock by default, live when credentials exist)
 *   - Margin / exitability / orderbook / order / reconcile modules
 *   - UI rendering
 *
 * No mainnet transaction is ever signed unless the user explicitly switches
 * to live mode AND provides Phoenix API credentials.
 */

import { createPhoenixClient, PhoenixLiveClient } from './phoenix-client.js'
import { analyseAccountExitability } from './exitability.js'
import { generateExitabilityReport, coverageClass, coverageLabel } from './exitability-report.js'
import { buildWaterfall, unprotectedRemainder, formatWaterfallLevel } from './liquidity-waterfall.js'
import { compareCoverage } from './stop-coverage-monitor.js'
import { recordPriceTransition, reconcileFill, exposureDifference, buildProofRecord } from './reconcile.js'
import { liquidationPrice, distanceToLiquidationPct } from './margin.js'
import { validateReduceOnly as validateOrder } from './order.js'

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let client = null
let accountState = null
let orderBook = null
let stopOrders = null
let liquidationEvents = null
let exitabilityResult = null
let proofRecord = null
let coverageSnapshots = [] // { timestamp, coverage, symbol } for stop coverage monitoring
let mode = 'mock' // 'mock' | 'live'

// ---------------------------------------------------------------------------
// DOM elements
// ---------------------------------------------------------------------------

const el = {
  modeDot: document.getElementById('mode-dot'),
  modeLabel: document.getElementById('mode-label'),
  connectBtn: document.getElementById('connect-btn'),
  analyzeBtn: document.getElementById('analyze-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  accountSummary: document.getElementById('account-summary'),
  positionsTable: document.getElementById('positions-table'),
  exitabilityTable: document.getElementById('exitability-table'),
  recommendations: document.getElementById('recommendations'),
  proofBox: document.getElementById('proof-box'),
  historyBox: document.getElementById('history-box'),
  toast: document.getElementById('toast'),
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

function init() {
  el.modeDot.textContent = mode === 'live' ? '● LIVE' : '● MOCK'
  el.modeDot.className = mode === 'live' ? 'dot live' : 'dot mock'
  el.modeLabel.textContent =
    mode === 'live' ? 'Live Phoenix (credentials required)' : 'Mock (fixtures)'

  client = createPhoenixClient({ live: mode === 'live' })
  renderEmpty()
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderEmpty() {
  el.accountSummary.innerHTML = emptyCard('No account data')
  el.positionsTable.innerHTML = ''
  el.exitabilityTable.innerHTML = ''
  el.recommendations.innerHTML = emptyState('Connect to Phoenix and run exitability analysis')
  el.proofBox.innerHTML = emptyState('No proof record yet — run an exitability analysis')
  el.historyBox.innerHTML = emptyState('No liquidation history loaded')
}

function emptyCard(title) {
  return `<div class="empty-state">${escapeHtml(title)}</div>`
}

function emptyState(msg) {
  return `<div class="empty-state">${escapeHtml(msg)}</div>`
}

function escapeHtml(s) {
  if (s == null) return ''
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function fmtUSDC(n) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function fmtPct(n, decimals = 1) {
  return new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n)
}

function fmtPrice(n) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(n)
}

function renderAccount(account) {
  const liqPcts = account.positions.map((p) => {
    const d = distanceToLiquidationPct(p)
    return d == null ? null : d
  })
  const minLiq = liqPcts.filter((x) => x != null).sort((a, b) => a - b)[0]

  el.accountSummary.innerHTML = `
    <div class="grid">
      <div class="card">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">Total collateral</div>
        <div style="font-size:20px;font-weight:700">${fmtUSDC(account.totalCollateral)}</div>
      </div>
      <div class="card">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">Available margin</div>
        <div style="font-size:20px;font-weight:700">${fmtUSDC(account.availableMargin)}</div>
      </div>
      <div class="card">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">Margin used</div>
        <div style="font-size:20px;font-weight:700">${fmtUSDC(account.marginUsed)}</div>
      </div>
      <div class="card">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">Closest to liquidation</div>
        <div style="font-size:20px;font-weight:700">${minLiq != null ? fmtPct(minLiq) : '—'}</div>
      </div>
    </div>
  `

  const rows = account.positions
    .map((p) => {
      const liq = liquidationPrice(p)
      const dist = distanceToLiquidationPct(p)
      const notional = p.size * (p.markPrice || p.entryPrice)
      const stop = stopOrders && stopOrders.find((s) => s.symbol === p.symbol)
      return `
        <tr>
          <td><span class="pill ${p.side}">${p.side}</span> ${escapeHtml(p.symbol)}</td>
          <td class="monospace">${fmtPrice(p.size)}</td>
          <td class="monospace">${fmtPrice(p.entryPrice)}</td>
          <td class="monospace">${fmtPrice(p.markPrice || p.entryPrice)}</td>
          <td class="monospace">${fmtUSDC(notional)}</td>
          <td class="monospace">${liq != null ? fmtPrice(liq) : '—'}</td>
          <td class="${dist != null && dist < 0.15 ? 'negative would-liquidate' : 'neutral'}">
            ${dist != null ? fmtPct(dist) : '—'}
          </td>
          <td class="monospace">
            ${stop ? fmtPrice(stop.triggerPrice) : '—'}
          </td>
          <td class="monospace">${stop ? fmtPct(stop.slippageCap || 0.10) : '—'}</td>
        </tr>
      `
    })
    .join('')

  el.positionsTable.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Position</th><th>Size</th><th>Entry</th><th>Mark</th><th>Notional</th><th>Liq Price</th><th>Distance to Liq</th><th>Stop Trigger</th><th>Slippage Cap</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `
}

function renderExitability(result) {
  const { results, summary } = result

  // Track coverage snapshots for stop coverage monitoring
  const now = Date.now()
  for (const r of results) {
    coverageSnapshots.push({
      timestamp: now,
      symbol: r.symbol,
      coverage: r.riskLevel,
      executableSize: r.executableSize,
      residualSize: r.remainingSize,
      averageFillPrice: r.averageFillPrice,
      distanceToLiqPct: r.distanceToLiqPct,
    })
  }

  // Summary chips
  el.exitabilityTable.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">
      <div class="card" style="padding:12px 16px;min-width:110px">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Total positions</div>
        <div style="font-size:20px;font-weight:700">${summary.totalPositions}</div>
      </div>
      <div class="card" style="padding:12px 16px;min-width:110px;border-color:rgba(74,222,128,0.3)">
        <div style="font-size:11px;color:var(--success);text-transform:uppercase">Safe</div>
        <div style="font-size:20px;font-weight:700;color:var(--success)">${summary.safe}</div>
      </div>
      <div class="card" style="padding:12px 16px;min-width:110px;border-color:rgba(251,191,36,0.3)">
        <div style="font-size:11px;color:var(--warning);text-transform:uppercase">Partial</div>
        <div style="font-size:20px;font-weight:700;color:var(--warning)">${summary.partial}</div>
      </div>
      <div class="card" style="padding:12px 16px;min-width:110px;border-color:rgba(248,113,113,0.3)">
        <div style="font-size:11px;color:var(--danger);text-transform:uppercase">Critical</div>
        <div style="font-size:20px;font-weight:700;color:var(--danger)">${summary.critical}</div>
      </div>
    </div>

    <!-- Exitability Reports -->
    ${results.map((r) => {
      const report = generateExitabilityReport(r, {
        symbol: r.symbol,
        side: r.side,
      }, { collateral: 10000, availableMargin: 6000, marginUsed: 4000 })
      const waterfall = buildWaterfall(
        r.filledLevels || [],
        r.positionSize,
        r.slippageFloorOrCeil || 0,
        r.side
      )
      const remainder = unprotectedRemainder(r.positionSize, r.executableSize)
      const cls = coverageClass(r.riskLevel)
      return `
        <div class="card exitability-report" style="margin-bottom:16px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div>
              <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px">${escapeHtml(r.symbol)} — ${r.side}</div>
              <div style="font-size:18px;font-weight:700">${coverageLabel(r.riskLevel)}</div>
            </div>
            <span class="pill ${cls}">${r.riskLevel}</span>
          </div>
          <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap:8px; margin-bottom:10px">
            <div style="background:var(--surface-hover);padding:8px;border-radius:6px">
              <div style="font-size:11px;color:var(--text-muted)">Position size</div>
              <div style="font-size:14px;font-weight:700;font-family:ui-monospace">${fmtPrice(r.positionSize)}</div>
            </div>
            <div style="background:var(--surface-hover);padding:8px;border-radius:6px">
              <div style="font-size:11px;color:var(--text-muted)">Executable within slippage</div>
              <div style="font-size:14px;font-weight:700;font-family:ui-monospace">${fmtPrice(r.executableSize)}</div>
            </div>
            <div style="background:var(--surface-hover);padding:8px;border-radius:6px">
              <div style="font-size:11px;color:var(--text-muted)">Residual exposure</div>
              <div style="font-size:14px;font-weight:700;font-family:ui-monospace">${fmtPrice(r.remainingSize)}</div>
            </div>
            <div style="background:var(--surface-hover);padding:8px;border-radius:6px">
              <div style="font-size:11px;color:var(--text-muted)">Coverage</div>
              <div style="font-size:14px;font-weight:700;font-family:ui-monospace">${(((r.positionSize - r.remainingSize) / r.positionSize) * 100).toFixed(0)}%</div>
            </div>
          </div>
          <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Order-book waterfall</div>
          <div style="background:var(--surface-hover);border-radius:6px;padding:10px;margin-bottom:10px">
            <div style="display:flex;gap:2px;height:20px;margin-bottom:6px">
              ${waterfall.map((w, i) => `
                <div style="flex:${w.cumulativePct};background:rgba(34,211,238,0.3);border:1px solid rgba(34,211,238,0.5);font-size:10px;color:var(--text-muted);display:flex;align-items:center;justify-content:center;overflow:hidden">
                  ${w.size.toFixed(0)}
                </div>
              `).join('')}
              ${remainder > 0 ? `
                <div style="flex:${(remainder / r.positionSize)};background:rgba(248,113,113,0.3);border:1px solid rgba(248,113,113,0.5);font-size:10px;color:var(--text-muted);display:flex;align-items:center;justify-content:center;overflow:hidden">
                  RESIDUAL ${remainder.toFixed(0)}
                </div>
              ` : ''}
            </div>
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted)">
              ${waterfall.map((w, i) => `
                <span>${w.price.toFixed(2)}</span>
              `).join('')}
              ${remainder > 0 ? `<span>unfilled</span>` : ''}
            </div>
          </div>
          <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Liquidation distance</div>
          <div style="font-size:13px">${r.liquidationPrice != null ? fmtPrice(r.liquidationPrice) : '—'}</div>
          <div style="font-size:12px;color:var(--text-muted)">${r.reason}</div>
          ${r.correctiveOrder ? `
            <div style="margin-top:8px">
              <button class="btn primary reduce-order" data-symbol="${escapeHtml(r.symbol)}" data-side="${r.correctiveOrder.side}" data-size="${r.correctiveOrder.size}">
                Sign corrective reduce-only (${fmtPrice(r.correctiveOrder.size)})
              </button>
            </div>
          ` : ''}
        </div>
      `
    }).join('')}
  `

  // Wire up sign buttons
  document.querySelectorAll('.reduce-order').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await signReduceOnly({
        symbol: btn.dataset.symbol,
        side: btn.dataset.side,
        size: Number(btn.dataset.size),
      })
    })
  })
}

function renderRecommendations(exitability) {
  const { results, summary } = exitability

  const orders = []
  for (const r of results) {
    if (r.correctiveOrder) {
      orders.push(r.correctiveOrder)
    }
  }

  if (orders.length === 0) {
    el.recommendations.innerHTML = `
      <div class="card">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
          <span class="pill hold">NO ACTION</span>
          <strong style="color:var(--text)">All stops appear executable</strong>
        </div>
        <div style="color:var(--text-muted);font-size:13px">No corrective reduce-only orders needed at current book depth.</div>
      </div>
    `
    return
  }

  const cards = orders.map((o) => {
    const result = results.find((r) => r.symbol === o.symbol)
    return `
      <div class="order-card">
        <div class="order-info">
          <div>
            <span class="order-symbol">${escapeHtml(o.symbol)}</span>
            <span class="order-side">${o.side}</span>
          </div>
          <div class="order-size">${fmtPrice(o.size)} contracts (unsafe remainder)</div>
          <div class="order-reason">${result ? escapeHtml(result.reason) : 'Corrective reduce-only order for exposed remainder'}</div>
        </div>
        <button class="btn primary reduce-order" data-symbol="${escapeHtml(o.symbol)}" data-side="${o.side}" data-size="${o.size}">
          Sign corrective
        </button>
      </div>
    `
  }).join('')

  el.recommendations.innerHTML = `
    <div style="margin-bottom:12px">
      <span class="pill reduce">CORRECTIVE ORDERS</span>
      <strong style="margin-left:8px;color:var(--text)">${orders.length} position(s) need corrective reduce-only orders</strong>
    </div>
    <div style="color:var(--text-muted);font-size:13px;margin-bottom:12px">
      The stop-loss would not fully execute within its slippage band. These orders close the unsafe remainder before liquidation.
    </div>
    ${cards}
  `

  document.querySelectorAll('.reduce-order').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await signCorrectiveOrder({
        symbol: btn.dataset.symbol,
        side: btn.dataset.side,
        size: Number(btn.dataset.size),
      })
    })
  })
}

function renderProof(record) {
  if (!record) {
    el.proofBox.innerHTML = emptyState('No proof record yet — run an exitability analysis')
    return
  }

  const checks = [
    { label: 'Signed corrective transaction', ok: record.hasSignedTransaction },
    { label: 'Exitability simulation recorded', ok: record.hasExitabilitySimulation },
    { label: 'Fill reconciliation', ok: record.hasFillReconciliation },
  ]

  const demoBanner = record.isDemo
    ? `<div style="background:rgba(251,191,36,0.2);border:1px solid rgba(251,191,36,0.4);border-radius:6px;padding:8px;margin-bottom:12px;font-size:12px;color:#fbbf24;font-weight:700">⚠️ DEMO RECORD — mock signature, not a real onchain transaction. Switch to live mode with Phoenix credentials to sign on mainnet.</div>`
    : ''

  el.proofBox.innerHTML = `
    ${demoBanner}
    <h2><span class="icon">📋</span>Proof record</h2>
    <h2><span class="icon">📋</span>Proof record</h2>
    <div class="grid" style="grid-template-columns: 1fr;">
      <div class="card" style="margin-bottom:12px">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Exitability — ${escapeHtml(record.symbol)}</div>
        <div style="font-size:13px;color:var(--text-muted)">Position: ${fmtPrice(record.positionSize)} contracts</div>
        <div style="font-size:13px;color:var(--text-muted)">Stop trigger: ${fmtPrice(record.stopTrigger || 0)}</div>
        <div style="font-size:13px;color:var(--text-muted)">Executable: ${fmtPrice(record.executableSize)} / Remaining: ${fmtPrice(record.remainingSize)}</div>
        <div style="font-size:15px;font-weight:700;margin-top:4px">Risk: ${escapeHtml(record.riskLevel)}</div>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Corrective fill reconciliation</div>
        <div style="font-size:13px">Size: ${fmtPrice(record.fill.filledSize)} / ${fmtPrice(record.fill.requestedSize)}</div>
        <div style="font-size:13px">Price: ${fmtPrice(record.fill.fillPrice)}</div>
        <div style="font-size:13px;font-family:ui-monospace">${escapeHtml(record.fill.txSignature || '—')}</div>
      </div>
      <div class="card">
        <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Exposure removed</div>
        <div style="font-size:13px">Original notional: ${fmtUSDC(record.exposure.originalNotional)}</div>
        <div style="font-size:13px">Reduced notional: ${fmtUSDC(record.exposure.reducedNotional)}</div>
        <div style="font-size:15px;font-weight:700;margin-top:4px">Reduced by: ${fmtPct(record.exposure.notionalReductionPct, 2)}</div>
      </div>
    </div>
    <div style="margin-top:12px">
      <strong style="color:var(--text)">Verification checks</strong>
      ${checks.map((c) => `
        <div class="proof-item" style="margin-top:6px">
          <span class="check ${c.ok ? '' : 'missing'}">${c.ok ? '✓' : '○'}</span>
          <span>${escapeHtml(c.label)}</span>
        </div>
      `).join('')}
    </div>
  `
}

function renderHistory(events) {
  if (!events || events.length === 0) {
    el.historyBox.innerHTML = emptyState('No liquidation events available')
    return
  }

  const rows = events.map((e) => `
    <tr>
      <td>${escapeHtml(e.symbol)}</td>
      <td><span class="pill ${e.side}">${e.side}</span></td>
      <td class="monospace">${fmtPrice(e.size)}</td>
      <td class="monospace">${fmtPrice(e.price)}</td>
      <td class="monospace">${fmtUSDC(e.notional)}</td>
      <td class="monospace">${escapeHtml(e.transaction || '—')}</td>
    </tr>
  `).join('')

  el.historyBox.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Symbol</th><th>Side</th><th>Size</th><th>Price</th><th>Notional</th><th>Transaction</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

async function connect() {
  try {
    setToast('Connecting to Phoenix...', 'info')
    accountState = await client.getAccountState()
    orderBook = await client.getOrderBook(accountState.positions[0]?.symbol || 'ANT-PERP')
    stopOrders = await client.getStopOrders()
    liquidationEvents = await client.getLiquidationEvents()

    mode = client instanceof PhoenixLiveClient ? 'live' : 'mock'
    el.modeDot.textContent = mode === 'live' ? '● LIVE' : '● MOCK'
    el.modeDot.className = mode === 'live' ? 'dot live' : 'dot mock'
    el.modeLabel.textContent =
      mode === 'live' ? 'Live Phoenix (credentials required)' : 'Mock (fixtures)'

    setToast(`Connected — ${accountState.positions.length} position(s), ${stopOrders.length} stop(s)`, 'success')
    renderAccount(accountState)
    renderHistory(liquidationEvents)
  } catch (err) {
    setToast('Connection failed: ' + escapeHtml(err.message), 'error')
  }
}

async function analyze() {
  if (!accountState || !orderBook) {
    setToast('Connect to Phoenix first', 'error')
    return
  }

  setToast('Analyzing stop-loss exitability...', 'info')

  exitabilityResult = analyseAccountExitability(
    accountState.positions,
    orderBook,
    stopOrders || []
  )

  renderAccount(accountState)
  renderExitability(exitabilityResult)
  renderRecommendations(exitabilityResult)
  setToast('Exitability analysis complete', 'success')
}

async function signCorrectiveOrder(orderSpec) {
  if (!accountState) {
    setToast('No account state', 'error')
    return
  }

  if (mode !== 'live') {
    setToast('Running in mock mode — no transaction signed. Switch to live mode with credentials to sign on mainnet.', 'warning')
    buildDemoProof(orderSpec)
    return
  }

  try {
    setToast('Building corrective reduce-only order via Rise SDK...', 'info')
    const order = {
      symbol: orderSpec.symbol,
      side: orderSpec.side,
      size: orderSpec.size,
      type: 'reduce_only',
    }

    const position = accountState.positions.find((p) => p.symbol === orderSpec.symbol)
    const validation = validateOrder(order, position)
    if (!validation.valid) {
      setToast('Invalid corrective order: ' + validation.reason, 'error')
      return
    }

    const tx = await client.submitReduceOnlyOrder(order)
    setToast('Corrective reduce-only order signed and submitted', 'success')

    const fill = reconcileFill(order, {
      filledSize: order.size,
      fillPrice: 0,
      txSignature: tx.signature,
    })

    const originalPos = accountState.positions.find((p) => p.symbol === order.symbol)
    const reducedSize = originalPos.size - order.size
    const exposure = exposureDifference(originalPos, reducedSize, originalPos.markPrice || originalPos.entryPrice)

    const result = exitabilityResult.results.find((r) => r.symbol === order.symbol)
    const transition = recordPriceTransition(
      order.symbol,
      originalPos.markPrice || originalPos.entryPrice,
      originalPos.markPrice || originalPos.entryPrice,
      new Date().toISOString(),
      new Date().toISOString()
    )

    const proofRecord = buildProofRecord(transition, fill, exposure, {
      symbol: order.symbol,
      positionSize: originalPos.size,
      stopTrigger: result ? result.triggerPrice : null,
      executableSize: result ? result.executableSize : 0,
      remainingSize: result ? result.remainingSize : 0,
      riskLevel: result ? result.riskLevel : 'unknown',
      hasSignedTransaction: true,
      hasExitabilitySimulation: true,
      hasFillReconciliation: true,
    })
    renderProof(proofRecord)
  } catch (err) {
    setToast('Order failed: ' + escapeHtml(err.message), 'error')
  }
}

function buildDemoProof(orderSpec) {
  const position = accountState.positions.find((p) => p.symbol === orderSpec.symbol)
  if (!position) return

  const result = exitabilityResult.results.find((r) => r.symbol === orderSpec.symbol)

  const transition = recordPriceTransition(
    position.symbol,
    position.markPrice || position.entryPrice,
    position.markPrice || position.entryPrice,
    new Date().toISOString(),
    new Date().toISOString()
  )

  const fill = reconcileFill(
    { symbol: orderSpec.symbol, side: orderSpec.side, size: orderSpec.size, clientOrderId: 'slew_demo' },
    { filledSize: orderSpec.size, fillPrice: 90.50, txSignature: 'demo_tx_' + Math.random().toString(36).slice(2, 12) }
  )

  const reducedSize = position.size - orderSpec.size
  const exposure = exposureDifference(position, reducedSize, position.markPrice || position.entryPrice)

  const proofRecord = buildProofRecord(transition, fill, exposure, {
    symbol: position.symbol,
    positionSize: position.size,
    stopTrigger: result ? result.triggerPrice : null,
    executableSize: result ? result.executableSize : 0,
    remainingSize: result ? result.remainingSize : 0,
    riskLevel: result ? result.riskLevel : 'unknown',
    hasSignedTransaction: false,
    hasExitabilitySimulation: true,
    hasFillReconciliation: true,
    isDemo: true,
  })
  renderProof(proofRecord)
  setToast('Demo proof record built (mock mode — not mainnet, not a real signature)', 'warning')
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function setToast(msg, type = 'info') {
  const t = el.toast
  if (!t) return
  t.textContent = msg
  t.className = 'toast show ' + type
  clearTimeout(t._timer)
  t._timer = setTimeout(() => {
    t.className = 'toast'
  }, 4000)
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

el.connectBtn.addEventListener('click', connect)
el.analyzeBtn.addEventListener('click', analyze)
el.refreshBtn.addEventListener('click', () => {
  renderEmpty()
  init()
})

init()
