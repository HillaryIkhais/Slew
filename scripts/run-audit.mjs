#!/usr/bin/env node
/**
 * run-audit.mjs — run SLEW's market-wide exitability audit and write the
 * evidence artefacts.
 *
 * Output:
 *   demo/exitability-audit.json  — the raw per-market results
 *   demo/exitability-audit.md    — the headline table, ready for the README
 *
 * The JSON is the evidence: every row carries the live slot it came from,
 * the mark price, the depth and the verdict, so a judge can re-run this
 * script and compare.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { PhoenixPublicClient } from '../src/phoenix-client.js'
import { runExitabilityAudit } from '../src/market-audit.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const argv = process.argv.slice(2)
function arg(name, fallback) {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}

const notionalUsd = Number(arg('--notional', '50000'))
const slippageCap = Number(arg('--slippage', '0.01'))
const concurrency = Number(arg('--concurrency', '4'))

const client = new PhoenixPublicClient()

console.log(
  `SLEW audit: ${notionalUsd} USD long, ${(slippageCap * 100).toFixed(1)}% slippage band`
)

const result = await runExitabilityAudit(client, {
  notionalUsd,
  slippageCap,
  concurrency,
})

const jsonPath = path.join(ROOT, 'demo', 'exitability-audit.json')
const mdPath = path.join(ROOT, 'demo', 'exitability-audit.md')

fs.mkdirSync(path.dirname(jsonPath), { recursive: true })
fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2) + '\n')

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------

const s = result.summary
const m = result.meta
const pct = (x) => (x === null || x === undefined ? 'n/a' : `${x}%`)

const lines = []
lines.push('# SLEW — Phoenix stop-loss exitability audit')
lines.push('')
lines.push(`**Generated:** ${m.finishedAt}`)
lines.push(`**Venue:** ${m.venue}`)
lines.push(`**Data:** ${m.sourceUrl}`)
lines.push('')
lines.push('## Method')
lines.push('')
lines.push(m.method)
lines.push('')
lines.push('## Headline')
lines.push('')
lines.push(
  `A **$${m.notionalUsd.toLocaleString('en-US')} long** position, exited by a stop-loss ` +
    `allowed to slip **${(m.slippageCap * 100).toFixed(1)}%**, across **${s.marketsWithBook} of ` +
    `${s.marketsAuditable}** active Phoenix perp markets that publish a live order book:`
)
lines.push('')
lines.push('| Outcome | Markets | Share of audited |')
lines.push('| --- | --- | --- |')
const denom = s.marketsWithBook || 1
lines.push(
  `| Stop would **fully** fill | ${s.counts.full} | ${((s.counts.full / denom) * 100).toFixed(1)}% |`
)
lines.push(
  `| Stop would **partially** fill | ${s.counts.partial} | ${((s.counts.partial / denom) * 100).toFixed(1)}% |`
)
lines.push(
  `| Stop would **not fill at all** | ${s.counts.none} | ${((s.counts.none / denom) * 100).toFixed(1)}% |`
)
lines.push('')
lines.push(
  `**${pct(s.pctWouldNotFullyFill)} of audited markets could not absorb a ` +
    `$${m.notionalUsd.toLocaleString('en-US')} long exit inside a ` +
    `${(m.slippageCap * 100).toFixed(1)}% slippage band.**`
)
lines.push('')
lines.push(
  `Across all audited markets, **$${s.totalUnfilledNotionalUsd.toLocaleString('en-US')}** of that ` +
    `standard position would have remained exposed when the stop fired.`
)
lines.push('')
lines.push('## Worst offenders')
lines.push('')
lines.push('| Market | Verdict | Fill ratio | Unfilled at stop | Bid depth within 1% |')
lines.push('| --- | --- | --- | --- | --- |')
for (const r of s.worstOffenders) {
  lines.push(
    `| ${r.symbol} | ${r.verdict} | ${(r.fillRatio * 100).toFixed(1)}% | ` +
      `$${r.unfilledNotionalUsd.toLocaleString('en-US')} | ` +
      `$${r.depthUsd1pct.toLocaleString('en-US')} |`
  )
}
lines.push('')
lines.push('## Denominator notes')
lines.push('')
lines.push(
  `- Markets listed by Phoenix: **${s.marketsListed}**`
)
lines.push(
  `- Active non-commodity perps considered: **${s.marketsAuditable}**`
)
lines.push(
  `- Markets publishing a live order book and therefore auditable: **${s.marketsWithBook}**`
)
lines.push(
  `- Markets with no order book (excluded from the denominator, listed in the JSON): **${s.marketsNoBook}**`
)
lines.push('')
lines.push(
  'A market with no order book is not counted as a failure — it is excluded. The denominator ' +
    'is only ever markets we could actually measure.'
)
lines.push('')
lines.push('## Reproduce')
lines.push('')
lines.push('```bash')
lines.push('node scripts/run-audit.mjs --notional 50000 --slippage 0.01')
lines.push('```')
lines.push('')
lines.push(
  'The live market state changes continuously, so a re-run will produce different numbers. ' +
    'That is the point: the failure rate is a property of live liquidity, not a fixture.'
)
lines.push('')

fs.writeFileSync(mdPath, lines.join('\n'))

console.log('')
console.log(`markets listed       : ${s.marketsListed}`)
console.log(`active perps         : ${s.marketsAuditable}`)
console.log(`with a live book     : ${s.marketsWithBook}`)
console.log(`no book (excluded)   : ${s.marketsNoBook}`)
console.log(`FULL                 : ${s.counts.full}`)
console.log(`PARTIAL              : ${s.counts.partial}`)
console.log(`NONE                 : ${s.counts.none}`)
console.log(`would not fully fill : ${s.pctWouldNotFullyFill}%`)
console.log(`no fill at all       : ${s.pctNoFillAtAll}%`)
console.log(`unfilled notional    : $${s.totalUnfilledNotionalUsd.toLocaleString('en-US')}`)
console.log('')
console.log(`wrote ${jsonPath}`)
console.log(`wrote ${mdPath}`)
console.log('')
console.log('worst offenders:')
for (const r of s.worstOffenders) {
  console.log(
    `  ${r.symbol.padEnd(10)} ${r.verdict.padEnd(8)} fill=${(r.fillRatio * 100).toFixed(1).padStart(6)}%  ` +
      `unfilled=$${r.unfilledNotionalUsd.toLocaleString('en-US').padStart(9)}  ` +
      `depth1%=$${r.depthUsd1pct.toLocaleString('en-US')}`
  )
}
