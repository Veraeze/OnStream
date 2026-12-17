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
}

function form(fields, csvText) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  body.append('file', new Blob([csvText], { type: 'text/csv' }), 'measurements.csv')
  return body
}

test('POST /api/reports returns a CSV attachment', async () => {
  const csvText = await readFile(new URL('../../sample-data/restart_field_demo.csv', import.meta.url), 'utf-8')
  const response = await fetch(`${baseUrl}/api/reports`, { method: 'POST', body: form(EVENT, csvText) })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/csv/)
  assert.match(response.headers.get('content-disposition'), /attachment; filename="?onstream_OKN-07_restart_2026-03-14\.csv"?/)
  const text = await response.text()
  assert.ok(text.startsWith('# report,OnStream production recovery report'))
  assert.match(text, /# well_id,OKN-07/)
})

test('report endpoint validates input like the analysis endpoint', async () => {
  const response = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    body: form({ ...EVENT, baseline_oil_rate: '-1' }, 'timestamp\n'),
  })
  assert.equal(response.status, 422)
  const body = await response.json()
  assert.equal(body.error.code, 'INVALID_RESTART_EVENT')
})
