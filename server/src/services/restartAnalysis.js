import {
  calculateElapsedHours,
  calculatePhaseRecovery,
} from '../calculations/recovery.js'
import {
  MEASUREMENT_STATUS,
  orderForDisplay,
  sortChronologically,
  validateMeasurements,
} from '../validation/measurements.js'
import { HttpError } from '../utils/httpError.js'

// Runs a restart analysis from an already-validated restart event, stability
// settings and the parsed CSV records. Returns a plain object ready to send
// as JSON or to turn into a report.
export function analyseRestart({ event, settings, columns, records }) {
  const measurements = validateMeasurements(records, event)
  const usable = sortChronologically(measurements)

  if (usable.length === 0) {
    throw new HttpError(
      422,
      'NO_VALID_MEASUREMENTS',
      'None of the measurements can be used. Check that timestamps include a UTC offset and are after the restart.',
    )
  }

  const results = new Map(
    usable.map((m) => [m, calculateMeasurementRecovery(m, event)]),
  )

  const rows = orderForDisplay(measurements).map((m) => ({
    rowNumber: m.rowNumber,
    original: m.original,
    timestamp: m.timestamp?.text ?? null,
    status: m.status,
    issues: m.issues,
    ...(results.get(m) ?? emptyRecovery()),
  }))

  const latest = results.get(usable.at(-1))

  return {
    event: describeEvent(event),
    settings,
    columns,
    summary: {
      totalRows: measurements.length,
      validCount: countStatus(measurements, MEASUREMENT_STATUS.VALID),
      warningCount: countStatus(measurements, MEASUREMENT_STATUS.WARNING),
      invalidCount: countStatus(measurements, MEASUREMENT_STATUS.INVALID),
      usableCount: usable.length,
      firstElapsedHours: results.get(usable[0]).elapsedHours,
      lastElapsedHours: latest.elapsedHours,
      latest: { timestamp: usable.at(-1).timestamp.text, ...latest },
    },
    measurements: rows,
  }
}

function calculateMeasurementRecovery(measurement, event) {
  const { baseline } = event
  return {
    elapsedHours: calculateElapsedHours(measurement.timestamp.instantMs, event.restartAt.instantMs),
    oil: calculatePhaseRecovery(measurement.oilRate, baseline.oilRate),
    water: calculatePhaseRecovery(measurement.waterRate, baseline.waterRate),
    gas: calculatePhaseRecovery(measurement.gasRate, baseline.gasRate),
    flowingPressure: measurement.flowingPressure,
  }
}

// Invalid rows have no calculated values.
function emptyRecovery() {
  return { elapsedHours: null, oil: null, water: null, gas: null, flowingPressure: null }
}

function describeEvent(event) {
  return {
    wellId: event.wellId,
    shutInAt: event.shutInAt.text,
    restartAt: event.restartAt.text,
    restartOffsetMinutes: event.restartAt.offsetMinutes,
    shutInDurationHours: event.shutInDurationHours,
    baseline: event.baseline,
  }
}

function countStatus(measurements, status) {
  return measurements.filter((m) => m.status === status).length
}
