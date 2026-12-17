import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  validateMeasurements,
  sortChronologically,
  orderForDisplay,
} from '../src/validation/measurements.js'
import { validateRestartEvent } from '../src/validation/restartEvent.js'

const { event } = validateRestartEvent({
  well_id: 'OKN-07',
  shut_in_at: '2026-03-12T18:00:00+01:00',
  restart_at: '2026-03-14T06:00:00+01:00',
  baseline_oil_rate: '1240',
  baseline_water_rate: '310',
  baseline_gas_rate: '1850000',
})

let nextRow = 2
function row(timestamp, oil = '900', water = '320', gas = '1500000', pressure = '450') {
  return {
    rowNumber: nextRow++,
    values: { timestamp, oil_rate: oil, water_rate: water, gas_rate: gas, flowing_pressure: pressure },
  }
}

function validateOne(record) {
  return validateMeasurements([record], event)[0]
}

const codes = (measurement) => measurement.issues.map((issue) => issue.code)

test('a complete row is VALID and its values are parsed', () => {
  const m = validateOne(row('2026-03-14T08:00+01:00', '578', '355', '1123000', '631'))
  assert.equal(m.status, 'VALID')
  assert.deepEqual(
    [m.oilRate, m.waterRate, m.gasRate, m.flowingPressure],
    [578, 355, 1_123_000, 631],
  )
})

test('zero production rates are valid observations', () => {
  const m = validateOne(row('2026-03-14T06:00+01:00', '0', '0', '0', '1012'))
  assert.equal(m.status, 'VALID')
  assert.equal(m.oilRate, 0)
})

test('a measurement exactly at the restart time is valid', () => {
  assert.equal(validateOne(row('2026-03-14T05:00Z')).status, 'VALID')
})

test('measurements before the restart are INVALID', () => {
  const m = validateOne(row('2026-03-14T05:59+01:00'))
  assert.equal(m.status, 'INVALID')
  assert.deepEqual(codes(m), ['BEFORE_RESTART'])
})

test('invalid, blank and offset-less timestamps are INVALID', () => {
  assert.deepEqual(codes(validateOne(row('2026-03-14T12:00'))), ['INVALID_TIMESTAMP'])
  assert.deepEqual(codes(validateOne(row('2026-02-30T12:00Z'))), ['INVALID_TIMESTAMP'])
  assert.deepEqual(codes(validateOne(row('not a date'))), ['INVALID_TIMESTAMP'])
  assert.deepEqual(codes(validateOne(row(''))), ['MISSING_VALUE'])
})

test('invalid and non-finite numbers are INVALID', () => {
  for (const bad of ['abc', '1.66 MMscf', 'NaN', 'Infinity', '1e400']) {
    const m = validateOne(row('2026-03-14T08:00Z', '900', '320', bad))
    assert.equal(m.status, 'INVALID', bad)
    assert.deepEqual(codes(m), ['INVALID_NUMBER'])
    assert.equal(m.gasRate, null)
  }
})

test('blank rates are INVALID', () => {
  const m = validateOne(row('2026-03-14T08:00Z', '900', ''))
  assert.equal(m.status, 'INVALID')
  assert.deepEqual(codes(m), ['MISSING_VALUE'])
})

test('negative production rates are INVALID', () => {
  const m = validateOne(row('2026-03-14T08:00Z', '-578'))
  assert.equal(m.status, 'INVALID')
  assert.deepEqual(codes(m), ['NEGATIVE_RATE'])
})

test('negative flowing pressure is a WARNING: rates kept, pressure not used', () => {
  const m = validateOne(row('2026-03-14T08:00Z', '905', '346', '1492000', '-3'))
  assert.equal(m.status, 'WARNING')
  assert.deepEqual(codes(m), ['NEGATIVE_PRESSURE'])
  assert.equal(m.oilRate, 905)
  assert.equal(m.flowingPressure, null)
  assert.equal(m.original.flowing_pressure, '-3', 'original value is preserved')
})

test('blank flowing pressure is allowed and means not measured', () => {
  const m = validateOne(row('2026-03-14T08:00Z', '900', '320', '1500000', ''))
  assert.equal(m.status, 'VALID')
  assert.equal(m.flowingPressure, null)
})

test('invalid flowing pressure text is INVALID', () => {
  assert.equal(validateOne(row('2026-03-14T08:00Z', '900', '320', '1500000', 'n/a')).status, 'INVALID')
})

test('every row sharing a measurement instant is INVALID, across offsets', () => {
  const measurements = validateMeasurements(
    [
      row('2026-03-14T14:00+01:00', '1172'),
      row('2026-03-14T13:00Z', '1180'),
      row('2026-03-14T15:00+01:00'),
    ],
    event,
  )
  assert.deepEqual(measurements.map((m) => m.status), ['INVALID', 'INVALID', 'VALID'])
  assert.deepEqual(codes(measurements[0]), ['DUPLICATE_TIMESTAMP'])
})

test('a row can carry several issues', () => {
  const m = validateOne(row('2026-03-14T08:00Z', '-1', 'abc', '', '-5'))
  assert.deepEqual(codes(m).sort(), ['INVALID_NUMBER', 'MISSING_VALUE', 'NEGATIVE_PRESSURE', 'NEGATIVE_RATE'])
  assert.equal(m.status, 'INVALID')
})

test('original values are never modified', () => {
  const record = row('  2026-03-14T08:00Z ', ' 900 ')
  const before = structuredClone(record.values)
  const [m] = validateMeasurements([record], event)
  assert.deepEqual(record.values, before)
  assert.deepEqual(m.original, before)
})

test('sorts usable measurements chronologically with irregular intervals', () => {
  const measurements = validateMeasurements(
    [
      row('2026-03-15T10:00+01:00'),
      row('2026-03-14T06:30+01:00'),
      row('bad'),
      row('2026-03-14T08:00+01:00', '-1'),
      row('2026-03-14T07:00+01:00'),
      row('2026-03-14T16:00+01:00'),
    ],
    event,
  )
  const sorted = sortChronologically(measurements)
  assert.deepEqual(
    sorted.map((m) => m.original.timestamp),
    ['2026-03-14T06:30+01:00', '2026-03-14T07:00+01:00', '2026-03-14T16:00+01:00', '2026-03-15T10:00+01:00'],
  )
  assert.equal(measurements[0].original.timestamp, '2026-03-15T10:00+01:00', 'file order untouched')
})

test('display order puts rows with unreadable timestamps last', () => {
  const measurements = validateMeasurements(
    [row('bad'), row('2026-03-14T09:00+01:00'), row('2026-03-14T08:00+01:00', '-1')],
    event,
  )
  assert.deepEqual(
    orderForDisplay(measurements).map((m) => m.original.timestamp),
    ['2026-03-14T08:00+01:00', '2026-03-14T09:00+01:00', 'bad'],
  )
})
