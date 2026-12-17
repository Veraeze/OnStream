import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assessProductionStability, isWithinBand } from '../src/calculations/stability.js'

const DEFAULTS = { tolerancePercent: 5, consecutiveObservations: 4 }

// Builds observations from [elapsedHours, oilRate] pairs.
const obs = (pairs) => pairs.map(([elapsedHours, oilRate]) => ({ elapsedHours, oilRate }))

test('detects stability with the worked example from the plan', () => {
  const result = assessProductionStability(
    obs([[10, 600], [12, 760], [14, 812], [16.5, 838], [19, 851], [22, 826]]),
    DEFAULTS,
  )
  assert.equal(result.result, 'CRITERION_MET')
  assert.equal(result.window.timeToStabilityHours, 14)
  assert.equal(result.window.confirmedAtHours, 22)
  assert.equal(result.window.windowSpanHours, 8)
  assert.equal(result.window.meanOilRate, 831.75)
  assert.equal(result.window.startIndex, 2)
})

test('a single observation (or too few) cannot establish stability', () => {
  assert.equal(assessProductionStability(obs([[1, 1000]]), DEFAULTS).result, 'INSUFFICIENT_DATA')
  const result = assessProductionStability(obs([[1, 1000], [2, 1000], [3, 1000]]), DEFAULTS)
  assert.equal(result.result, 'INSUFFICIENT_DATA')
  assert.equal(result.observationsAvailable, 3)
  assert.equal(result.observationsRequired, 4)
  assert.equal(assessProductionStability([], DEFAULTS).result, 'INSUFFICIENT_DATA')
})

test('reports criterion not met when no window qualifies', () => {
  const result = assessProductionStability(
    obs([[1, 200], [2, 400], [3, 600], [4, 800], [5, 1000], [6, 1200]]),
    DEFAULTS,
  )
  assert.equal(result.result, 'CRITERION_NOT_MET')
  assert.equal(result.window, null)
  assert.equal(result.allWindowsZeroRate, false)
})

test('a zero mean never qualifies and is reported as zero rate', () => {
  const result = assessProductionStability(obs([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]), DEFAULTS)
  assert.equal(result.result, 'CRITERION_NOT_MET')
  assert.equal(result.allWindowsZeroRate, true)
})

test('zero-rate windows are skipped and later production can still qualify', () => {
  const result = assessProductionStability(
    obs([[0, 0], [1, 0], [2, 0], [3, 0], [4, 980], [5, 1000], [6, 1010], [7, 995]]),
    DEFAULTS,
  )
  assert.equal(result.result, 'CRITERION_MET')
  assert.equal(result.window.timeToStabilityHours, 4)
})

test('band is ±T% around the mean, inclusive at the edge', () => {
  assert.equal(isWithinBand(obs([[0, 95], [1, 105]]), 100, 5), true)
  assert.equal(isWithinBand(obs([[0, 94.9], [1, 105.1]]), 100, 5), false)
  // 800 and 880: mean 840, band 798 to 882, so they qualify at 5% even
  // though the total spread is 9.5% of the mean.
  assert.equal(isWithinBand(obs([[0, 800], [1, 880]]), 840, 5), true)
})

test('tolerance and observation count change the result', () => {
  const series = obs([[1, 1000], [2, 1040], [3, 980], [4, 1020], [5, 1000], [6, 1010], [7, 1005]])
  assert.equal(assessProductionStability(series, DEFAULTS).window.timeToStabilityHours, 1)
  assert.equal(
    assessProductionStability(series, { tolerancePercent: 1, consecutiveObservations: 3 }).window.timeToStabilityHours,
    4,
  )
  assert.equal(
    assessProductionStability(series, { tolerancePercent: 1, consecutiveObservations: 4 }).result,
    'CRITERION_NOT_MET',
  )
})

test('irregular intervals: count-based window reports the real time span', () => {
  const result = assessProductionStability(
    obs([[0.5, 300], [1, 700], [8, 1000], [8.5, 1010], [20, 990], [44, 1005]]),
    DEFAULTS,
  )
  assert.equal(result.window.timeToStabilityHours, 8)
  assert.equal(result.window.confirmedAtHours, 44)
  assert.equal(result.window.windowSpanHours, 36)
})

test('documented limitation: a slow steady decline can pass the band', () => {
  const result = assessProductionStability(obs([[0, 1000], [6, 985], [12, 970], [18, 955]]), DEFAULTS)
  assert.equal(result.result, 'CRITERION_MET')
})
