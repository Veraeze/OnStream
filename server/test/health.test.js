import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

let server
let baseUrl

before(async () => {
  // Port 0 asks the operating system for any free port.
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://localhost:${server.address().port}`
})

after(() => {
  server.close()
})

test('GET /api/health returns 200 with status ok', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)

  const body = await response.json()
  assert.equal(body.status, 'ok')
  assert.equal(body.service, 'onstream-api')
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)))
})

test('unknown /api route returns a JSON 404', async () => {
  const response = await fetch(`${baseUrl}/api/does-not-exist`)
  assert.equal(response.status, 404)

  const body = await response.json()
  assert.equal(body.success, false)
  assert.equal(body.error.code, 'NOT_FOUND')
})
