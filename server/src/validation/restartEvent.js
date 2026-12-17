import { WELL_ID_MAX_LENGTH } from '../config/analysisConfig.js'
import { isBlank, parseNumber } from './numbers.js'
import { parseTimestamp } from './timestamps.js'

const TIMESTAMP_HINT = 'Use ISO 8601 with a UTC offset, e.g. 2026-03-14T06:00:00+01:00.'

const BASELINE_RATES = [
  { field: 'baseline_oil_rate', key: 'oilRate', label: 'Baseline oil rate', unit: 'STB/d' },
  { field: 'baseline_water_rate', key: 'waterRate', label: 'Baseline water rate', unit: 'STB/d' },
  { field: 'baseline_gas_rate', key: 'gasRate', label: 'Baseline gas rate', unit: 'scf/d' },
]

// Validates the restart event the user entered. Input field names match the
// form and API (snake_case). Returns { event, errors }:
// - errors maps each invalid field to a message ({} when all are valid)
// - event is the normalised restart event, or null when there are errors.
export function validateRestartEvent(input = {}) {
  const errors = {}

  const wellId = isBlank(input.well_id) ? '' : String(input.well_id).trim()
  if (wellId === '') {
    errors.well_id = 'Well ID is required.'
  } else if (wellId.length > WELL_ID_MAX_LENGTH) {
    errors.well_id = `Well ID must be ${WELL_ID_MAX_LENGTH} characters or fewer.`
  }

  const shutInAt = readTimestamp(input, 'shut_in_at', 'Shut-in time', errors)
  const restartAt = readTimestamp(input, 'restart_at', 'Restart time', errors)
  if (shutInAt && restartAt && restartAt.instantMs <= shutInAt.instantMs) {
    errors.restart_at = 'Restart time must be later than the shut-in time.'
  }

  const baseline = {}
  for (const { field, key, label, unit } of BASELINE_RATES) {
    baseline[key] = readNonNegative(input, field, `${label} (${unit})`, errors, { required: true })
  }
  baseline.flowingPressure = readNonNegative(
    input,
    'baseline_flowing_pressure',
    'Baseline flowing pressure (psig)',
    errors,
    { required: false },
  )

  if (Object.keys(errors).length > 0) return { event: null, errors }

  return {
    event: {
      wellId,
      shutInAt,
      restartAt,
      shutInDurationHours: (restartAt.instantMs - shutInAt.instantMs) / 3_600_000,
      baseline,
    },
    errors,
  }
}

function readTimestamp(input, field, label, errors) {
  if (isBlank(input[field])) {
    errors[field] = `${label} is required.`
    return null
  }
  const timestamp = parseTimestamp(String(input[field]))
  if (!timestamp) {
    errors[field] = `${label} is not a valid timestamp. ${TIMESTAMP_HINT}`
  }
  return timestamp
}

// Reads a number that must be zero or greater. An optional blank field
// returns null (not entered), which is different from 0.
function readNonNegative(input, field, label, errors, { required }) {
  if (isBlank(input[field])) {
    if (required) errors[field] = `${label} is required. Enter 0 if the well did not produce it.`
    return null
  }
  const value = parseNumber(input[field])
  if (value === null) {
    errors[field] = `${label} must be a number.`
    return null
  }
  if (value < 0) {
    errors[field] = `${label} cannot be negative.`
    return null
  }
  return value
}
