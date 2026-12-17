import { COLUMN_ALIASES, REQUIRED_COLUMNS } from '../config/analysisConfig.js'
import { HttpError } from '../utils/httpError.js'

// A column mapping says which header in the user's file holds each required
// field, e.g. { timestamp: 'Date/Time', oil_rate: 'Oil (STB/d)', ... }.
// It only changes WHERE values are read from. Values are never converted:
// a mapped column must already be in the units OnStream expects.

export function identityMapping() {
  return Object.fromEntries(REQUIRED_COLUMNS.map((field) => [field, field]))
}

// "Oil Rate (STB/d)" -> "oil_rate_stb_d"
export function normaliseHeader(header) {
  return header
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

// Suggests a column for each required field from common alternative names.
// Exact alias matches win over prefix matches ("oil_stb_d" starts with
// "oil_"). Each column is suggested at most once; unmatched fields are null.
export function suggestColumnMapping(columns) {
  const normalised = columns.map((column) => ({ column, key: normaliseHeader(column) }))
  const used = new Set()
  const suggestion = {}

  for (const field of REQUIRED_COLUMNS) {
    const aliases = COLUMN_ALIASES[field]
    const available = normalised.filter(({ column }) => !used.has(column))
    const match =
      available.find(({ key }) => aliases.includes(key)) ??
      available.find(({ key }) => aliases.some((alias) => key.startsWith(`${alias}_`)))
    suggestion[field] = match ? match.column : null
    if (match) used.add(match.column)
  }
  return suggestion
}

// Works out which column to read for each required field.
// - requested: the mapping the user confirmed, or undefined.
// - A field not in requested falls back to a column with its exact name.
// Throws MISSING_COLUMNS (with suggestions) when a field has no column, and
// INVALID_COLUMN_MAPPING when the requested mapping is inconsistent.
export function resolveColumnMapping(columns, requested = {}) {
  const mapping = {}
  const missing = []

  for (const field of REQUIRED_COLUMNS) {
    const chosen = requested[field] ?? (columns.includes(field) ? field : null)
    if (chosen === null || chosen === '') {
      missing.push(field)
    } else if (!columns.includes(chosen)) {
      throw new HttpError(422, 'INVALID_COLUMN_MAPPING', `Column "${chosen}" (chosen for ${field}) is not in the file.`)
    } else {
      mapping[field] = chosen
    }
  }

  if (missing.length > 0) {
    throw new HttpError(
      422,
      'MISSING_COLUMNS',
      `The CSV is missing required columns: ${missing.join(', ')}. ` +
        `Columns found in the file: ${columns.filter(Boolean).join(', ') || 'none'}.`,
      undefined,
      { columns, requiredColumns: REQUIRED_COLUMNS, suggestedMapping: suggestColumnMapping(columns) },
    )
  }

  const chosenColumns = Object.values(mapping)
  const reused = chosenColumns.filter((column, i) => chosenColumns.indexOf(column) !== i)
  if (reused.length > 0) {
    throw new HttpError(
      422,
      'INVALID_COLUMN_MAPPING',
      `Each column can be used for only one field; "${reused[0]}" was chosen more than once.`,
    )
  }
  return mapping
}

// The mapping arrives as a JSON text field in the multipart request.
export function parseColumnMappingField(value) {
  if (value === undefined || value === '') return undefined
  let parsed
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new HttpError(422, 'INVALID_COLUMN_MAPPING', 'The column mapping is not valid JSON.')
  }
  const valid =
    parsed !== null &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    Object.entries(parsed).every(([field, column]) => REQUIRED_COLUMNS.includes(field) && typeof column === 'string')
  if (!valid) {
    throw new HttpError(
      422,
      'INVALID_COLUMN_MAPPING',
      `The column mapping must map ${REQUIRED_COLUMNS.join(', ')} to column names.`,
    )
  }
  return parsed
}
