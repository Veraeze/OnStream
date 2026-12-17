import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createApp } from '../src/app.js'

let server
let baseUrl

before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://localhost:${server.address().port}`
})

after(() => server.close())

const EVENT = {
  well_id: 'OKN-07',
  shut_in_at: '2026-03-12T18:00:00+01:00',
  restart_at: '2026-03-14T06:00:00+01:00',
  baseline_oil_rate: '1240',
  baseline_water_rate: '310',
  baseline_gas_rate: '1850000',
  baseline_flowing_pressure: '420',
}

function form(fields, csvText, filename = 'measurements.csv') {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  if (csvText !== undefined) body.append('file', new Blob([csvText], { type: 'text/csv' }), filename)
  return body
}

async function post(body) {
  const response = await fetch(`${baseUrl}/api/analyses`, { method: 'POST', body })
  return { status: response.status, body: await response.json() }
}

test('analyses the field demo file end to end', async () => {
  const csvText = await readFile(new URL('../../sample-data/restart_field_demo.csv', import.meta.url), 'utf-8')
  const { status, body } = await post(form(EVENT, csvText))
  assert.equal(status, 200)
  assert.equal(body.success, true)
  assert.equal(body.event.wellId, 'OKN-07')
  assert.equal(body.summary.usableCount, 29)
  assert.equal(body.summary.latest.elapsedHours, 72)
  assert.equal(body.summary.latest.oil.rate, 1170)
  assert.equal(body.summary.latest.oil.shortfall, 70)
  assert.deepEqual(body.settings, { tolerancePercent: 5, consecutiveObservations: 4 })
})

test('returns field-level errors for an invalid restart event', async () => {
  const { status, body } = await post(
    form({ ...EVENT, restart_at: '2026-03-12T17:00:00+01:00', consecutive_observations: '1' }, 'x'),
  )
  assert.equal(status, 422)
  assert.equal(body.error.code, 'INVALID_RESTART_EVENT')
  assert.match(body.error.fields.restart_at, /later than the shut-in/)
  assert.match(body.error.fields.consecutive_observations, /between 3 and 50/)
})

test('rejects a request without a file', async () => {
  const { status, body } = await post(form(EVENT))
  assert.equal(status, 400)
  assert.equal(body.error.code, 'NO_FILE')
})

test('rejects a CSV with missing columns', async () => {
  const { status, body } = await post(form(EVENT, 'timestamp,oil_rate\n2026-03-14T08:00Z,500\n'))
  assert.equal(status, 422)
  assert.equal(body.error.code, 'MISSING_COLUMNS')
})

test('missing columns response includes a suggested mapping', async () => {
  const csvText = await readFile(new URL('../../sample-data/restart_field_demo_renamed.csv', import.meta.url), 'utf-8')
  const { status, body } = await post(form(EVENT, csvText))
  assert.equal(status, 422)
  assert.equal(body.error.code, 'MISSING_COLUMNS')
  assert.equal(body.error.details.suggestedMapping.timestamp, 'Date/Time')
  assert.equal(body.error.details.sampleValues['Oil (STB/d)'], '176')
})

test('analyses a renamed file with a confirmed column mapping', async () => {
  const csvText = await readFile(new URL('../../sample-data/restart_field_demo_renamed.csv', import.meta.url), 'utf-8')
  const mapping = {
    timestamp: 'Date/Time',
    oil_rate: 'Oil (STB/d)',
    water_rate: 'Water (STB/d)',
    gas_rate: 'Gas (scf/d)',
    flowing_pressure: 'FTHP (psig)',
  }
  const { status, body } = await post(form({ ...EVENT, column_mapping: JSON.stringify(mapping) }, csvText))
  assert.equal(status, 200)
  assert.deepEqual(body.columnMapping, mapping)
  assert.equal(body.summary.latest.oil.rate, 1170)
  assert.equal(body.stability.window.timeToStabilityHours, 8)
})
