import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseProductionCsv } from '../src/ingestion/productionCsv.js'
import { validateMeasurements, sortChronologically } from '../src/validation/measurements.js'
import { validateRestartEvent } from '../src/validation/restartEvent.js'

// The restart event both sample files belong to (also documented in the README).
const { event } = validateRestartEvent({
  well_id: 'OKN-07',
  shut_in_at: '2026-03-12T18:00:00+01:00',
  restart_at: '2026-03-14T06:00:00+01:00',
  baseline_oil_rate: '1240',
  baseline_water_rate: '310',
  baseline_gas_rate: '1850000',
  baseline_flowing_pressure: '420',
})

async function loadSample(name) {
  const buffer = await readFile(new URL(`../../sample-data/${name}`, import.meta.url))
  return validateMeasurements(parseProductionCsv(buffer).records, event)
}

const countBy = (measurements) =>
  Object.groupBy(measurements, (m) => m.status)

test('field demo file: 29 measurements, all valid, already in time order', async () => {
  const measurements = await loadSample('restart_field_demo.csv')
  assert.equal(measurements.length, 29)
  assert.ok(measurements.every((m) => m.status === 'VALID'))
  assert.deepEqual(sortChronologically(measurements), measurements)
})

test('issues file: 5 valid, 1 warning, 9 invalid', async () => {
  const groups = countBy(await loadSample('restart_with_issues.csv'))
  assert.equal(groups.VALID.length, 5)
  assert.equal(groups.WARNING.length, 1)
  assert.equal(groups.INVALID.length, 9)
})
