import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertCsvFile, parseProductionCsv } from '../src/ingestion/productionCsv.js'
import { HttpError } from '../src/utils/httpError.js'

const HEADER = 'timestamp,oil_rate,water_rate,gas_rate,flowing_pressure'
const csv = (text) => Buffer.from(text, 'utf-8')

function assertHttpError(fn, code) {
  assert.throws(fn, (err) => err instanceof HttpError && err.code === code)
}

test('parses rows and keeps the original text of every field', () => {
  const { columns, records } = parseProductionCsv(
    csv(`${HEADER}\n2026-03-14T07:00+01:00, 332 ,340,755000,\n`),
  )
  assert.deepEqual(columns, ['timestamp', 'oil_rate', 'water_rate', 'gas_rate', 'flowing_pressure'])
  assert.equal(records.length, 1)
  assert.equal(records[0].rowNumber, 2)
  assert.equal(records[0].values.oil_rate, ' 332 ', 'values are not trimmed')
  assert.equal(records[0].values.flowing_pressure, '')
})

test('rejects missing required columns and names them', () => {
  assertHttpError(
    () => parseProductionCsv(csv('timestamp,oil_rate,gas_rate\n2026-03-14T07:00Z,1,2\n')),
    'MISSING_COLUMNS',
  )
  try {
    parseProductionCsv(csv('timestamp,oil_rate,gas_rate\n2026-03-14T07:00Z,1,2\n'))
  } catch (err) {
    assert.match(err.message, /missing required columns: water_rate, flowing_pressure\./)
    assert.match(err.message, /Columns found in the file: timestamp, oil_rate, gas_rate\./)
  }
})

test('column names must match exactly (case matters, spaces are trimmed)', () => {
  assertHttpError(
    () => parseProductionCsv(csv('Timestamp,oil_rate,water_rate,gas_rate,flowing_pressure\nx,1,1,1,1\n')),
    'MISSING_COLUMNS',
  )
  const { columns } = parseProductionCsv(csv(' timestamp , oil_rate,water_rate,gas_rate,flowing_pressure\nx,1,1,1,1\n'))
  assert.equal(columns[0], 'timestamp')
})

test('keeps extra columns without requiring them', () => {
  const { columns, records } = parseProductionCsv(csv(`${HEADER},remarks\nx,1,1,1,1,"choke opened, no flow"\n`))
  assert.ok(columns.includes('remarks'))
  assert.equal(records[0].values.remarks, 'choke opened, no flow')
})

test('handles the byte-order mark Excel adds', () => {
  const { columns } = parseProductionCsv(csv(`\uFEFF${HEADER}\nx,1,1,1,1\n`))
  assert.equal(columns[0], 'timestamp')
})

test('rejects empty files, header-only files and repeated columns', () => {
  assertHttpError(() => parseProductionCsv(csv('  \n')), 'EMPTY_FILE')
  assertHttpError(() => parseProductionCsv(csv(`${HEADER}\n`)), 'NO_DATA_ROWS')
  assertHttpError(() => parseProductionCsv(csv(`${HEADER},oil_rate\nx,1,1,1,1,2\n`)), 'DUPLICATE_COLUMNS')
})

test('rejects rows with the wrong number of fields', () => {
  assertHttpError(() => parseProductionCsv(csv(`${HEADER}\nx,1,1\n`)), 'INVALID_CSV_STRUCTURE')
})

test('assertCsvFile rejects missing, non-.csv and binary files', () => {
  assertHttpError(() => assertCsvFile(undefined), 'NO_FILE')
  assertHttpError(() => assertCsvFile({ originalname: 'data.xlsx', buffer: csv(HEADER) }), 'UNSUPPORTED_FILE_TYPE')
  assertHttpError(
    () => assertCsvFile({ originalname: 'data.csv', buffer: Buffer.from([0x50, 0x4b, 0x00, 0x03]) }),
    'UNSUPPORTED_FILE_TYPE',
  )
  assert.doesNotThrow(() => assertCsvFile({ originalname: 'DATA.CSV', buffer: csv(HEADER) }))
})
