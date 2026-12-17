import { parse } from 'csv-parse/sync'
import { HttpError } from '../utils/httpError.js'
import { resolveColumnMapping } from './columnMapping.js'

// Checks that an uploaded file really is a CSV text file. The browser's MIME
// type is not trusted, so this checks the extension AND the content.
export function assertCsvFile(file) {
  if (!file) {
    throw new HttpError(400, 'NO_FILE', 'Upload a CSV file of post-restart measurements.')
  }
  if (!file.originalname.toLowerCase().endsWith('.csv')) {
    throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'Only .csv files are supported.')
  }
  // NUL bytes never appear in text; they indicate a binary file such as an
  // Excel workbook renamed to .csv.
  if (file.buffer.includes(0)) {
    throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'The file does not look like a CSV text file.')
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(file.buffer)
  } catch {
    throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'The file must be a UTF-8 encoded CSV text file.')
  }
}

// Parses the measurement CSV and checks its structure (file-level checks).
// requestedMapping is the user's confirmed column mapping, if any.
// Returns { columns, records, columnMapping }; each record is { rowNumber, values } where
// values holds the ORIGINAL text of every field, untrimmed and unconverted.
// rowNumber is the line in the file (the header is line 1).
export function parseProductionCsv(buffer, requestedMapping) {
  const text = buffer.toString('utf-8')
  if (text.replace(/^\uFEFF/, '').trim() === '') {
    throw new HttpError(400, 'EMPTY_FILE', 'The CSV file is empty.')
  }

  let columns = []
  let rows
  try {
    rows = parse(text, {
      bom: true,
      skip_empty_lines: true,
      info: true,
      // Header names must match exactly; only surrounding spaces are ignored.
      columns: (header) => {
        columns = header.map((name) => name.trim())
        return columns
      },
    })
  } catch (err) {
    throw toStructureError(err)
  }

  const duplicated = columns.filter((name, i) => name !== '' && columns.indexOf(name) !== i)
  if (duplicated.length > 0) {
    throw new HttpError(
      422,
      'DUPLICATE_COLUMNS',
      `The CSV header repeats these columns: ${[...new Set(duplicated)].join(', ')}.`,
    )
  }

  let columnMapping
  try {
    columnMapping = resolveColumnMapping(columns, requestedMapping)
  } catch (err) {
    // Give the mapping screen an example value from each column.
    if (err.code === 'MISSING_COLUMNS' && rows.length > 0) err.details.sampleValues = rows[0].record
    throw err
  }

  if (rows.length === 0) {
    throw new HttpError(400, 'NO_DATA_ROWS', 'The CSV has a header row but no measurements.')
  }

  const records = rows.map(({ record, info }) => ({ rowNumber: info.lines, values: record }))
  return { columns, records, columnMapping }
}

function toStructureError(err) {
  if (
    err.code === 'CSV_RECORD_INCONSISTENT_COLUMNS' ||
    err.code === 'CSV_RECORD_INCONSISTENT_FIELDS_LENGTH'
  ) {
    return new HttpError(
      422,
      'INVALID_CSV_STRUCTURE',
      `Line ${err.lines} has a different number of fields than the header row.`,
    )
  }
  if (err.code === 'CSV_QUOTE_NOT_CLOSED') {
    return new HttpError(422, 'INVALID_CSV_STRUCTURE', 'The CSV has a quoted value that is never closed.')
  }
  return new HttpError(422, 'INVALID_CSV_STRUCTURE', 'The CSV structure could not be read.')
}
