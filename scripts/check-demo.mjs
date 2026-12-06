#!/usr/bin/env node
// Functional check of the live SLEW workbench against the demo script's
// selectors. Reports real DOM text, not assumptions.
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(
  path.join('/Users/ikhaisoshuare/.config/opencode/skills/record-verified-demo/package.json')
)
const { chromium } = require('playwright')
import fsSync from 'node:fs'
import os from 'node:os'

function cachedChromium() {
  const expected = chromium.executablePath()
  if (fsSync.existsSync(expected)) return expected
  const cache = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  if (!fsSync.existsSync(cache)) return null
  const dirs = fsSync.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const d of dirs) {
    const p = path.join(cache, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing')
    if (fsSync.existsSync(p)) return p
  }
  return null
}

const b = await chromium.launch(cachedChromium() ? { executablePath: cachedChromium() } : {})
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
const errs = []
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
await p.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(4000)
console.log('title:', await p.title())
for (const id of ['#preset-thin', '#preset-deep', '#depth-canvas', '#verdict-box', '#audit-box', '#proposal-box']) {
  console.log(id, 'count', await p.locator(id).count())
}
await p.click('#preset-thin')
await p.waitForTimeout(9000)
console.log('--- verdict ---')
console.log((await p.locator('#verdict-box').innerText()).slice(0, 900))
console.log('status class:', await p.locator('#verdict-box .verdict__status').getAttribute('class').catch(() => 'MISSING'))
console.log('cells:', await p.locator('#verdict-box .verdict__cell').count())
console.log('residual waterfall:', await p.locator('#verdict-box .waterfall[data-residual="true"]').count())
console.log('--- audit ---')
await p.locator('#audit-box').scrollIntoViewIfNeeded()
console.log((await p.locator('#audit-box').innerText()).slice(0, 700))
console.log('audit rows:', await p.locator('#audit-box .audit-table tbody tr').count())
console.log('--- proposal ---')
console.log((await p.locator('#proposal-box').innerText()).slice(0, 500))
console.log('proposal stamp:', await p.locator('#proposal-box .proposal__stamp').count())
console.log('console errors:', errs.slice(0, 8))
await b.close()
