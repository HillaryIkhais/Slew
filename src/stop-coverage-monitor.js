/**
 * stop-coverage-monitor.js — Continuous stop coverage monitoring for GAPLINE.
 *
 * A stop that was safe when placed might no longer be executable when the
 * order book thins. This module monitors coverage deterioration and flags
 * when a previously-safe stop becomes partial or critical.
 *
 * Pure, deterministic, testable without a live Phoenix connection.
 */

/**
 * A coverage snapshot at a point in time.
 * @typedef {Object} CoverageSnapshot
 * @property {string} symbol
 * @property {number} timestamp
 * @property {string} coverage — 'SAFE' | 'PARTIAL' | 'CRITICAL'
 * @property {number} executableSize
 * @property {number} residualSize
 * @property {number | null} averageFillPrice
 * @property {number | null} distanceToLiqPct
 */

/**
 * Compare two coverage snapshots and detect deterioration.
 *
 * @param {CoverageSnapshot} previous
 * @param {CoverageSnapshot} current
 * @returns {Object} { deteriorated, change, alert }
 */
export function compareCoverage(previous, current) {
  const coverageOrder = { SAFE: 0, PARTIAL: 1, CRITICAL: 2 }
  const prevLevel = coverageOrder[previous.coverage] ?? 0
  const currLevel = coverageOrder[current.coverage] ?? 0

  const deteriorated = currLevel > prevLevel
  const change = currLevel - prevLevel

  let alert = null
  if (deteriorated) {
    if (currLevel === 2) {
      alert = 'STOP_COVERAGE_CRITICAL — stop may not fill before liquidation'
    } else if (currLevel === 1) {
      alert = 'STOP_COVERAGE_PARTIAL — stop may only partially fill'
    }
  }

  return { deteriorated, change, alert }
}

/**
 * Generate a coverage alert message.
 * @param {Object} comparison — output of compareCoverage
 * @param {string} symbol
 * @returns {string | null}
 */
export function coverageAlertMessage(comparison, symbol) {
  if (!comparison.deteriorated) return null
  return `[${symbol}] ${comparison.alert}`
}
