import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyseRestart } from '../src/services/restartAnalysis.js'
import { validateRestartEvent } from '../src/validation/restartEvent.js'
import { HttpError } from '../src/utils/httpError.js'

function eventWith(overrides = {}) {
  return validateRestartEvent({
    well_id: 'OKN-07',
    shut_in_at: '2026-03-12T18:00:00+01:00',
    restart_at: '2026-03-14T06:00:00+01:00',
    baseline_oil_rate: '1240',
    baseline_water_rate: '310',
    baseline_gas_rate: '1850000',
    ...overrides,
  }).event
}

const settings = { tolerancePercent: 5, consecutiveObservations: 4 }
const columns = ['timestamp', 'oil_rate', 'water_rate', 'gas_rate', 'flowing_pressure']

function records(rows) {
  return rows.map(([timestamp, oil, water, gas, pressure = ''], i) => ({
    rowNumber: i + 2,
    values: { timestamp, oil_rate: oil, water_rate: water, gas_rate: gas, flowing_pressure: pressure },
  }))
}

test('latest values come from the last measurement in time, not file order', () => {
  const result = analyseRestart({
    event: eventWith(),
    settings,
    columns,
    records: records([
      ['2026-03-15T06:00+01:00', '1170', '329', '1747000', '428'],
      ['2026-03-14T08:00+01:00', '578', '355', '1123000', '631'],
    ]),
  })
  assert.equal(result.summary.latest.timestamp, '2026-03-15T06:00+01:00')
  assert.equal(result.summary.latest.elapsedHours, 24)
  assert.equal(result.summary.latest.oil.shortfall, 70)
  assert.equal(result.summary.firstElapsedHours, 2)
  assert.deepEqual(
    result.measurements.map((m) => m.timestamp),
    ['2026-03-14T08:00+01:00', '2026-03-15T06:00+01:00'],
  )
})

test('invalid rows are listed with null calculations and excluded from the summary', () => {
  const result = analyseRestart({
    event: eventWith(),
    settings,
    columns,
    records: records([
      ['2026-03-14T08:00+01:00', '578', '355', '1123000'],
      ['2026-03-14T09:00+01:00', '-1', '355', '1123000'],
    ]),
  })
  const invalid = result.measurements.find((m) => m.status === 'INVALID')
  assert.equal(invalid.elapsedHours, null)
  assert.equal(invalid.oil, null)
  assert.deepEqual(
    [result.summary.validCount, result.summary.invalidCount, result.summary.usableCount],
    [1, 1, 1],
  )
  assert.equal(result.summary.latest.elapsedHours, 2)
})

test('warning rows are used in the calculations', () => {
  const result = analyseRestart({
    event: eventWith(),
    settings,
    columns,
    records: records([['2026-03-14T10:00+01:00', '905', '346', '1492000', '-3']]),
  })
  assert.equal(result.summary.warningCount, 1)
  assert.equal(result.summary.usableCount, 1)
  assert.equal(result.summary.latest.flowingPressure, null)
})

test('zero water baseline: water recovery unavailable, shortfall still calculated', () => {
  const result = analyseRestart({
    event: eventWith({ baseline_water_rate: '0' }),
    settings,
    columns,
    records: records([['2026-03-14T08:00+01:00', '578', '12', '1123000']]),
  })
  assert.equal(result.summary.latest.water.recoveryPercent, null)
  assert.equal(result.summary.latest.water.recoveryUnavailable, 'BASELINE_ZERO')
  assert.equal(result.summary.latest.water.shortfall, -12)
})

test('rejects an upload with no usable measurements', () => {
  assert.throws(
    () =>
      analyseRestart({
        event: eventWith(),
        settings,
        columns,
        records: records([['2026-03-14T05:00+01:00', '0', '0', '0']]),
      }),
    (err) => err instanceof HttpError && err.code === 'NO_VALID_MEASUREMENTS',
  )
})

test('the event is described with its original timestamp text', () => {
  const result = analyseRestart({
    event: eventWith(),
    settings,
    columns,
    records: records([['2026-03-14T08:00+01:00', '578', '355', '1123000']]),
  })
  assert.equal(result.event.restartAt, '2026-03-14T06:00:00+01:00')
  assert.equal(result.event.restartOffsetMinutes, 60)
  assert.equal(result.event.shutInDurationHours, 36)
})
