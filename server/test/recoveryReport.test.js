import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse } from 'csv-parse/sync'
import { parseProductionCsv } from '../src/ingestion/productionCsv.js'
import { analyseRestart } from '../src/services/restartAnalysis.js'
import { validateRestartEvent } from '../src/validation/restartEvent.js'
import { buildRecoveryReport, reportFileName } from '../src/reports/recoveryReport.js'

const settings = { tolerancePercent: 5, consecutiveObservations: 4 }
const GENERATED_AT = new Date('2026-12-17T12:00:00Z')

function eventWith(overrides = {}) {
  return validateRestartEvent({
    well_id: 'OKN-07',
    shut_in_at: '2026-03-12T18:00:00+01:00',
    restart_at: '2026-03-14T06:00:00+01:00',
    baseline_oil_rate: '1240',
    baseline_water_rate: '310',
    baseline_gas_rate: '1850000',
    baseline_flowing_pressure: '420',
    ...overrides,
  }).event
}

function analyse(csvText, event = eventWith(), mapping) {
  return analyseRestart({ event, settings, ...parseProductionCsv(Buffer.from(csvText), mapping) })
}

// Splits a report into its metadata (key -> value) and data rows.
function readReport(text) {
  assert.ok(text.startsWith('\uFEFF# report,'), 'starts with a UTF-8 byte-order mark and the metadata')
  const [metaText, dataText] = text.slice(1).split('\r\n\r\n')
  const metadata = Object.fromEntries(
    parse(metaText.split('\r\n').map((line) => line.replace(/^# /, '')).join('\n'), { relax_column_count: true }),
  )
  return { metadata, rows: parse(dataText, { columns: true }) }
}

const sample = (name) => readFile(new URL(`../../sample-data/${name}`, import.meta.url), 'utf-8')

test('metadata identifies the well, restart event, baselines and stability', async () => {
  const { metadata } = readReport(buildRecoveryReport(analyse(await sample('restart_field_demo.csv')), GENERATED_AT))
  assert.equal(metadata.well_id, 'OKN-07')
  assert.equal(metadata.shut_in_at, '2026-03-12T18:00:00+01:00')
  assert.equal(metadata.restart_at, '2026-03-14T06:00:00+01:00')
  assert.equal(metadata.shut_in_duration_hours, '36')
  assert.equal(metadata.baseline_oil_rate_stb_d, '1240')
  assert.equal(metadata.baseline_flowing_pressure_psig, '420')
  assert.equal(metadata.stability_result, 'CRITERION_MET')
  assert.equal(metadata.time_to_stability_hours, '8')
  assert.equal(metadata.stability_confirmed_at_hours, '12')
  assert.match(metadata.stability_note, /not an operational judgement/)
  assert.equal(metadata.rows_total, '29')
  assert.equal(metadata.generated_at, '2026-12-17T12:00:00.000Z')
})

test('data rows keep original values and add calculations', async () => {
  const { rows } = readReport(buildRecoveryReport(analyse(await sample('restart_field_demo.csv'))))
  assert.equal(rows.length, 29)
  const last = rows.at(-1)
  assert.equal(last.timestamp, '2026-03-17T06:00+01:00')
  assert.equal(last.oil_rate, '1170')
  assert.equal(last.source_row, '30')
  assert.equal(last.validation_status, 'VALID')
  assert.equal(last.elapsed_hours, '72')
  assert.equal(last.oil_recovery_percent, '94.35')
  assert.equal(last.oil_rate_shortfall_stb_d, '70')
  assert.equal(last.water_rate_shortfall_stb_d, '-19')
  assert.equal(last.gas_rate_shortfall_scf_d, '103000')
})

test('rows are in file order with every status and issue listed', async () => {
  const { rows, metadata } = readReport(buildRecoveryReport(analyse(await sample('restart_with_issues.csv'))))
  assert.equal(rows.length, 15)
  assert.deepEqual(rows.map((r) => Number(r.source_row)), [...Array(15).keys()].map((i) => i + 2))
  assert.deepEqual([metadata.rows_valid, metadata.rows_warning, metadata.rows_invalid], ['5', '1', '9'])

  const negative = rows.find((r) => r.remarks === 'Sign error in oil rate')
  assert.equal(negative.oil_rate, '-578', 'negative numbers are not altered by the formula guard')
  assert.equal(negative.validation_status, 'INVALID')
  assert.match(negative.issues, /ERROR oil_rate: Oil rate is negative/)
  assert.equal(negative.elapsed_hours, 'n/a')
  assert.equal(negative.oil_recovery_percent, 'n/a')

  const warning = rows.find((r) => r.validation_status === 'WARNING')
  assert.match(warning.issues, /WARNING flowing_pressure/)
  assert.equal(warning.oil_recovery_percent, '72.98')
})

test('zero baseline gives n/a recovery and a real shortfall', async () => {
  const result = analyse(await sample('restart_field_demo.csv'), eventWith({ baseline_water_rate: '0' }))
  const { rows } = readReport(buildRecoveryReport(result))
  assert.equal(rows[0].water_recovery_percent, 'n/a')
  assert.equal(rows[0].water_rate_shortfall_stb_d, '-305')
})

test('renamed files keep their own headers and record the mapping', async () => {
  const mapping = {
    timestamp: 'Date/Time',
    oil_rate: 'Oil (STB/d)',
    water_rate: 'Water (STB/d)',
    gas_rate: 'Gas (scf/d)',
    flowing_pressure: 'FTHP (psig)',
  }
  const result = analyse(await sample('restart_field_demo_renamed.csv'), eventWith(), mapping)
  const { rows, metadata } = readReport(buildRecoveryReport(result))
  assert.match(metadata.column_mapping, /oil_rate=Oil \(STB\/d\)/)
  assert.equal(rows[0]['Oil (STB/d)'], '176')
  assert.equal(rows[0]['Choke (1/64 in)'], '16')
  assert.equal(rows.at(-1).oil_rate_shortfall_stb_d, '70')
})

test('guards against spreadsheet formulas and escapes CSV special characters', () => {
  const csv =
    'timestamp,oil_rate,water_rate,gas_rate,flowing_pressure,remarks\n' +
    '2026-03-14T08:00+01:00,578,355,1123000,631,"=HYPERLINK(""x"")"\n' +
    '2026-03-14T09:00+01:00,755,346,1311000,546,"choke 32, ""bean"" changed"\n'
  const { rows } = readReport(buildRecoveryReport(analyse(csv)))
  assert.equal(rows[0].remarks, `'=HYPERLINK("x")`)
  assert.equal(rows[1].remarks, 'choke 32, "bean" changed')
})

test('a user column with a reserved name is kept; ours is prefixed', () => {
  const csv = 'timestamp,oil_rate,water_rate,gas_rate,flowing_pressure,issues\n2026-03-14T08:00+01:00,578,355,1123000,631,none\n'
  const { rows } = readReport(buildRecoveryReport(analyse(csv)))
  assert.equal(rows[0].issues, 'none')
  assert.equal(rows[0].onstream_issues, '')
})

test('report file name is safe and identifies well and restart date', async () => {
  const result = analyse(await sample('restart_field_demo.csv'), eventWith({ well_id: 'OKN 07/ST1' }))
  assert.equal(reportFileName(result), 'onstream_OKN_07_ST1_restart_2026-03-14.csv')
})
