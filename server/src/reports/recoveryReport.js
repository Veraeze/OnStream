// Builds the downloadable CSV report from an analysis result.
//
// Layout:
//   1. Metadata lines starting with "#" (well, restart event, baselines,
//      stability settings and result, column mapping, row counts).
//   2. A blank line.
//   3. One row per row of the uploaded file, in file order: every original
//      column unchanged, then validation and calculated columns.
//
// Unavailable calculations are written as "n/a", never 0 or Infinity.

const NOT_AVAILABLE = 'n/a'

const CALCULATED_COLUMNS = [
  'source_row',
  'validation_status',
  'issues',
  'elapsed_hours',
  'oil_recovery_percent',
  'oil_rate_shortfall_stb_d',
  'water_recovery_percent',
  'water_rate_shortfall_stb_d',
  'gas_recovery_percent',
  'gas_rate_shortfall_scf_d',
]

export function buildRecoveryReport(result, generatedAt = new Date()) {
  const lines = [
    ...metadataLines(result, generatedAt).map(([key, value]) => `# ${toCsvRow([key, value])}`),
    '',
  ]

  // If the user's file already has a column with one of our names, the
  // calculated one is prefixed so neither is lost.
  const calculatedNames = CALCULATED_COLUMNS.map((name) =>
    result.columns.includes(name) ? `onstream_${name}` : name,
  )
  lines.push(toCsvRow([...result.columns, ...calculatedNames]))

  const inFileOrder = result.measurements.toSorted((a, b) => a.rowNumber - b.rowNumber)
  for (const m of inFileOrder) {
    const original = result.columns.map((column) => guardFormula(m.original[column] ?? ''))
    lines.push(toCsvRow([...original, ...calculatedValues(m)]))
  }

  // The byte-order mark makes Excel read the file as UTF-8 (e.g. the ± sign).
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

// Safe file name, e.g. onstream_OKN-07_restart_2026-03-14.csv
export function reportFileName(result) {
  const well = result.event.wellId.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) || 'well'
  const restartDate = result.event.restartAt.slice(0, 10)
  return `onstream_${well}_restart_${restartDate}.csv`
}

function metadataLines(result, generatedAt) {
  const { event, settings, stability, summary, columnMapping } = result
  const window = stability.window
  return [
    ['report', 'OnStream production recovery report'],
    ['well_id', event.wellId],
    ['shut_in_at', event.shutInAt],
    ['restart_at', event.restartAt],
    ['shut_in_duration_hours', round(event.shutInDurationHours, 2)],
    ['baseline_oil_rate_stb_d', event.baseline.oilRate],
    ['baseline_water_rate_stb_d', event.baseline.waterRate],
    ['baseline_gas_rate_scf_d', event.baseline.gasRate],
    ['baseline_flowing_pressure_psig', event.baseline.flowingPressure ?? 'not entered'],
    ['stability_tolerance_percent', settings.tolerancePercent],
    ['stability_consecutive_observations', settings.consecutiveObservations],
    ['stability_result', stability.result],
    ['stability_message', stability.message],
    ['time_to_stability_hours', window ? round(window.timeToStabilityHours, 3) : NOT_AVAILABLE],
    ['stability_confirmed_at_hours', window ? round(window.confirmedAtHours, 3) : NOT_AVAILABLE],
    ['stabilised_mean_oil_rate_stb_d', window ? round(window.meanOilRate, 2) : NOT_AVAILABLE],
    ['stability_note', stability.caveat],
    ['column_mapping', Object.entries(columnMapping).map(([field, column]) => `${field}=${column}`).join('; ')],
    ['rows_total', summary.totalRows],
    ['rows_valid', summary.validCount],
    ['rows_warning', summary.warningCount],
    ['rows_invalid', summary.invalidCount],
    ['calculation_notes', 'Recovery % = measured / baseline x 100 (n/a when baseline is 0). Rate shortfall = baseline - measured, per day; negative means above baseline. INVALID rows are excluded from all calculations.'],
    ['generated_at', generatedAt.toISOString()],
  ]
}

function calculatedValues(m) {
  const issues = m.issues.map((issue) => `${issue.severity.toUpperCase()} ${issue.field}: ${issue.message}`).join(' | ')
  if (m.elapsedHours === null) {
    return [m.rowNumber, m.status, issues, ...Array(7).fill(NOT_AVAILABLE)]
  }
  const phase = (values) => [
    values.recoveryPercent === null ? NOT_AVAILABLE : round(values.recoveryPercent, 2),
    round(values.shortfall, 3),
  ]
  return [
    m.rowNumber,
    m.status,
    issues,
    round(m.elapsedHours, 4),
    ...phase(m.oil),
    ...phase(m.water),
    ...phase(m.gas),
  ]
}

function round(value, decimals) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

// Spreadsheet formula injection guard: text starting with = + - @ (or a
// tab/carriage return) can run as a formula when opened in Excel. Such text
// is prefixed with an apostrophe. Numbers such as -578 are left untouched.
const NUMERIC = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/
function guardFormula(text) {
  if (/^[=+\-@\t\r]/.test(text) && !NUMERIC.test(text)) return `'${text}`
  return text
}

function toCsvRow(values) {
  return values.map(toCsvField).join(',')
}

function toCsvField(value) {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
