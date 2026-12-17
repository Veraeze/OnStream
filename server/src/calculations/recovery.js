// Production recovery calculations. Plain functions on numbers: no
// validation, parsing or HTTP here, so each formula can be tested alone.

const MS_PER_HOUR = 3_600_000

// Elapsed time from restart to a measurement, in hours.
// Both arguments are absolute instants in milliseconds, so timezone offsets
// have already been accounted for.
export function calculateElapsedHours(measurementInstantMs, restartInstantMs) {
  return (measurementInstantMs - restartInstantMs) / MS_PER_HOUR
}

// Recovery (%) = measured rate / baseline rate x 100.
// Returns null when the baseline is 0: the ratio is undefined, and showing
// Infinity or 0% would be misleading. Values above 100% are kept.
export function calculateRecoveryPercentage(measuredRate, baselineRate) {
  if (baselineRate === 0) return null
  return (measuredRate / baselineRate) * 100
}

// Rate shortfall = baseline rate - measured rate (same unit as the rates).
// Positive: producing below baseline. Negative: above baseline. Never
// clamped to zero. This is a RATE (per day), not a deferred volume.
export function calculateProductionShortfall(baselineRate, measuredRate) {
  return baselineRate - measuredRate
}

export const RECOVERY_UNAVAILABLE = {
  BASELINE_ZERO: 'Pre-shut-in rate was 0, so recovery % is not defined.',
}

// Recovery metrics for one phase (oil, water or gas) of one measurement.
export function calculatePhaseRecovery(measuredRate, baselineRate) {
  const recoveryPercent = calculateRecoveryPercentage(measuredRate, baselineRate)
  return {
    rate: measuredRate,
    recoveryPercent,
    recoveryUnavailable: recoveryPercent === null ? 'BASELINE_ZERO' : null,
    shortfall: calculateProductionShortfall(baselineRate, measuredRate),
  }
}
