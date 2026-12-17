import { RATE_COLUMNS } from '../config/analysisConfig.js'
import { identityMapping } from '../ingestion/columnMapping.js'
import { isBlank, parseNumber } from './numbers.js'
import { parseTimestamp } from './timestamps.js'

export const MEASUREMENT_STATUS = { VALID: 'VALID', WARNING: 'WARNING', INVALID: 'INVALID' }

// Row-level validation of post-restart measurements.
//
// Rules (agreed decisions D1-D4):
// - A row with an ERROR is INVALID: it stays in the results and the report,
//   with its reasons, but is excluded from every calculation.
// - A row with only WARNINGS is still used in the calculations.
// - Negative oil, water or gas rate: error (physically impossible).
// - Negative flowing pressure: warning; the rates are used, the pressure
//   value is not.
// - Blank flowing pressure: allowed, means "not measured". Blank rates are
//   errors. Zero is a valid rate.
// - Rows sharing the same instant: every copy is INVALID, because there is
//   no way to tell which reading is correct.
// - A measurement exactly at the restart time is valid (elapsed 0 h).
//
// columnMapping says which header holds each field (see columnMapping.js).
// The original CSV text in record.values is never changed.
export function validateMeasurements(records, restartEvent, columnMapping = identityMapping()) {
  const measurements = records.map((record) => validateRow(record, restartEvent, columnMapping))
  flagDuplicateTimestamps(measurements)
  for (const measurement of measurements) {
    measurement.status = statusFromIssues(measurement.issues)
  }
  return measurements
}

// Usable measurements in chronological order. Sorting returns a new array;
// the input order (file order) is left untouched.
export function sortChronologically(measurements) {
  return measurements
    .filter((m) => m.status !== MEASUREMENT_STATUS.INVALID)
    .toSorted((a, b) => a.timestamp.instantMs - b.timestamp.instantMs)
}

// Every row for display: rows with a readable timestamp in time order
// (file order breaks ties), then rows whose timestamp could not be read.
export function orderForDisplay(measurements) {
  return measurements.toSorted((a, b) => {
    if (a.timestamp && b.timestamp) {
      return a.timestamp.instantMs - b.timestamp.instantMs || a.rowNumber - b.rowNumber
    }
    if (a.timestamp) return -1
    if (b.timestamp) return 1
    return a.rowNumber - b.rowNumber
  })
}

function validateRow({ rowNumber, values: original }, restartEvent, columnMapping) {
  const issues = []
  // The required fields of this row, read through the column mapping.
  const values = Object.fromEntries(
    Object.entries(columnMapping).map(([field, column]) => [field, original[column]]),
  )

  const timestamp = isBlank(values.timestamp) ? null : parseTimestamp(values.timestamp)
  if (isBlank(values.timestamp)) {
    issues.push(error('timestamp', 'MISSING_VALUE', 'Timestamp is blank.'))
  } else if (!timestamp) {
    issues.push(
      error('timestamp', 'INVALID_TIMESTAMP', 'Timestamp is not ISO 8601 with a UTC offset (e.g. 2026-03-14T06:00:00+01:00).'),
    )
  } else if (timestamp.instantMs < restartEvent.restartAt.instantMs) {
    issues.push(error('timestamp', 'BEFORE_RESTART', 'Measurement is timestamped before the restart.'))
  }

  const rates = {}
  for (const column of RATE_COLUMNS) {
    rates[column] = readRate(values[column], column, issues)
  }

  const flowingPressure = readPressure(values.flowing_pressure, issues)

  return {
    rowNumber,
    original,
    timestamp,
    oilRate: rates.oil_rate,
    waterRate: rates.water_rate,
    gasRate: rates.gas_rate,
    flowingPressure,
    issues,
    status: null,
  }
}

function readRate(value, column, issues) {
  const label = column.replace('_', ' ')
  if (isBlank(value)) {
    issues.push(error(column, 'MISSING_VALUE', `${capitalise(label)} is blank.`))
    return null
  }
  const rate = parseNumber(value)
  if (rate === null) {
    issues.push(error(column, 'INVALID_NUMBER', `${capitalise(label)} is not a valid finite number.`))
    return null
  }
  if (rate < 0) {
    issues.push(error(column, 'NEGATIVE_RATE', `${capitalise(label)} is negative, which is physically impossible.`))
    return null
  }
  return rate
}

// Returns the pressure to use in analysis, or null (not measured or not usable).
function readPressure(value, issues) {
  if (isBlank(value)) return null
  const pressure = parseNumber(value)
  if (pressure === null) {
    issues.push(error('flowing_pressure', 'INVALID_NUMBER', 'Flowing pressure is not a valid finite number.'))
    return null
  }
  if (pressure < 0) {
    issues.push(
      warning('flowing_pressure', 'NEGATIVE_PRESSURE', 'Flowing pressure is negative; check the gauge. Rates are still used, this pressure is not.'),
    )
    return null
  }
  return pressure
}

function flagDuplicateTimestamps(measurements) {
  const byInstant = Map.groupBy(
    measurements.filter((m) => m.timestamp),
    (m) => m.timestamp.instantMs,
  )
  for (const group of byInstant.values()) {
    if (group.length < 2) continue
    const rows = group.map((m) => m.rowNumber).join(', ')
    for (const measurement of group) {
      measurement.issues.push(
        error('timestamp', 'DUPLICATE_TIMESTAMP', `Same measurement time as rows ${rows}; all copies are excluded.`),
      )
    }
  }
}

function statusFromIssues(issues) {
  if (issues.some((issue) => issue.severity === 'error')) return MEASUREMENT_STATUS.INVALID
  if (issues.length > 0) return MEASUREMENT_STATUS.WARNING
  return MEASUREMENT_STATUS.VALID
}

function error(field, code, message) {
  return { field, code, severity: 'error', message }
}

function warning(field, code, message) {
  return { field, code, severity: 'warning', message }
}

function capitalise(text) {
  return text[0].toUpperCase() + text.slice(1)
}
