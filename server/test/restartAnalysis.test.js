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

test('stability result is included with timestamps, rows and recovery', async () => {
  const { readFile } = await import('node:fs/promises')
  const { parseProductionCsv } = await import('../src/ingestion/productionCsv.js')
  const buffer = await readFile(new URL('../../sample-data/restart_field_demo.csv', import.meta.url))
  const parsed = parseProductionCsv(buffer)
  const { stability } = analyseRestart({ event: eventWith(), settings, ...parsed })
  assert.equal(stability.result, 'CRITERION_MET')
  assert.equal(stability.window.timeToStabilityHours, 8)
  assert.equal(stability.window.confirmedAtHours, 12)
  assert.equal(stability.window.startTimestamp, '2026-03-14T14:00+01:00')
  assert.deepEqual(stability.window.rowNumbers, [11, 12, 13, 14])
  assert.equal(stability.window.meanOilRate, 1203.5)
  assert.ok(Math.abs(stability.window.meanOilRecoveryPercent - 97.056451) < 1e-5)
  assert.match(stability.message, /met at 8 h after restart \(±5% over 4 consecutive observations\), confirmed at 12 h/)
  assert.match(stability.caveat, /not an operational judgement/)
})

test('insufficient observations produce an explanatory message', () => {
  const { stability } = analyseRestart({
    event: eventWith(),
    settings,
    columns,
    records: records([
      ['2026-03-14T08:00+01:00', '578', '355', '1123000'],
      ['2026-03-14T09:00+01:00', '755', '346', '1311000'],
    ]),
  })
  assert.equal(stability.result, 'INSUFFICIENT_DATA')
  assert.equal(stability.message, 'Stability could not be established: 2 valid observations, 4 required.')
})
