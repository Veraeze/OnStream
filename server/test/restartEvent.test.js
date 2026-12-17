import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateRestartEvent } from '../src/validation/restartEvent.js'

// A realistic event: 36-hour shut-in for a flowline repair.
function validInput(overrides = {}) {
  return {
    well_id: 'OKN-07',
    shut_in_at: '2026-03-12T18:00:00+01:00',
    restart_at: '2026-03-14T06:00:00+01:00',
    baseline_oil_rate: '1240',
    baseline_water_rate: '310',
    baseline_gas_rate: '1850000',
    baseline_flowing_pressure: '420',
    ...overrides,
  }
}

test('accepts a valid restart event and normalises it', () => {
  const { event, errors } = validateRestartEvent(validInput())
  assert.deepEqual(errors, {})
  assert.equal(event.wellId, 'OKN-07')
  assert.equal(event.restartAt.instantMs, Date.UTC(2026, 2, 14, 5, 0))
  assert.equal(event.restartAt.offsetMinutes, 60)
  assert.equal(event.shutInDurationHours, 36)
  assert.deepEqual(event.baseline, {
    oilRate: 1240,
    waterRate: 310,
    gasRate: 1_850_000,
    flowingPressure: 420,
  })
})

test('rejects a restart earlier than the shut-in', () => {
  const { event, errors } = validateRestartEvent(
    validInput({ shut_in_at: '2026-03-14T06:00:00Z', restart_at: '2026-03-12T18:00:00Z' }),
  )
  assert.equal(event, null)
  assert.match(errors.restart_at, /later than the shut-in/)
})

test('rejects a restart at the same instant as the shut-in', () => {
  const { errors } = validateRestartEvent(
    validInput({ shut_in_at: '2026-03-14T06:00:00+01:00', restart_at: '2026-03-14T05:00:00Z' }),
  )
  assert.match(errors.restart_at, /later than the shut-in/)
})

test('compares shut-in and restart as absolute instants across offsets', () => {
  // 06:30+01:00 is 05:30Z, which is BEFORE a 06:00Z shut-in.
  const { errors } = validateRestartEvent(
    validInput({ shut_in_at: '2026-03-14T06:00:00Z', restart_at: '2026-03-14T06:30:00+01:00' }),
  )
  assert.match(errors.restart_at, /later than the shut-in/)
})

test('rejects timestamps without an offset', () => {
  const { errors } = validateRestartEvent(validInput({ restart_at: '2026-03-14T06:00:00' }))
  assert.match(errors.restart_at, /UTC offset/)
})

test('requires every field except baseline flowing pressure', () => {
  const { event, errors } = validateRestartEvent({})
  assert.equal(event, null)
  assert.deepEqual(Object.keys(errors).sort(), [
    'baseline_gas_rate',
    'baseline_oil_rate',
    'baseline_water_rate',
    'restart_at',
    'shut_in_at',
    'well_id',
  ])
})

test('blank baseline flowing pressure means "not entered" (null), not zero', () => {
  const { event } = validateRestartEvent(validInput({ baseline_flowing_pressure: '' }))
  assert.equal(event.baseline.flowingPressure, null)
})

test('accepts zero baseline rates', () => {
  const { event, errors } = validateRestartEvent(
    validInput({ baseline_water_rate: '0', baseline_gas_rate: '0' }),
  )
  assert.deepEqual(errors, {})
  assert.equal(event.baseline.waterRate, 0)
  assert.equal(event.baseline.gasRate, 0)
})

test('rejects negative baselines', () => {
  const { errors } = validateRestartEvent(
    validInput({ baseline_oil_rate: '-5', baseline_flowing_pressure: '-1' }),
  )
  assert.match(errors.baseline_oil_rate, /cannot be negative/)
  assert.match(errors.baseline_flowing_pressure, /cannot be negative/)
})

test('rejects invalid and non-finite baseline numbers', () => {
  const { errors } = validateRestartEvent(
    validInput({ baseline_oil_rate: 'abc', baseline_water_rate: 'Infinity', baseline_gas_rate: '1e400' }),
  )
  assert.match(errors.baseline_oil_rate, /must be a number/)
  assert.match(errors.baseline_water_rate, /must be a number/)
  assert.match(errors.baseline_gas_rate, /must be a number/)
})

test('trims the well ID and rejects a blank or over-long one', () => {
  assert.equal(validateRestartEvent(validInput({ well_id: '  OKN-07 ' })).event.wellId, 'OKN-07')
  assert.match(validateRestartEvent(validInput({ well_id: '   ' })).errors.well_id, /required/)
  assert.match(validateRestartEvent(validInput({ well_id: 'X'.repeat(65) })).errors.well_id, /64/)
})
