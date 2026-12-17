import {
  calculateElapsedHours,
  calculatePhaseRecovery,
  calculateRecoveryPercentage,
} from '../calculations/recovery.js'
import { assessProductionStability, STABILITY_RESULT } from '../calculations/stability.js'
import {
  MEASUREMENT_STATUS,
  orderForDisplay,
  sortChronologically,
  validateMeasurements,
} from '../validation/measurements.js'
import { HttpError } from '../utils/httpError.js'
import { identityMapping } from '../ingestion/columnMapping.js'

// Runs a restart analysis from an already-validated restart event, stability
// settings and the parsed CSV records. Returns a plain object ready to send
// as JSON or to turn into a report.
export function analyseRestart({ event, settings, columns, records, columnMapping = identityMapping() }) {
  const measurements = validateMeasurements(records, event, columnMapping)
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

  const stability = describeStability(
    assessProductionStability(
      usable.map((m) => ({ elapsedHours: results.get(m).elapsedHours, oilRate: m.oilRate })),
      settings,
    ),
    usable,
    event,
    settings,
  )

  return {
    event: describeEvent(event),
    settings,
    columns,
    columnMapping,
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
    stability,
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

const STABILITY_CAVEAT =
  'This is a mathematical criterion on the measured oil rate, not an operational judgement that the well is stable.'

// Adds the timestamps, rows, recovery and a plain-language message to the
// raw stability assessment.
function describeStability(assessment, usable, event, settings) {
  const criterion = `±${settings.tolerancePercent}% over ${settings.consecutiveObservations} consecutive observations`
  const described = { ...assessment, criterion, caveat: STABILITY_CAVEAT }

  if (assessment.result === STABILITY_RESULT.INSUFFICIENT_DATA) {
    described.message =
      `Stability could not be established: ${assessment.observationsAvailable} valid observations, ` +
      `${assessment.observationsRequired} required.`
    return described
  }

  if (assessment.result === STABILITY_RESULT.CRITERION_NOT_MET) {
    described.message = assessment.allWindowsZeroRate
      ? 'Stability criterion not met: the oil rate was zero throughout the available data.'
      : `Stability criterion not met in the available data (${criterion}).`
    return described
  }

  const { window } = assessment
  const windowMeasurements = usable.slice(window.startIndex, window.startIndex + settings.consecutiveObservations)
  described.window = {
    ...window,
    startTimestamp: windowMeasurements[0].timestamp.text,
    confirmedTimestamp: windowMeasurements.at(-1).timestamp.text,
    rowNumbers: windowMeasurements.map((m) => m.rowNumber),
    meanOilRecoveryPercent: calculateRecoveryPercentage(window.meanOilRate, event.baseline.oilRate),
  }
  described.message =
    `Stability criterion met at ${formatHours(window.timeToStabilityHours)} h after restart ` +
    `(${criterion}), confirmed at ${formatHours(window.confirmedAtHours)} h.`
  return described
}

function formatHours(hours) {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(2)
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
