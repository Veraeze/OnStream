// Production stability assessment: consecutive-observation band on oil rate.
//
// Method (approved):
// 1. Use valid oil-rate observations in time order.
// 2. Slide a window of N consecutive observations along the series.
// 3. A window qualifies when its mean oil rate m is above zero and every
//    rate in the window lies within ±T% of m:
//        max(q) <= m * (1 + T/100)   and   min(q) >= m * (1 - T/100)
// 4. The first qualifying window is reported. Time to stability is the
//    elapsed time of its FIRST observation; it is confirmed at its LAST.
//
// This is a mathematical criterion on measured oil rate, not an operational
// judgement that the well is stable. Known limitations: a slow steady
// decline can stay inside the band, and a later loss of stability is not
// reported.

export const STABILITY_RESULT = {
  CRITERION_MET: 'CRITERION_MET',
  CRITERION_NOT_MET: 'CRITERION_NOT_MET',
  INSUFFICIENT_DATA: 'INSUFFICIENT_DATA',
}

// Guards against floating-point rounding exactly on the band edge.
const EPSILON = 1e-9

// observations: [{ elapsedHours, oilRate }] in chronological order, oil
// rates already validated as finite and non-negative.
export function assessProductionStability(observations, { tolerancePercent, consecutiveObservations }) {
  const n = consecutiveObservations
  const base = { observationsAvailable: observations.length, observationsRequired: n }

  if (observations.length < n) {
    return { result: STABILITY_RESULT.INSUFFICIENT_DATA, ...base, window: null, allWindowsZeroRate: false }
  }

  let allWindowsZeroRate = true
  for (let start = 0; start + n <= observations.length; start++) {
    const window = observations.slice(start, start + n)
    const meanOilRate = mean(window.map((o) => o.oilRate))
    if (meanOilRate === 0) continue
    allWindowsZeroRate = false

    if (isWithinBand(window, meanOilRate, tolerancePercent)) {
      const first = window[0]
      const last = window.at(-1)
      return {
        result: STABILITY_RESULT.CRITERION_MET,
        ...base,
        window: {
          startIndex: start,
          timeToStabilityHours: first.elapsedHours,
          confirmedAtHours: last.elapsedHours,
          windowSpanHours: last.elapsedHours - first.elapsedHours,
          meanOilRate,
          minOilRate: Math.min(...window.map((o) => o.oilRate)),
          maxOilRate: Math.max(...window.map((o) => o.oilRate)),
        },
        allWindowsZeroRate: false,
      }
    }
  }

  return { result: STABILITY_RESULT.CRITERION_NOT_MET, ...base, window: null, allWindowsZeroRate }
}

// True when every rate in the window is within ±tolerancePercent of the mean.
// Requires meanOilRate > 0 (a zero mean never qualifies).
export function isWithinBand(window, meanOilRate, tolerancePercent) {
  const allowedDeviation = (tolerancePercent / 100) * meanOilRate
  return window.every((o) => Math.abs(o.oilRate - meanOilRate) <= allowedDeviation + EPSILON * meanOilRate)
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
