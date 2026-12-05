/**
 * depth-canvas.js — SLEW's signature visual: the exit-depth profile.
 *
 * THE PROBLEM THIS DRAWS
 * A stop-loss is a number. A market order is a number. The order book is a
 * shape. The failure happens when the first two do not fit inside the third.
 * SLEW shows all three in one picture:
 *
 *   X axis — how much of YOUR position you can sell (0 → position size)
 *   Y axis — the price you get at that depth
 *
 * The staircase is the real book, rotated: each level is a horizontal step
 * whose length is that level's size and whose height is its price. The part
 * of the staircase inside the stop's slippage band is filled in phosphor —
 * that is money you can actually exit into. Everything to the right of it is
 * filled in alarm red: your position with no book under it. That red region
 * IS the uncovered exposure, and it is impossible to misread.
 *
 * Nothing here is decorative or invented. The steps come from the same order
 * book snapshot that produced the verdict, and the boundary between green and
 * red is the same boundary the engine uses.
 */

/** Read a CSS custom property off an element (single source of truth). */
function cssVar(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name)
  return (v && v.trim()) || fallback
}

/** Ease used for the re-form transition. */
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * Build the staircase for a side of the book.
 *
 * @param {{bids: Array, asks: Array}} book
 * @param {'long'|'short'} side
 * @param {number} maxSize — the position size we are trying to exit
 * @returns {{steps: Array<{price:number, fromQty:number, toQty:number}>,
 *            executableQty: number,
 *            executableNotional: number,
 *            touched: number[]}}
 */
export function buildExitLadder(book, side, maxSize) {
  const isLong = side === 'long'
  // A long stop sells into bids; a short stop buys into asks.
  const raw = isLong ? book?.bids || [] : book?.asks || []
  const levels = raw
    .slice()
    .sort((a, b) => (isLong ? b.price - a.price : a.price - b.price))
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.size > 0)

  const steps = []
  let qty = 0
  let notional = 0
  const touched = []

  for (const level of levels) {
    if (qty >= maxSize) break
    const take = Math.min(level.size, maxSize - qty)
    if (take <= 0) continue
    const fromQty = qty
    qty += take
    notional += take * level.price
    steps.push({ price: level.price, fromQty, toQty: qty })
    touched.push(level.price)
  }

  return {
    steps,
    executedQty: qty,
    executedNotional: notional,
    touched,
  }
}

/**
 * Create the depth canvas controller.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{animate?: boolean}} [opts]
 */
export function createDepthCanvas(canvas, { animate = true } = {}) {
  if (!canvas) return { update() {}, destroy() {} }

  const ctx = canvas.getContext('2d')
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let current = null // the dataset being displayed
  let previous = null // the dataset we are transitioning FROM
  let progress = 1 // 0..1 transition progress
  let raf = null
  let resizeObserver = null

  // ---------------------------------------------------------------------
  // Geometry
  // ---------------------------------------------------------------------

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(320, Math.floor(rect.width))
    const h = Math.max(220, Math.floor(rect.height))
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    return { w, h }
  }

  /**
   * Compute the drawing model for a dataset.
   * Returns null when there is nothing meaningful to draw.
   */
  function buildModel(data) {
    const { book, analysis, position } = data
    if (!book || !analysis) return null

    const size = Number(analysis.positionSize) || 0
    if (size <= 0) return null

    const side = analysis.side || position?.side || 'long'
    const trigger = Number(analysis.triggerPrice) || 0
    if (trigger <= 0) return null

    const cap = Number(analysis.slippageCap ?? 0.1)
    const isLong = side === 'long'
    const boundary = isLong ? trigger * (1 - cap) : trigger * (1 + cap)

    const ladder = buildExitLadder(book, side, size)

    // Executable boundary comes from the engine, not from our own re-walk —
    // the canvas must agree with the verdict it sits under.
    const executable = Number(analysis.executableSize) || 0
    const exposed = Math.max(0, size - executable)

    // Price domain: the boundary, the trigger, and anything we touched.
    const prices = [boundary, trigger, ...ladder.touched].filter(
      (p) => Number.isFinite(p) && p > 0
    )
    let pMin = Math.min(...prices)
    let pMax = Math.max(...prices)
    if (pMin === pMax) {
      pMin *= 0.995
      pMax *= 1.005
    }
    const pad = (pMax - pMin) * 0.16
    pMin -= pad
    pMax += pad

    return {
      side,
      isLong,
      size,
      executable,
      exposed,
      trigger,
      boundary,
      steps: ladder.steps,
      pMin,
      pMax,
      riskLevel: analysis.riskLevel,
      symbol: analysis.symbol,
      averageFillPrice: analysis.averageFillPrice,
      slippageCap: cap,
    }
  }

  // ---------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------

  function draw(modelA, modelB, t) {
    const { w, h } = layout()
    ctx.clearRect(0, 0, w, h)

    const model = modelA
    if (!model) {
      drawEmpty(w, h)
      return
    }

    const col = {
      phosphor: cssVar(canvas, '--data-good', '#37E2D0'),
      alarm: cssVar(canvas, '--data-bad', '#FF4D5E'),
      amber: cssVar(canvas, '--data-warn', '#FFB000'),
      bone: cssVar(canvas, '--text', '#E6E1D4'),
      muted: cssVar(canvas, '--text-muted', '#7E8A92'),
      grid: cssVar(canvas, '--hairline', '#16303C'),
      shoal: cssVar(canvas, '--surface', '#0E2029'),
    }

    // Padding: room on the left for price labels, at the bottom for the
    // quantity axis, at the right for the exposure callout.
    const padL = 62
    const padR = 22
    const padT = 18
    const padB = 42
    const plotW = Math.max(40, w - padL - padR)
    const plotH = Math.max(40, h - padT - padB)

    // Interpolated values during a transition.
    const executable = modelA.executable + (modelB ? (modelB.executable - modelA.executable) * t : 0)
    const exposed = modelA.exposed + (modelB ? (modelB.exposed - modelA.exposed) * t : 0)

    const xOf = (qty) => padL + (qty / model.size) * plotW
    const yOf = (price) =>
      padT + plotH - ((price - model.pMin) / (model.pMax - model.pMin)) * plotH

    // ---- grid ----------------------------------------------------------
    ctx.save()
    ctx.strokeStyle = col.grid
    ctx.lineWidth = 1
    ctx.setLineDash([2, 5])
    const priceTicks = niceTicks(model.pMin, model.pMax, 5)
    for (const p of priceTicks) {
      const y = Math.round(yOf(p)) + 0.5
      ctx.beginPath()
      ctx.moveTo(padL, y)
      ctx.lineTo(padL + plotW, y)
      ctx.stroke()
    }
    ctx.restore()

    // ---- the staircase (the real book) ---------------------------------
    const steps = model.steps
    if (steps.length) {
      // Build a path of the ladder.
      const path = new Path2D()
      const first = steps[0]
      path.moveTo(xOf(first.fromQty), yOf(first.price))
      for (const s of steps) {
        path.lineTo(xOf(s.toQty), yOf(s.price))
        const next = steps[steps.indexOf(s) + 1]
        if (next) path.lineTo(xOf(s.toQty), yOf(next.price))
      }

      // Fill the EXECUTABLE region (inside the band) in phosphor.
      const bandPath = new Path2D()
      const baseY = padT + plotH
      bandPath.moveTo(padL, baseY)
      bandPath.lineTo(padL, yOf(first.price))
      for (const s of steps) {
        bandPath.lineTo(xOf(s.toQty), yOf(s.price))
        const idx = steps.indexOf(s)
        const next = steps[idx + 1]
        if (next) bandPath.lineTo(xOf(s.toQty), yOf(next.price))
      }
      bandPath.lineTo(xOf(Math.min(executable, model.size)), baseY)
      bandPath.closePath()

      ctx.save()
      ctx.beginPath()
      ctx.rect(padL, padT, Math.max(0, xOf(Math.min(executable, model.size)) - padL), plotH)
      ctx.clip()
      ctx.fillStyle = hexToRgba(col.phosphor, 0.20)
      ctx.fill(bandPath)
      ctx.restore()

      // Fill the UNCOVERED region in alarm red with a hatch.
      const xStart = xOf(Math.min(executable, model.size))
      if (exposed > 0.0000001 && xStart < padL + plotW - 0.5) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(xStart, padT, padL + plotW - xStart, plotH)
        ctx.clip()
        ctx.fillStyle = hexToRgba(col.alarm, 0.16)
        ctx.fillRect(xStart, padT, padL + plotW - xStart, plotH)
        drawHatch(ctx, xStart, padT, padL + plotW - xStart, plotH, col.alarm)
        ctx.restore()
      }

      // The ladder line itself.
      ctx.save()
      ctx.strokeStyle = col.phosphor
      ctx.lineWidth = 1.75
      ctx.lineJoin = 'round'
      ctx.stroke(path)
      ctx.restore()
    }

    // ---- the boundary lines -------------------------------------------
    // Slippage band boundary — the lowest price the stop will accept.
    ctx.save()
    ctx.strokeStyle = col.amber
    ctx.lineWidth = 1.5
    ctx.setLineDash([7, 5])
    const yBoundary = Math.round(yOf(model.boundary)) + 0.5
    ctx.beginPath()
    ctx.moveTo(padL, yBoundary)
    ctx.lineTo(padL + plotW, yBoundary)
    ctx.stroke()
    ctx.restore()

    // Trigger price — where the stop fires.
    ctx.save()
    ctx.strokeStyle = col.amber
    ctx.lineWidth = 2
    const yTrigger = Math.round(yOf(model.trigger)) + 0.5
    ctx.beginPath()
    ctx.moveTo(padL, yTrigger)
    ctx.lineTo(padL + plotW, yTrigger)
    ctx.stroke()
    ctx.restore()

    // ---- axes ----------------------------------------------------------
    ctx.save()
    ctx.fillStyle = col.muted
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (const p of priceTicks) {
      ctx.fillText(formatPrice(p), padL - 8, yOf(p))
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (let i = 0; i <= 4; i++) {
      const qty = (model.size / 4) * i
      ctx.fillText(fmtQty(qty), xOf(qty), padT + plotH + 8)
    }
    ctx.restore()

    // Axis captions.
    ctx.save()
    ctx.fillStyle = col.muted
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText('PRICE', 6, padT - 12)
    ctx.textAlign = 'center'
    ctx.fillText('QUANTITY OF YOUR POSITION YOU CAN SELL', padL + plotW / 2, padT + plotH + 24)
    ctx.restore()

    // ---- markers -------------------------------------------------------
    const xExec = xOf(Math.min(executable, model.size))
    const xSize = xOf(model.size)

    ctx.save()
    ctx.strokeStyle = col.phosphor
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(Math.round(xExec) + 0.5, padT)
    ctx.lineTo(Math.round(xExec) + 0.5, padT + plotH)
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.strokeStyle = col.bone
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.moveTo(Math.round(xSize) + 0.5, padT)
    ctx.lineTo(Math.round(xSize) + 0.5, padT + plotH)
    ctx.stroke()
    ctx.restore()

    // ---- boundary labels ----------------------------------------------
    ctx.save()
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textBaseline = 'bottom'
    ctx.textAlign = 'left'
    ctx.fillStyle = col.amber
    ctx.fillText(`TRIGGER ${formatPrice(model.trigger)}`, padL + 6, yTrigger - 3)
    ctx.textAlign = 'right'
    ctx.fillText(
      `SLIPPAGE LIMIT ${formatPrice(model.boundary)}`,
      padL + plotW - 6,
      yBoundary - 3
    )
    ctx.restore()

    // ---- the callouts: what this means -------------------------------
    const coverage = model.size > 0 ? executable / model.size : 0
    drawCallout(
      ctx,
      {
        x: xExec,
        y: padT + plotH,
        w: plotW,
        h: plotH,
        padL,
        padR,
      },
      {
        good: col.phosphor,
        bad: col.alarm,
        muted: col.muted,
        bone: col.bone,
      },
      {
        executable,
        exposed,
        size: model.size,
        coverage,
        riskLevel: model.riskLevel,
      }
    )

    // Corner readout: the symbol and what side we are exiting.
    ctx.save()
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = col.bone
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`${model.symbol || ''} · ${model.isLong ? 'LONG' : 'SHORT'} EXIT`, 6, 4)
    ctx.restore()
  }

  /**
   * The two numbers that matter, written on the canvas itself so they can
   * never be separated from the picture they describe.
   */
  function drawCallout(ctx, geo, col, m) {
    const { padL, padR } = geo
    const font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace'
    const small = '10px ui-monospace, SFMono-Regular, Menlo, monospace'

    ctx.save()
    ctx.textBaseline = 'top'

    // Executable side (left of the marker).
    const goodText = `EXECUTABLE ${fmtQty(m.executable)}`
    ctx.font = font
    ctx.fillStyle = col.good
    ctx.textAlign = 'left'
    ctx.fillText(goodText, padL + 8, 8)

    ctx.font = small
    ctx.fillStyle = col.muted
    ctx.fillText(`${(m.coverage * 100).toFixed(1)}% of position`, padL + 8, 24)

    // Exposed side (right of the marker) — only if there is any.
    if (m.exposed > 0.0000001) {
      const pct = (m.exposed / m.size) * 100
      ctx.font = font
      ctx.fillStyle = col.bad
      ctx.textAlign = 'right'
      ctx.fillText(
        `STILL EXPOSED ${fmtQty(m.exposed)}`,
        padL + geo.w - padR - 8,
        8
      )
      ctx.font = small
      ctx.fillText(`${pct.toFixed(1)}% has no book under it`, padL + geo.w - padR - 8, 24)
    } else {
      ctx.font = font
      ctx.fillStyle = col.good
      ctx.textAlign = 'right'
      ctx.fillText('FULLY COVERED', padL + geo.w - padR - 8, 8)
    }

    ctx.restore()
  }

  function drawEmpty(w, h) {
    ctx.save()
    ctx.fillStyle = cssVar(canvas, '--text-muted', '#7E8A92')
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Load a live order book to see the exit-depth profile', w / 2, h / 2)
    ctx.restore()
  }

  function drawHatch(ctx, x, y, w, h, color) {
    ctx.save()
    ctx.strokeStyle = hexToRgba(color, 0.5)
    ctx.lineWidth = 1
    const gap = 9
    for (let i = -h; i < w + h; i += gap) {
      ctx.beginPath()
      ctx.moveTo(x + i, y + h)
      ctx.lineTo(x + i + h, y)
      ctx.stroke()
    }
    ctx.restore()
  }

  // ---------------------------------------------------------------------
  // Animation
  // ---------------------------------------------------------------------

  function tick() {
    raf = null
    if (progress >= 1) {
      previous = null
      draw(current, null, 1)
      return
    }
    progress = Math.min(1, progress + 1 / 24)
    draw(current, previous, easeOutCubic(progress))
    raf = requestAnimationFrame(tick)
  }

  function schedule() {
    if (raf) cancelAnimationFrame(raf)
    raf = requestAnimationFrame(tick)
  }

  // ---------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------

  function update(data) {
    const model = buildModel(data)
    if (!model) {
      current = null
      previous = null
      progress = 1
      draw(null, null, 1)
      return
    }

    const changed =
      !current ||
      current.executable !== model.executable ||
      current.size !== model.size ||
      current.trigger !== model.trigger ||
      current.side !== model.side

    if (!changed) {
      current = model
      draw(current, null, 1)
      return
    }

    previous = current
    current = model
    if (animate && !reducedMotion && previous) {
      progress = 0
      schedule()
    } else {
      progress = 1
      draw(current, previous, 1)
    }
  }

  function destroy() {
    if (raf) cancelAnimationFrame(raf)
    if (resizeObserver) resizeObserver.disconnect()
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (current) draw(current, previous, progress)
    })
    resizeObserver.observe(canvas)
  }

  return { update, destroy }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function hexToRgba(hex, alpha) {
  const h = String(hex).trim().replace('#', '')
  const full =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h
  const num = parseInt(full.slice(0, 6), 16)
  if (!Number.isFinite(num)) return `rgba(255,255,255,${alpha})`
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r},${g},${b},${alpha})`
}

function niceTicks(min, max, count) {
  const span = max - min
  if (!Number.isFinite(span) || span <= 0) return [min]
  const raw = span / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = (norm >= 5 ? 5 : norm >= 2 ? 2 : 1) * mag
  const ticks = []
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(v)
  return ticks
}

function formatPrice(p) {
  if (!Number.isFinite(p)) return '—'
  const abs = Math.abs(p)
  if (abs >= 1000) return p.toFixed(1)
  if (abs >= 1) return p.toFixed(3)
  return p.toPrecision(4)
}

function fmtQty(q) {
  if (!Number.isFinite(q)) return '—'
  const abs = Math.abs(q)
  if (abs >= 1e9) return (q / 1e9).toFixed(2) + 'B'
  if (abs >= 1e6) return (q / 1e6).toFixed(2) + 'M'
  if (abs >= 1e3) return (q / 1e3).toFixed(2) + 'k'
  if (abs >= 10) return q.toFixed(1)
  return q.toFixed(3)
}
