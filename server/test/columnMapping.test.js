import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  normaliseHeader,
  parseColumnMappingField,
  resolveColumnMapping,
  suggestColumnMapping,
} from '../src/ingestion/columnMapping.js'
import { parseProductionCsv } from '../src/ingestion/productionCsv.js'
import { validateMeasurements } from '../src/validation/measurements.js'
import { validateRestartEvent } from '../src/validation/restartEvent.js'
import { HttpError } from '../src/utils/httpError.js'

const RENAMED = ['Date/Time', 'Oil (STB/d)', 'Water (STB/d)', 'Gas (scf/d)', 'FTHP (psig)', 'Choke (1/64 in)']
const CONFIRMED = {
  timestamp: 'Date/Time',
  oil_rate: 'Oil (STB/d)',
  water_rate: 'Water (STB/d)',
  gas_rate: 'Gas (scf/d)',
  flowing_pressure: 'FTHP (psig)',
}

const isHttpError = (code) => (err) => err instanceof HttpError && err.code === code

test('normalises headers for comparison', () => {
  assert.equal(normaliseHeader('Oil Rate (STB/d)'), 'oil_rate_stb_d')
  assert.equal(normaliseHeader(' Date/Time '), 'date_time')
})

test('suggests a mapping from common alternative names', () => {
  assert.deepEqual(suggestColumnMapping(RENAMED), CONFIRMED)
  assert.deepEqual(suggestColumnMapping(['time', 'qo', 'qw', 'qg', 'whp']), {
    timestamp: 'time',
    oil_rate: 'qo',
    water_rate: 'qw',
    gas_rate: 'qg',
    flowing_pressure: 'whp',
  })
})

test('never suggests liquid rate as oil rate', () => {
  const suggestion = suggestColumnMapping(['time', 'liquid_rate', 'water', 'gas', 'fthp'])
  assert.equal(suggestion.oil_rate, null)
})

test('missing columns error carries the columns found and a suggestion', () => {
  assert.throws(
    () => resolveColumnMapping(RENAMED),
    (err) =>
      isHttpError('MISSING_COLUMNS')(err) &&
      err.details.columns.length === 6 &&
      err.details.suggestedMapping.oil_rate === 'Oil (STB/d)',
  )
})

test('a confirmed mapping resolves; exact names need no mapping', () => {
  assert.deepEqual(resolveColumnMapping(RENAMED, CONFIRMED), CONFIRMED)
  assert.deepEqual(
    resolveColumnMapping(['timestamp', 'oil_rate', 'water_rate', 'gas_rate', 'pressure'], { flowing_pressure: 'pressure' }),
    { timestamp: 'timestamp', oil_rate: 'oil_rate', water_rate: 'water_rate', gas_rate: 'gas_rate', flowing_pressure: 'pressure' },
  )
})

test('rejects a mapping to a column that is not in the file', () => {
  assert.throws(() => resolveColumnMapping(RENAMED, { ...CONFIRMED, oil_rate: 'Oil' }), isHttpError('INVALID_COLUMN_MAPPING'))
})

test('rejects using one column for two fields', () => {
  assert.throws(
    () => resolveColumnMapping(RENAMED, { ...CONFIRMED, water_rate: 'Oil (STB/d)' }),
    isHttpError('INVALID_COLUMN_MAPPING'),
  )
})

test('parses the mapping JSON field strictly', () => {
  assert.equal(parseColumnMappingField(undefined), undefined)
  assert.deepEqual(parseColumnMappingField(JSON.stringify(CONFIRMED)), CONFIRMED)
  for (const bad of ['{not json', '[]', '"x"', '{"oil":"Oil"}', '{"oil_rate":5}']) {
    assert.throws(() => parseColumnMappingField(bad), isHttpError('INVALID_COLUMN_MAPPING'), bad)
  }
})

test('renamed demo file gives identical values and keeps original headers', async () => {
  const { event } = validateRestartEvent({
    well_id: 'OKN-07',
    shut_in_at: '2026-03-12T18:00:00+01:00',
    restart_at: '2026-03-14T06:00:00+01:00',
    baseline_oil_rate: '1240',
    baseline_water_rate: '310',
    baseline_gas_rate: '1850000',
  })
  const load = (name) => readFile(new URL(`../../sample-data/${name}`, import.meta.url))
  const standard = parseProductionCsv(await load('restart_field_demo.csv'))
  const renamed = parseProductionCsv(await load('restart_field_demo_renamed.csv'), CONFIRMED)

  const a = validateMeasurements(standard.records, event, standard.columnMapping)
  const b = validateMeasurements(renamed.records, event, renamed.columnMapping)
  const pick = (m) => [m.timestamp.instantMs, m.oilRate, m.waterRate, m.gasRate, m.flowingPressure, m.status]
  assert.deepEqual(b.map(pick), a.map(pick))
  assert.equal(b[0].original['Oil (STB/d)'], '176')
  assert.equal(b[0].original['Choke (1/64 in)'], '16')
})
