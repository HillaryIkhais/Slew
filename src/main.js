/**
 * main.js — SLEW live exitability workbench.
 *
 * Core question: "Your stop-loss triggered. How much of your position
 * actually closed — and is that coverage deteriorating while you watch?"
 *
 * SLEW walks the real Phoenix L2 order book and computes what a stop-loss
 * would actually fill inside its slippage band, and how much exposure is
 * left over. It also monitors coverage over time and flags when a stop that
 * was safe when configured can no longer close the position.
 *
 * Data sources, all live and public (no credentials required):
 *   GET https://perp-api.phoenix.trade/v1/view/markets
 *   GET https://perp-api.phoenix.trade/v1/view/exchange/market/{symbol}
 *   GET https://perp-api.phoenix.trade/v1/market/{symbol}/mark-price
 *   GET https://perp-api.phoenix.trade/v1/view/orderbook/{symbol}
 *   GET https://perp-api.phoenix.trade/v1/trader/state/{authority_pubkey}
 *
 * What is NOT faked:
 *   - No order book is ever generated. If Phoenix is unreachable, SLEW says so.
 *   - No order is ever signed. A corrective order is shown as a proposal.
 *   - Every snapshot carries its Solana slot and source URL. Slot is the
 *     authoritative freshness reference; local time is only a UI convenience.
 */

import { PhoenixPublicClient } from './phoenix-client.js'
import { analyseExitability } from './exitability.js'
import { buildWaterfall, unprotectedRemainder } from './liquidity-waterfall.js'
import { compareCoverage } from './stop-coverage-monitor.js'
import { runExitabilityAudit } from './market-audit.js'
import { createDepthCanvas } from './depth-canvas.js'
import { calculateFragilityCurve, formatScenario } from './liquidity-fragility.js'

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const client = new PhoenixPublicClient()

// Auto-refresh interval (ms). 0 = manual refresh only.
const AUTO_REFRESH_MS = 10000
// Maximum slot-age before coverage classifications are treated as stale.
// Phoenix blocks are ~400ms; 150 slots ≈ 1 minute.
const STALE_SLOT_GAP = 150

const state = {
  markets: [],
  book: null,
  market: null,
  snapshotAt: null,
  snapshotSlot: null,
  analysis: null,
  coverageHistory: [], // { slot, coverage, executableSize, residualSize, timestamp }
  loading: false,
  autoPrice: false,
  autoRefresh: true,
  refreshTimer: null,
  traderState: null,
  authorityPubkey: '',
  // When set, the position size is derived from this notional at the live
  // mark price (see PRESETS). Null means the trader's own size is used.
  targetNotional: null,
}

const el = {
  modeDot: document.getElementById('mode-dot'),
  modeLabel: document.getElementById('mode-label'),
  loadBookBtn: document.getElementById('load-book-btn'),
  loadBookBtn2: document.getElementById('load-book-btn-2'),
  resetBtn: document.getElementById('reset-btn'),
  presetDeep: document.getElementById('preset-deep'),
  presetThin: document.getElementById('preset-thin'),
  symbol: document.getElementById('symbol'),
  side: document.getElementById('side'),
  size: document.getElementById('size'),
  entryPrice: document.getElementById('entryPrice'),
  triggerPrice: document.getElementById('triggerPrice'),
  slippageCap: document.getElementById('slippageCap'),
  collateral: document.getElementById('collateral'),
  venueLiq: document.getElementById('venueLiq'),
  authorityInput: document.getElementById('authority-input'),
  loadTraderBtn: document.getElementById('load-trader-btn'),
  bookMeta: document.getElementById('book-meta'),
  bookTable: document.getElementById('book-table'),
  verdictBox: document.getElementById('verdict-box'),
  proposalBox: document.getElementById('proposal-box'),
  coverageTrend: document.getElementById('coverage-trend'),
  refreshToggle: document.getElementById('refresh-toggle'),
  auditBox: document.getElementById('audit-box'),
  auditStatus: document.getElementById('audit-status'),
  runAuditBtn: document.getElementById('run-audit-btn'),
  depthCanvas: document.getElementById('depth-canvas'),
  instrumentMeta: document.getElementById('instrument-meta'),
  fragilityBtn: document.getElementById('run-fragility-btn'),
  fragilityStatus: document.getElementById('fragility-status'),
  fragilityBox: document.getElementById('fragility-box'),
  toast: document.getElementById('toast'),
}

// The signature visual: the exit-depth profile. It is fed the same book and
// the same verdict as the numbers beneath it, so the picture and the text
// can never disagree.
const depth = createDepthCanvas(el.depthCanvas)

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

// HTML-escape dynamic values before injecting them into innerHTML.
// Entity strings are assembled at runtime so they can never be mangled by
// an editor/transport that decodes HTML entities in source files.
const HTML_ENTITIES = {
  '&': '&' + 'amp;',
  '<': '&' + 'lt;',
  '>': '&' + 'gt;',
  '"': '&' + 'quot;',
  "'": '&' + '#39;',
}

function escapeHtml(s) {
  if (s == null) return ''
  return String(s).replace(/[&<>"']/g, (c) => HTML_ENTITIES[c])
}

function fmtNum(n, decimals = 2) {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function fmtCompact(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  const v = Number(n)
  if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2) + 'B'
  if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(2) + 'M'
  if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(2) + 'K'
  return v.toFixed(2)
}

function fmtPrice(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  const v = Number(n)
  const decimals = v >= 1000 ? 2 : v >= 1 ? 3 : 6
  return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtPct(n, decimals = 1) {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  return (Number(n) * 100).toFixed(decimals) + '%'
}

function fmtAge(ms) {
  if (ms == null) return '—'
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return s + 's ago'
  return Math.floor(s / 60) + 'm ' + (s % 60) + 's ago'
}

function setToast(msg, type = 'info') {
  const t = el.toast
  if (!t) return
  t.textContent = msg
  t.className = 'toast show ' + type
  clearTimeout(t._timer)
  t._timer = setTimeout(() => { t.className = 'toast' }, 5000)
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

async function init() {
  renderEmpty()
  el.symbol.innerHTML = '<option value="">Loading Phoenix markets…</option>'
  try {
    state.markets = await client.listMarkets()
    const options = state.markets
      .filter((m) => m.status === 'active')
      .map((m) => `<option value="${escapeHtml(m.symbol)}">${escapeHtml(m.symbol)} — ${escapeHtml(m.name)}</option>`)
      .join('')
    el.symbol.innerHTML = options || '<option value="">No active markets</option>'
    setToast(`Loaded ${state.markets.length} live Phoenix markets`, 'success')
  } catch (err) {
    el.symbol.innerHTML = '<option value="">Phoenix markets unavailable</option>'
    setToast('Could not load Phoenix markets: ' + err.message, 'error')
  }
  await applyPreset('deep', false)
  startAutoRefresh()
  loadStoredAudit()
}

// ---------------------------------------------------------------------------
// Market-wide exitability audit
// ---------------------------------------------------------------------------

/**
 * The audit is the systemic evidence: one thin market is an anecdote, but
 * "N of M measurable markets could not absorb a standard position inside a
 * normal slippage band" is a finding.
 *
 * Two modes, both real:
 *   - "Load the last recorded audit" reads the JSON artefact that
 *     scripts/run-audit.mjs wrote. It is a past run, clearly labelled as
 *     such, with the time it was taken.
 *   - "Run live audit" re-runs it right now against the venue.
 */
async function loadStoredAudit() {
  el.auditStatus.textContent = 'Loading the last recorded audit…'
  try {
    const res = await fetch('/demo/exitability-audit.json', { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const result = await res.json()
    renderAudit(result, { live: false })
    el.auditStatus.textContent = `Recorded audit · ${new Date(result.meta.finishedAt).toLocaleString('en-US')} · press “Run live audit” to re-measure.`
  } catch (err) {
    el.auditStatus.textContent = ''
    el.auditBox.innerHTML =
      '<div class="empty-state">No recorded audit yet. Press “Run live audit across all Phoenix markets”.</div>'
  }
}

async function runAudit() {
  el.runAuditBtn.disabled = true
  el.auditStatus.textContent = 'Running against the live Phoenix API — this takes about a minute.'
  el.auditBox.innerHTML = '<div class="empty-state">Fetching every active market and its live order book…</div>'
  try {
    const result = await runExitabilityAudit(client, {
      notionalUsd: 50000,
      slippageCap: 0.01,
      concurrency: 3,
    })
    renderAudit(result, { live: true })
    el.auditStatus.textContent = `Live run finished ${new Date().toLocaleTimeString('en-US')}.`
    setToast(
      `Audit complete: ${result.summary.pctWouldNotFullyFill}% of ${result.summary.marketsWithBook} markets would not fully fill`,
      'warning'
    )
  } catch (err) {
    el.auditStatus.textContent = ''
    el.auditBox.innerHTML =
      `<div class="banner banner--danger">Audit failed: ${escapeHtml(err.message)}</div>`
    setToast('Audit failed: ' + err.message, 'error')
  } finally {
    el.runAuditBtn.disabled = false
  }
}

function renderAudit(result, { live }) {
  const s = result.summary
  const m = result.meta
  const denom = s.marketsWithBook || 1

  const headline = `
    <div class="banner ${s.counts.partial + s.counts.none > 0 ? 'warning' : 'success'}">
      <b>A $${m.notionalUsd.toLocaleString('en-US')} long exit, allowed to slip ${(m.slippageCap * 100).toFixed(1)}%,
      could not fully fill in ${s.counts.partial + s.counts.none} of the ${s.marketsWithBook}
      measurable Phoenix perp markets (${s.pctWouldNotFullyFill}%).</b>
      ${s.counts.none > 0
        ? `In ${s.counts.none} market${s.counts.none === 1 ? '' : 's'} it could not fill <b>any</b> of it.`
        : ''}
      Total notional left exposed across the audit: <b>$${s.totalUnfilledNotionalUsd.toLocaleString('en-US')}</b>.
    </div>`

  const metrics = `
    <div class="audit-headline">
      <div class="verdict__cell">
        <div class="verdict__label">Would fully fill</div>
        <div class="verdict__value good">${s.counts.full} <span class="tiny muted">/ ${s.marketsWithBook}</span></div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Partial fill</div>
        <div class="verdict__value warn">${s.counts.partial} <span class="tiny muted">/ ${s.marketsWithBook}</span></div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">No fill at all</div>
        <div class="verdict__value bad">${s.counts.none} <span class="tiny muted">/ ${s.marketsWithBook}</span></div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Exposed notional</div>
        <div class="verdict__value bad">$${fmtCompact(s.totalUnfilledNotionalUsd)}</div>
      </div>
    </div>`

  const rows = result.rows
    .filter((r) => !r.error && r.markPrice > 0)
    .sort((a, b) => a.fillRatio - b.fillRatio)
    .slice(0, 12)
    .map(
      (r) => `
      <tr data-symbol="${escapeHtml(r.symbol)}" data-verdict="${escapeHtml(r.verdict)}">
        <td class="mono">${escapeHtml(r.symbol)}</td>
        <td class="v-${escapeHtml(r.verdict)}">${escapeHtml(r.verdict)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="fill-bar"><span style="width:${Math.max(0, Math.min(100, r.fillRatio * 100)).toFixed(1)}%"></span></div>
            <span class="mono tiny">${(r.fillRatio * 100).toFixed(1)}%</span>
          </div>
        </td>
        <td class="mono">$${Math.round(r.unfilledNotionalUsd).toLocaleString('en-US')}</td>
        <td class="mono">$${Math.round(r.depthUsd1pct).toLocaleString('en-US')}</td>
        <td class="mono tiny muted">${escapeHtml(String(r.slot ?? '—'))}</td>
      </tr>`
    )
    .join('')

  const noBook = result.rows
    .filter((r) => r.error)
    .map((r) => escapeHtml(r.symbol))
    .join(', ')

  el.auditBox.innerHTML = `
    ${headline}
    ${metrics}
    <div class="table-scroll">
      <table class="audit-table">
        <thead>
          <tr>
            <th>Market</th>
            <th>Stop verdict</th>
            <th>Fill at stop</th>
            <th>Left exposed</th>
            <th>Bid depth ≤1%</th>
            <th>Slot</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="source-line" style="margin-top:12px">
      ${live ? 'LIVE RUN' : 'RECORDED RUN'} · ${escapeHtml(m.venue)} · ${escapeHtml(m.sourceUrl)} ·
      taken ${escapeHtml(m.finishedAt)} · ${s.marketsWithBook} of ${s.marketsAuditable} active perps had a
      live order book${noBook ? ` · no book (excluded from the denominator): ${noBook}` : ''}
    </p>
    <p class="tiny muted" style="margin-top:6px">
      A market with no order book is excluded, never counted as a failure. The denominator is only
      ever markets we could actually measure. Reproduce with
      <span class="mono">node scripts/run-audit.mjs</span>.
    </p>`
}

function renderEmpty() {
  el.bookMeta.innerHTML = `<div class="empty-state">No live snapshot yet — press “Load live Phoenix book”.</div>`
  el.bookTable.innerHTML = ''
  el.verdictBox.removeAttribute('data-symbol')
  el.verdictBox.removeAttribute('data-risk')
  el.verdictBox.innerHTML = `<div class="empty-state">Load a live book and the exitability verdict appears here.</div>`
  el.proposalBox.innerHTML = `<div class="empty-state">No proposal yet.</div>`
  el.coverageTrend.innerHTML = ''
}

function startAutoRefresh() {
  if (!state.autoRefresh) return
  if (state.refreshTimer) clearInterval(state.refreshTimer)
  state.refreshTimer = setInterval(async () => {
    if (!state.loading && state.book) {
      await loadLiveBook()
    }
  }, AUTO_REFRESH_MS)
}

function stopAutoRefresh() {
  if (state.refreshTimer) {
    clearInterval(state.refreshTimer)
    state.refreshTimer = null
  }
}

// ---------------------------------------------------------------------------
// Position inputs
// ---------------------------------------------------------------------------

function readPosition() {
  const mark = state.market && state.market.markPrice
    ? state.market.markPrice
    : (state.book && state.book.mid)
    ? state.book.mid
    : 0
  return {
    symbol: el.symbol.value,
    side: el.side.value,
    size: Number(el.size.value) || 0,
    entryPrice: Number(el.entryPrice.value) || 0,
    markPrice: mark || Number(el.entryPrice.value) || 0,
    collateral: Number(el.collateral.value) || 0,
    maintenanceMarginRate: 0.05,
    initialMarginRate: 0.10,
    venueLiquidationPrice:
      el.venueLiq.value !== '' && Number.isFinite(Number(el.venueLiq.value))
        ? Number(el.venueLiq.value)
        : null,
  }
}

/**
 * Make sure a market symbol is selectable, waiting for the live market list
 * to arrive if it has not yet. If the symbol is missing from the list, it is
 * added — the user may legitimately want a market the list has not rendered.
 */
async function ensureSymbol(symbol, timeoutMs = 12000) {
  if (!symbol) return false
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const exists = [...el.symbol.options].some((o) => o.value === symbol)
    if (exists) {
      el.symbol.value = symbol
      return true
    }
    if (state.markets.length > 0) {
      // Market list has loaded and this symbol is not in it — add it.
      const opt = document.createElement('option')
      opt.value = symbol
      opt.textContent = symbol
      el.symbol.appendChild(opt)
      el.symbol.value = symbol
      return true
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  return false
}

/**
 * Presets only populate the input fields. The verdict that follows is
 * computed from whatever live book Phoenix returns at that moment.
 *
 * Prices are anchored to the LIVE mark price once the market is fetched, so
 * the scenario stays coherent even if the market has moved since authoring.
 */
/**
 * Preset scenarios.
 *
 * The size is expressed as NOTIONAL, not as a contract count, because that
 * is how a trader thinks about it and because a fixed contract count means
 * a completely different position every time the price moves. The contract
 * count is derived from the live mark price when the book is loaded.
 *
 * The slippage cap is 1%, which is a realistic stop. Phoenix's own default
 * is 10%, and the difference between the two is the whole point: the same
 * market, the same position, a different band, a completely different
 * answer about how much of you is still exposed.
 */
const PRESETS = {
  deep: {
    label: 'Deep market',
    symbols: ['BTC', 'ETH', 'SOL'],
    notional: 50000,
    slippageCap: 1,
    collateral: 10000,
  },
  thin: {
    label: 'Thin market',
    symbols: ['METADAO', 'ORE', 'ANSEM', 'STONK', 'SKR'],
    notional: 50000,
    slippageCap: 1,
    collateral: 10000,
  },
}

async function applyPreset(kind, load = true) {
  state.autoPrice = true
  const preset = PRESETS[kind]
  if (!preset) return

  // Pick the first symbol that is actually listed and active right now.
  const available = new Set(state.markets.filter((m) => m.status === 'active').map((m) => m.symbol))
  const symbol = preset.symbols.find((s) => available.has(s)) || preset.symbols[0]
  await ensureSymbol(symbol)

  setField(el.side, 'long')
  setField(el.slippageCap, String(preset.slippageCap))
  setField(el.collateral, String(preset.collateral))
  setField(el.venueLiq, '')
  setField(el.entryPrice, '')
  setField(el.triggerPrice, '')
  state.targetNotional = preset.notional

  if (load) await loadLiveBook()
}

/**
 * Anchor entry/trigger prices to the live mark price.
 * Entry = mark. Stop trigger = 1% below mark (a realistic long stop).
 * Falls back to the orderbook mid price when the mark-price endpoint
 * has no value for this symbol.
 */
function anchorPricesToMark(markPrice) {
  if (!state.autoPrice || !markPrice) return
  const price = Number.isFinite(Number(markPrice)) && Number(markPrice) > 0
    ? Number(markPrice)
    : (state.book && state.book.mid)
    ? state.book.mid
    : null
  if (!price) return
  setField(el.entryPrice, String(price))
  setField(el.triggerPrice, String(Number((price * 0.99).toFixed(8))))
}

function setField(node, value) {
  if (!node) return
  if (node.tagName === 'SELECT') {
    if ([...node.options].some((o) => o.value === value)) node.value = value
  } else {
    node.value = value
  }
}

// ---------------------------------------------------------------------------
// Live data
// ---------------------------------------------------------------------------

async function loadLiveBook() {
  const symbol = el.symbol.value
  if (!symbol) {
    setToast('Pick a market first', 'error')
    return
  }
  if (state.loading) return
  state.loading = true
  el.loadBookBtn.disabled = true
  el.loadBookBtn2.disabled = true
  setToast(`Fetching live Phoenix book for ${symbol}…`, 'info')
  try {
    const [book, market] = await Promise.all([
      client.getOrderBook(symbol),
      client.getMarketData(symbol).catch(() => null),
    ])
    state.book = book
    state.market = market
    state.snapshotAt = Date.now()
    state.snapshotSlot = book.slot

    // Anchor entry/trigger prices to the live mark price (or book mid).
    const mark = market && market.markPrice ? market.markPrice : book.mid
    if (mark) anchorPricesToMark(mark)

    // A preset sizes the position by notional; convert it to contracts at
    // the live price so the scenario means the same thing on every market.
    if (state.targetNotional && mark) {
      setField(el.size, String(Number((state.targetNotional / mark).toFixed(6))))
    }

    renderBookMeta()
    renderBook()
    runAnalysis()

    // Track coverage history for deterioration monitoring.
    if (state.analysis && state.book) {
      recordCoverageSnapshot(state.analysis)
      renderCoverageTrend()
    }

    setToast(`Live ${symbol} book loaded — slot ${book.slot}, ${book.bids.length} bids / ${book.asks.length} asks`, 'success')
  } catch (err) {
    state.book = null
    state.snapshotAt = null
    state.snapshotSlot = null
    renderEmpty()
    setToast('Phoenix fetch failed: ' + err.message, 'error')
  } finally {
    state.loading = false
    el.loadBookBtn.disabled = false
    el.loadBookBtn2.disabled = false
  }
}

// ---------------------------------------------------------------------------
// Liquidity fragility stress test
// ---------------------------------------------------------------------------

async function runFragilityStress() {
  const b = state.book
  if (!b) {
    setToast('Load a live book first', 'error')
    return
  }
  const position = readPosition()
  if (!position.size || !position.entryPrice) {
    setToast('Enter position size and entry price first', 'error')
    return
  }

  el.fragilityBtn.disabled = true
  el.fragilityStatus.textContent = 'Running fragility stress test…'
  try {
    // Build stop config from trader state if available, else manual inputs
    let stop = null
    if (state.traderState) {
      for (const sa of state.traderState.subaccounts) {
        const pos = sa.positions.find((p) => p.symbol === position.symbol)
        if (pos && pos.stopLossTriggers) {
          const activeStop = pos.stopLossTriggers.find((t) => t.status === 'active')
          if (activeStop) {
            let slippageCap = 0.10
            if (activeStop.executionPrice && activeStop.triggerPrice) {
              if (position.side === 'long') {
                slippageCap = Math.max(0, (activeStop.triggerPrice - activeStop.executionPrice) / activeStop.triggerPrice)
              } else {
                slippageCap = Math.max(0, (activeStop.executionPrice - activeStop.triggerPrice) / activeStop.triggerPrice)
              }
            }
            stop = {
              symbol: position.symbol,
              side: position.side,
              triggerPrice: activeStop.triggerPrice,
              slippageCap,
              size: position.size,
              source: 'trader_state',
            }
            break
          }
        }
      }
    }
    if (!stop) {
      stop = {
        symbol: position.symbol,
        side: position.side,
        triggerPrice: Number(el.triggerPrice.value) || position.entryPrice * 0.95,
        slippageCap: (Number(el.slippageCap.value) || 10) / 100,
        size: position.size,
        source: 'manual',
      }
    }

    const curve = calculateFragilityCurve(position, b, stop, [0, 20, 40, 60, 80, 100])
    state.fragilityCurve = curve
    renderFragility(curve, stop)

    el.fragilityStatus.textContent = `Fragility threshold: ${curve.fragilityThresholdPct ?? 'none'}% depth withdrawn before coverage breaks`
    setToast('Fragility stress test complete', 'success')
  } catch (err) {
    setToast('Fragility test failed: ' + err.message, 'error')
  } finally {
    el.fragilityBtn.disabled = false
  }
}

function renderFragility(curve, stop) {
  const rows = curve.scenarios.map((s) => {
    const f = formatScenario(s)
    return `
      <tr>
        <td class="mono">${escapeHtml(f.label)}</td>
        <td class="mono">${f.depthWithdrawalPct}%</td>
        <td class="v-${f.badge}">${f.coveragePct}%</td>
        <td class="mono">${escapeHtml(f.executableSize)}</td>
        <td class="mono">${escapeHtml(f.remainingSize)}</td>
        <td class="mono">${escapeHtml(f.averageFillPrice)}</td>
      </tr>
    `
  }).join('')

  const thresholdMsg = curve.fragilityThresholdPct !== null
    ? `Coverage breaks after ${curve.fragilityThresholdPct}% of book depth is withdrawn.`
    : 'Coverage holds at all tested withdrawal levels.'

  el.fragilityBox.innerHTML = `
    <div style="margin-bottom:12px">
      <span class="mono tiny muted">Position: ${escapeHtml(fmtCompact(curve.positionSize))} ${escapeHtml(curve.symbol)} ${escapeHtml(curve.side)}</span>
      <span class="mono tiny muted" style="margin-left:12px">Trigger: ${escapeHtml(fmtPrice(curve.triggerPrice))}</span>
      <span class="mono tiny muted" style="margin-left:12px">Base coverage: ${curve.baseCoveragePct.toFixed(1)}%</span>
      <span class="mono tiny muted" style="margin-left:12px">${curve.isFragile ? '⚠ FRAGILE' : '✓ RESILIENT'}</span>
    </div>
    <table class="audit-table" style="font-size:12px">
      <thead>
        <tr>
          <th>Scenario</th>
          <th style="text-align:center">Depth withdrawn</th>
          <th style="text-align:center">Coverage</th>
          <th style="text-align:center">Executable</th>
          <th style="text-align:center">Remaining</th>
          <th style="text-align:center">Avg fill</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:8px;padding:10px;background:var(--surface-hover);border:1px solid var(--border);border-radius:6px">
      <div class="mono tiny muted">${thresholdMsg}</div>
      <div style="margin-top:4px" class="mono tiny muted">
        Scenarios are stress tests from the live captured snapshot — they are
        illustrative, not forecasts. Coverage below 100% means your stop can
        fail without price moving against you.
      </div>
    </div>
  `
}

// ---------------------------------------------------------------------------
// Real trader state (public, credential-free)
// ---------------------------------------------------------------------------

async function loadTraderState() {
  const authority = el.authorityInput.value.trim()
  if (!authority) {
    setToast('Enter a Phoenix authority pubkey first', 'error')
    return
  }
  if (state.loading) return
  state.loading = true
  el.loadTraderBtn.disabled = true
  setToast(`Loading trader state for ${authority.slice(0, 8)}…`, 'info')
  try {
    const ts = await client.getTraderState(authority, 0)
    state.traderState = ts
    renderTraderState(ts)
    setToast(`Trader state loaded — slot ${ts.slot}, ${ts.subaccounts.length} subaccount(s)`, 'success')
  } catch (err) {
    state.traderState = null
    setToast('Trader state fetch failed: ' + err.message, 'error')
  } finally {
    state.loading = false
    el.loadTraderBtn.disabled = false
  }
}

function renderTraderState(ts) {
  let html = `<div class="banner banner--info" style="margin-bottom:12px">
    <b>Real Phoenix trader state</b> — authority ${escapeHtml(ts.authority.slice(0, 12))}…
    slot ${escapeHtml(ts.slot)}, fetched ${escapeHtml(fmtAge(Date.now() - state.snapshotAt))}
  </div>`

  for (const sa of ts.subaccounts) {
    const margin = sa.margin
    html += `<div style="margin-bottom:12px">
      <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;margin-bottom:6px">Subaccount ${sa.subaccountIndex}</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap">
        <div><span class="muted tiny">Collateral</span><div class="mono">${escapeHtml(sa.collateral)}</div></div>
        <div><span class="muted tiny">Risk tier</span><div class="mono ${margin?.riskTier ? 'danger' : 'muted'}">${escapeHtml(margin?.riskTier ?? '—')}</div></div>
        <div><span class="muted tiny">Liquidation price</span><div class="mono">${escapeHtml(margin && margin.liquidationPrice > 0 ? fmtPrice(margin.liquidationPrice) : '—')}</div></div>
      </div>`

    if (sa.positions && sa.positions.length > 0) {
      html += `<table style="width:100%;font-size:12px;margin-top:6px">
        <thead><tr><th style="text-align:left">Symbol</th><th style="text-align:left">Side</th><th style="text-align:right">Size</th><th style="text-align:right">Entry</th><th style="text-align:right">Stop triggers</th></tr></thead>
        <tbody>`
      for (const pos of sa.positions) {
        const stops = (pos.stopLossTriggers || []).filter((t) => t.status === 'active')
        html += `<tr>
          <td class="monospace">${escapeHtml(pos.symbol)}</td>
          <td class="monospace">${escapeHtml(pos.side)}</td>
          <td class="monospace" style="text-align:right">${escapeHtml(fmtCompact(pos.size))}</td>
          <td class="monospace" style="text-align:right">${escapeHtml(fmtPrice(pos.entryPrice))}</td>
          <td class="monospace" style="text-align:right">${stops.length} active${stops.length > 0 ? ' · ' + stops.map((t) => fmtPrice(t.triggerPrice)).join(', ') : ''}</td>
        </tr>`
        // Auto-fill the form from the first position with an active stop
        if (stops.length > 0 && !state.autoPrice) {
          el.symbol.value = pos.symbol
          el.side.value = pos.side
          el.size.value = String(pos.size)
          el.entryPrice.value = String(pos.entryPrice)
          el.triggerPrice.value = String(stops[0].triggerPrice)
        }
      }
      html += `</tbody></table>`
    } else {
      html += `<div class="tiny muted" style="margin-top:6px">No open positions on this trader.</div>`
    }
    html += `</div>`
  }

  el.bookMeta.innerHTML = html
  // Load the book for the first position's symbol so analysis runs immediately
  if (ts.subaccounts[0]?.positions?.[0]) {
    const firstSym = ts.subaccounts[0].positions[0].symbol
    if (el.symbol.value !== firstSym) {
      el.symbol.value = firstSym
      loadLiveBook()
    }
  }
}

/**
 * Record a coverage snapshot for deterioration tracking.
 * Keeps the last 20 snapshots; older ones are dropped.
 */
function recordCoverageSnapshot(result) {
  const now = Date.now()
  const snapshot = {
    slot: state.snapshotSlot ?? 0,
    timestamp: now,
    coverage: result.riskLevel,
    executableSize: result.executableSize,
    residualSize: result.remainingSize,
    averageFillPrice: result.averageFillPrice,
  }
  state.coverageHistory.push(snapshot)
  if (state.coverageHistory.length > 20) {
    state.coverageHistory = state.coverageHistory.slice(-20)
  }
}

function renderBookMeta() {
  const b = state.book
  if (!b) return
  const age = state.snapshotAt ? Date.now() - state.snapshotAt : null
  const topBid = b.bids[0]?.price ?? null
  const topAsk = b.asks[0]?.price ?? null
  const spread = topBid && topAsk ? ((topAsk - topBid) / topBid) * 100 : null
  const marketSlot = state.market && state.market.slot ? state.market.slot : null
  const slotGap = marketSlot != null && b.slot != null ? marketSlot - b.slot : null
  const stale = slotGap != null && slotGap > STALE_SLOT_GAP

  el.bookMeta.innerHTML = `
    <div class="banner banner--${stale ? 'warning' : 'info'}" style="margin-bottom:12px">
      <b>LIVE SNAPSHOT</b> — Phoenix public L2 order book, Solana slot
      <span class="mono">${escapeHtml(b.slot ?? '—')}</span>
      ${stale ? `<span style="color:var(--data-bad)"> — slot is ${slotGap} behind market (data may be stale)</span>` : ''}
      . Fetched ${escapeHtml(fmtAge(age))}.
      Top of book: bid <span class="mono">${escapeHtml(fmtPrice(topBid))}</span> / ask
      <span class="mono">${escapeHtml(fmtPrice(topAsk))}</span>${spread != null ? ` (spread <span class="mono">${spread.toFixed(4)}%</span>)` : ''}.
      ${state.market ? `Mark <span class="mono">${escapeHtml(fmtPrice(state.market.markPrice))}</span> (slot ${escapeHtml(marketSlot ?? '—')}).` : ''}
    </div>
    <div class="source-line">source: ${escapeHtml(b.sourceUrl)}</div>
  `
}

function renderBook() {
  const b = state.book
  if (!b) return
  const rows = 14
  const bids = b.bids.slice(0, rows)
  const asks = b.asks.slice(0, rows)
  const maxSize = Math.max(
    ...bids.map((l) => l.size),
    ...asks.map((l) => l.size),
    1
  )

  const bidRows = bids.map((l, i) => `
    <tr>
      <td class="monospace">${escapeHtml(fmtPrice(l.price))}</td>
      <td class="monospace">${escapeHtml(fmtCompact(l.size))}</td>
      <td style="width:45%"><div class="depth-bar" style="width:${(l.size / maxSize) * 100}%"></div></td>
    </tr>`).join('')

  const askRows = asks.map((l) => `
    <tr>
      <td class="monospace">${escapeHtml(fmtPrice(l.price))}</td>
      <td class="monospace">${escapeHtml(fmtCompact(l.size))}</td>
      <td style="width:45%"><div class="depth-bar ask" style="width:${(l.size / maxSize) * 100}%"></div></td>
    </tr>`).join('')

  el.bookTable.innerHTML = `
    <div>
      <div class="tiny muted" style="text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">
        Bids (a long stop-loss sells here)
      </div>
      <table class="ladder">
        <thead><tr><th>Price</th><th>Size</th><th></th></tr></thead>
        <tbody>${bidRows || '<tr><td colspan="3" class="muted">no bids</td></tr>'}</tbody>
      </table>
    </div>
    <div>
      <div class="tiny muted" style="text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">
        Asks (a short stop-loss buys here)
      </div>
      <table class="ladder">
        <thead><tr><th>Price</th><th>Size</th><th></th></tr></thead>
        <tbody>${askRows || '<tr><td colspan="3" class="muted">no asks</td></tr>'}</tbody>
      </table>
    </div>
  `
}

// ---------------------------------------------------------------------------
// Exitability analysis
// ---------------------------------------------------------------------------

function runAnalysis() {
  const b = state.book
  if (!b) return
  const position = readPosition()
  if (!position.size || !position.entryPrice) {
    el.verdictBox.innerHTML = `<div class="banner banner--warning">Enter a position size and entry price.</div>`
    return
  }

  // Build stop configuration: use the trader's actual stop-loss trigger if
  // available (from real trader state), otherwise fall back to manual inputs.
  let stop = null
  if (state.traderState) {
    for (const sa of state.traderState.subaccounts) {
      const pos = sa.positions.find((p) => p.symbol === position.symbol)
      if (pos && pos.stopLossTriggers) {
        const activeStop = pos.stopLossTriggers.find((t) => t.status === 'active')
        if (activeStop) {
          // Derive slippage cap from the stop's execution price vs trigger price.
          // Phoenix stop-losses are market orders with a slippage cap; the
          // executionPriceTicks is the worst price the trader will accept.
          let slippageCap = 0.10 // default 10%
          if (activeStop.executionPrice && activeStop.triggerPrice) {
            if (position.side === 'long') {
              // Long stop = market sell, execution below trigger
              slippageCap = Math.max(0, (activeStop.triggerPrice - activeStop.executionPrice) / activeStop.triggerPrice)
            } else {
              // Short stop = market buy, execution above trigger
              slippageCap = Math.max(0, (activeStop.executionPrice - activeStop.triggerPrice) / activeStop.triggerPrice)
            }
          }
          stop = {
            symbol: position.symbol,
            side: position.side,
            triggerPrice: activeStop.triggerPrice,
            slippageCap,
            size: position.size,
            source: 'trader_state',
            stopLossId: activeStop.stopLossId,
            kind: activeStop.kind,
          }
          break
        }
      }
    }
  }

  // Fall back to manual inputs if no trader stop was found
  if (!stop) {
    stop = {
      symbol: position.symbol,
      side: position.side,
      triggerPrice: Number(el.triggerPrice.value) || null,
      slippageCap: (Number(el.slippageCap.value) || 10) / 100,
      size: position.size,
      source: 'manual',
    }
  }

  // Use venue liquidation price from trader state margin if available
  if (state.traderState) {
    for (const sa of state.traderState.subaccounts) {
      const pos = sa.positions.find((p) => p.symbol === position.symbol)
      if (pos && sa.margin && sa.margin.liquidationPrice > 0) {
        position.venueLiquidationPrice = sa.margin.liquidationPrice
        break
      }
    }
  }

  const result = analyseExitability(position, b, stop)
  state.analysis = result
  state.stopSource = stop.source
  renderVerdict(result, position, stop)
  renderProposal(result, position)

  // Track coverage for deterioration monitoring.
  recordCoverageSnapshot(result)
  renderCoverageTrend()
}

/**
 * Render the coverage trend line — shows how coverage has changed across
 * snapshots. A move from SAFE → PARTIAL → CRITICAL is the core failure SLEW
 * is designed to surface.
 */
function renderCoverageTrend() {
  const h = state.coverageHistory
  if (!h || h.length < 2) {
    el.coverageTrend.innerHTML = ''
    return
  }
  const latest = h[h.length - 1]
  const first = h[0]
  const order = { SAFE: 0, PARTIAL: 1, CRITICAL: 2 }
  const deteriorated = order[latest.coverage] > order[first.coverage]

  const items = h.map((s, i) => {
    const cls = s.coverage === 'SAFE' ? 'safe' : s.coverage === 'PARTIAL' ? 'warning' : 'danger'
    return `<span class="mono muted tiny" style="color:var(--${cls})">${escapeHtml(s.coverage)}</span>`
  }).join(' → ')

  const change = deteriorated
    ? `<span class="mono" style="color:var(--data-bad)">DETERIORATING: ${first.coverage} → ${latest.coverage}</span>`
    : `<span class="mono" style="color:var(--data-good)">stable: ${first.coverage} → ${latest.coverage}</span>`

  el.coverageTrend.innerHTML = `
    <div class="banner ${deteriorated ? 'danger' : 'info'}" style="margin-top:10px">
      <b>Coverage trend</b> (${h.length} snapshots, latest at slot ${escapeHtml(latest.slot)}): ${items}
      <div style="margin-top:6px">${change}</div>
    </div>
  `
}

/**
 * Collapse a long list of filled levels into a readable set of segments.
 * Levels are never dropped or rounded — the tail is aggregated into one
 * segment that states how many levels it represents.
 */
function collapseWaterfall(levels, maxSegments = 10) {
  if (!levels || levels.length <= maxSegments) {
    return { segments: levels || [], collapsedCount: 0, collapsedSize: 0 }
  }
  const head = levels.slice(0, maxSegments - 1)
  const tail = levels.slice(maxSegments - 1)
  const collapsedSize = tail.reduce((sum, l) => sum + l.size, 0)
  const lastPrice = tail[tail.length - 1].price
  const firstTailPrice = tail[0].price
  return {
    segments: [...head, { price: firstTailPrice, lastPrice, size: collapsedSize, levels: tail.length }],
    collapsedCount: tail.length,
    collapsedSize,
  }
}

function renderVerdict(r, position, stop) {
  const coverage = position.size > 0 ? (r.executableSize / position.size) * 100 : 0
  const riskClass = r.riskLevel === 'SAFE' ? 'good' : r.riskLevel === 'PARTIAL' ? 'warn' : 'bad'
  const residualNotional = r.remainingSize * (r.averageFillPrice || position.entryPrice)
  const filledNotional = r.executableSize * (r.averageFillPrice || position.entryPrice)
  const collapsed = collapseWaterfall(r.filledLevels || [])
  const waterfall = buildWaterfall(collapsed.segments, r.positionSize, r.slippageFloorOrCeil || 0, r.side)
  const remainder = unprotectedRemainder(r.positionSize, r.executableSize)

  const stopSourceLabel = stop?.source === 'trader_state'
    ? `<span class="mono tiny muted">live trader stop #${escapeHtml(String(stop.stopLossId ?? ''))} · kind ${escapeHtml(String(stop.kind ?? ''))}</span>`
    : `<span class="mono tiny muted">manual inputs</span>`

  const banner = r.riskLevel === 'SAFE'
    ? `<div class="banner banner--success"><b>FULL EXIT.</b> The live book can absorb this whole position inside the stop's ${escapeHtml(fmtPct(r.slippageCap))} slippage band. The stop is likely to close you out.</div>`
    : r.riskLevel === 'PARTIAL'
      ? `<div class="banner banner--danger"><b>PARTIAL EXIT — ${escapeHtml(fmtCompact(r.remainingSize))} contracts stay exposed.</b> ${escapeHtml(r.reason)}</div>`
      : `<div class="banner banner--danger"><b>NO EXIT.</b> ${escapeHtml(r.reason)}</div>`

  el.verdictBox.setAttribute('data-symbol', String(r.symbol || ''))
  el.verdictBox.setAttribute('data-risk', String(r.riskLevel || ''))
  el.verdictBox.innerHTML = `
    ${banner}
    <div style="font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: var(--text-muted); margin-bottom: 8px">
      Stop source: ${stopSourceLabel} · stop trigger <b>${escapeHtml(fmtPrice(r.triggerPrice))}</b> · slippage cap <b>${escapeHtml(fmtPct(r.slippageCap))}</b>
    </div>
    <div class="verdict-row">
      <div class="verdict__cell">
        <div class="verdict__label">Coverage</div>
        <div class="verdict__value ${riskClass}">${coverage.toFixed(1)}%</div>
        <div class="verdict__sub">of your position can exit</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Would fill</div>
        <div class="verdict__value">${escapeHtml(fmtCompact(r.executableSize))}</div>
        <div class="verdict__sub">contracts executable</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Still exposed</div>
        <div class="verdict__value ${r.remainingSize > 0 ? 'bad' : 'good'}">${escapeHtml(fmtCompact(r.remainingSize))}</div>
        <div class="verdict__sub">$${escapeHtml(fmtCompact(residualNotional))} notional</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Avg fill price</div>
        <div class="verdict__value">${escapeHtml(fmtPrice(r.averageFillPrice))}</div>
        <div class="verdict__sub">vs trigger ${escapeHtml(fmtPrice(r.triggerPrice))}</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Liquidation price</div>
        <div class="verdict__value ${r.wouldLiquidateIfUnfilled ? 'bad' : ''}">${escapeHtml(fmtPrice(r.liquidationPrice))}</div>
        <div class="verdict__sub">${
          r.liquidationPriceSource === 'venue'
            ? 'from your venue'
            : 'SLEW estimate, not venue value'
        }</div>
      </div>
    </div>

    <div style="padding: 0 var(--s5) var(--s5)">
      <div
        style="font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: var(--text-muted); margin-bottom: 6px"
      >
        Liquidity waterfall — what the book fills, and what it cannot
      </div>
      <div class="waterfall" data-filled-levels="${r.filledLevels.length}" data-residual="${remainder > 0}">
        ${waterfall.map((w, i) => `
          <div class="wf-fill" style="flex:${w.cumulativePct}" title="${escapeHtml(fmtCompact(w.size))} @ ${escapeHtml(fmtPrice(w.price))}${collapsed.collapsedCount && i === waterfall.length - 1 ? ` (${collapsed.collapsedCount} levels combined)` : ''}">
            ${w.size > 0 ? escapeHtml(fmtCompact(w.size)) : ''}
          </div>
        `).join('')}
        ${remainder > 0 ? `<div class="wf-residual" style="flex:${remainder / r.positionSize}">${escapeHtml(fmtCompact(remainder))} UNFILLED</div>` : ''}
      </div>
      <div style="font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: var(--text-muted); margin-top: 6px">
        ${waterfall.map((w, i) => `<span style="margin-right:10px">${escapeHtml(fmtPrice(w.price))}${collapsed.collapsedCount && i === waterfall.length - 1 ? ' …' : ''}</span>`).join('')}
        ${remainder > 0 ? '<span>← outside the slippage band</span>' : ''}
      </div>

      <div style="margin-top: var(--s4); font-family: 'IBM Plex Mono', monospace; font-size: 12px; color: var(--text-muted); line-height: 1.9">
        <div>Filled notional <b style="color: var(--text)">$${escapeHtml(fmtCompact(filledNotional))}</b> · stop trigger <b style="color: var(--text)">${escapeHtml(fmtPrice(r.triggerPrice))}</b> · slippage cap <b style="color: var(--text)">${escapeHtml(fmtPct(r.slippageCap))}</b> · slippage limit <b style="color: var(--text)">${escapeHtml(fmtPrice(r.slippageFloorOrCeil))}</b></div>
        <div>${escapeHtml(r.reason)}</div>
      </div>
    </div>
  `

  // The picture must show the same numbers as the text above it.
  depth.update({ book: state.book, analysis: r, position })
  renderInstrumentMeta(r, position)
}

/** The small metadata block in the instrument header — live provenance. */
function renderInstrumentMeta(r, position) {
  if (!el.instrumentMeta) return
  const book = state.book
  const stamp = book?.fetchedAt ? new Date(book.fetchedAt) : null
  el.instrumentMeta.innerHTML = `
    <div>market <b>${escapeHtml(String(r.symbol || ''))}</b> · ${escapeHtml(r.side || '')} ${escapeHtml(fmtCompact(r.positionSize))}</div>
    <div>book slot <b>${escapeHtml(String(book?.slot ?? '—'))}</b>${stamp ? ` · ${escapeHtml(stamp.toLocaleTimeString('en-US'))}` : ''}</div>
    <div>slippage band <b>${escapeHtml(fmtPct(r.slippageCap))}</b> · distance to liq <b>${escapeHtml(fmtPct(r.distanceToLiqPct))}</b></div>
  `
}

function renderProposal(r, position) {
  if (!r.correctiveOrder) {
    el.proposalBox.innerHTML = `
      <div class="banner banner--success"><b>No corrective order needed.</b> The live book can close this position inside the stop's slippage band.</div>
    `
    return
  }

  const o = r.correctiveOrder
  const payload = JSON.stringify(
    {
      symbol: o.symbol,
      side: o.side,
      size: Number(o.size.toFixed ? o.size.toFixed(4) : o.size),
      type: 'reduce_only',
      reason: 'close exposure that the stop-loss cannot fill inside its slippage band',
    },
    null,
    2
  )

  el.proposalBox.innerHTML = `
    <div class="proposal">
      <span class="proposal__stamp">PROPOSAL — NOT SIGNED, NOT SENT</span>
      <p style="font-size: 13px; line-height: 1.65; color: var(--text-muted); max-width: 74ch">
        SLEW has no Phoenix trader session and never fabricates a signature. Signing requires a
        trader session plus the Rise SDK. This is the exact order that would be submitted to close
        the exposure the stop could not fill.
      </p>
    </div>

    <div class="verdict-row" style="border: 1px solid var(--hairline); border-top: none; border-radius: 0 0 var(--radius) var(--radius)">
      <div class="verdict__cell">
        <div class="verdict__label">Symbol</div>
        <div class="verdict__value">${escapeHtml(o.symbol)}</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Side</div>
        <div class="verdict__value ${o.side === 'sell' ? 'bad' : 'warn'}">${escapeHtml(o.side.toUpperCase())}</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Size (contracts)</div>
        <div class="verdict__value">${escapeHtml(fmtCompact(o.size))}</div>
      </div>
      <div class="verdict__cell">
        <div class="verdict__label">Type</div>
        <div class="verdict__value">reduce_only</div>
      </div>
    </div>

    <div
      style="font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: var(--text-muted); margin: var(--s5) 0 6px"
    >
      Order payload
    </div>
    <pre
      class="mono"
      style="background: var(--abyss); border: 1px solid var(--hairline); border-radius: var(--radius); padding: 14px; font-size: 12px; overflow-x: auto; color: var(--text)"
    >${escapeHtml(payload)}</pre>
  `
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

el.loadBookBtn.addEventListener('click', () => loadLiveBook())
el.loadBookBtn2.addEventListener('click', () => loadLiveBook())
el.presetDeep.addEventListener('click', () => applyPreset('deep'))
el.presetThin.addEventListener('click', () => applyPreset('thin'))
el.resetBtn.addEventListener('click', () => {
  state.book = null
  state.snapshotAt = null
  state.snapshotSlot = null
  state.analysis = null
  state.coverageHistory = []
  renderEmpty()
  setToast('Reset', 'info')
})
el.loadTraderBtn.addEventListener('click', () => loadTraderState())
el.fragilityBtn.addEventListener('click', runFragilityStress)

if (el.refreshToggle) {
  el.refreshToggle.addEventListener('change', () => {
    state.autoRefresh = el.refreshToggle.checked
    if (state.autoRefresh) startAutoRefresh()
    else stopAutoRefresh()
  }
  )
}

for (const input of [el.size, el.entryPrice, el.triggerPrice, el.slippageCap, el.collateral, el.venueLiq, el.side]) {
  input.addEventListener('change', () => {
    // Once the trader edits a price by hand, stop anchoring it to the mark.
    if (input === el.entryPrice || input === el.triggerPrice) state.autoPrice = false
    if (state.book) runAnalysis()
  })
}

el.runAuditBtn.addEventListener('click', () => runAudit())

init()
