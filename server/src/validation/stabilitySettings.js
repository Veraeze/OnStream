import { STABILITY_DEFAULTS, STABILITY_LIMITS } from '../config/analysisConfig.js'
import { isBlank, parseNumber } from './numbers.js'

// Validates the stability assessment settings. A blank setting uses its
// default. Returns { settings, errors } in the same shape as
// validateRestartEvent.
export function validateStabilitySettings(input = {}) {
  const errors = {}

  const tolerancePercent = readSetting(input, 'tolerance_percent', 'Tolerance (%)', {
    ...STABILITY_LIMITS.tolerancePercent,
    fallback: STABILITY_DEFAULTS.tolerancePercent,
    integer: false,
    errors,
  })
  const consecutiveObservations = readSetting(
    input,
    'consecutive_observations',
    'Consecutive observations',
    {
      ...STABILITY_LIMITS.consecutiveObservations,
      fallback: STABILITY_DEFAULTS.consecutiveObservations,
      integer: true,
      errors,
    },
  )

  if (Object.keys(errors).length > 0) return { settings: null, errors }
  return { settings: { tolerancePercent, consecutiveObservations }, errors }
}

function readSetting(input, field, label, { min, max, fallback, integer, errors }) {
  if (isBlank(input[field])) return fallback
  const value = parseNumber(input[field])
  if (value === null || (integer && !Number.isInteger(value))) {
    errors[field] = `${label} must be ${integer ? 'a whole number' : 'a number'}.`
    return null
  }
  if (value < min || value > max) {
    errors[field] = `${label} must be between ${min} and ${max}.`
    return null
  }
  return value
}
