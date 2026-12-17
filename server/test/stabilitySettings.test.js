import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateStabilitySettings } from '../src/validation/stabilitySettings.js'

test('uses defaults (5%, 4 observations) when settings are blank', () => {
  assert.deepEqual(validateStabilitySettings({}).settings, {
    tolerancePercent: 5,
    consecutiveObservations: 4,
  })
})

test('accepts custom settings inside the allowed ranges', () => {
  const { settings, errors } = validateStabilitySettings({
    tolerance_percent: '2.5',
    consecutive_observations: '6',
  })
  assert.deepEqual(errors, {})
  assert.deepEqual(settings, { tolerancePercent: 2.5, consecutiveObservations: 6 })
})

test('rejects fewer than 3 consecutive observations', () => {
  const { settings, errors } = validateStabilitySettings({ consecutive_observations: '2' })
  assert.equal(settings, null)
  assert.match(errors.consecutive_observations, /between 3 and 50/)
})

test('rejects a non-integer observation count', () => {
  const { errors } = validateStabilitySettings({ consecutive_observations: '4.5' })
  assert.match(errors.consecutive_observations, /whole number/)
})

test('rejects tolerances outside 0.5% to 50% and non-numbers', () => {
  assert.match(validateStabilitySettings({ tolerance_percent: '0' }).errors.tolerance_percent, /between/)
  assert.match(validateStabilitySettings({ tolerance_percent: '60' }).errors.tolerance_percent, /between/)
  assert.match(validateStabilitySettings({ tolerance_percent: 'NaN' }).errors.tolerance_percent, /number/)
})
