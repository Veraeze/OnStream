import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseTimestamp } from '../src/validation/timestamps.js'

test('accepts UTC (Z) and explicit offsets, with or without seconds', () => {
  assert.equal(parseTimestamp('2026-03-14T06:00Z').instantMs, Date.UTC(2026, 2, 14, 6, 0))
  assert.equal(parseTimestamp('2026-03-14T06:00:30Z').instantMs, Date.UTC(2026, 2, 14, 6, 0, 30))
  assert.equal(parseTimestamp('2026-03-14T06:00:00.5Z').instantMs, Date.UTC(2026, 2, 14, 6, 0, 0, 500))
})

test('converts offsets to the same absolute instant', () => {
  const lagos = parseTimestamp('2026-03-14T07:00:00+01:00')
  const utc = parseTimestamp('2026-03-14T06:00:00Z')
  const houston = parseTimestamp('2026-03-14T01:00:00-05:00')
  assert.equal(lagos.instantMs, utc.instantMs)
  assert.equal(houston.instantMs, utc.instantMs)
  assert.equal(lagos.offsetMinutes, 60)
  assert.equal(houston.offsetMinutes, -300)
})

test('rejects timestamps without timezone information', () => {
  assert.equal(parseTimestamp('2026-03-14T06:00:00'), null)
  assert.equal(parseTimestamp('2026-03-14'), null)
})

test('rejects other formats and malformed values', () => {
  for (const value of [
    '2026-03-14 06:00:00Z', // space instead of T
    '14/03/2026 06:00',
    '2026-03-14T06:00:00z', // lower-case z
    '2026-03-14T6:00:00Z',
    '2026-03-14T06:00:00+0100', // offset without colon
    'yesterday',
    '',
  ]) {
    assert.equal(parseTimestamp(value), null, value)
  }
  assert.equal(parseTimestamp(undefined), null)
  assert.equal(parseTimestamp(1773468000000), null)
})

test('rejects impossible dates and times', () => {
  for (const value of [
    '2026-02-30T06:00:00Z',
    '2026-02-29T06:00:00Z', // 2026 is not a leap year
    '2026-13-01T06:00:00Z',
    '2026-00-10T06:00:00Z',
    '2026-03-00T06:00:00Z',
    '2026-03-14T24:00:00Z',
    '2026-03-14T06:60:00Z',
    '2026-03-14T06:00:60Z',
    '2026-03-14T06:00:00+15:00',
    '0026-03-14T06:00:00Z',
  ]) {
    assert.equal(parseTimestamp(value), null, value)
  }
  assert.ok(parseTimestamp('2028-02-29T06:00:00Z'), 'leap day in a leap year is valid')
})

test('ignores surrounding spaces but keeps the trimmed text', () => {
  assert.equal(parseTimestamp('  2026-03-14T06:00Z ').text, '2026-03-14T06:00Z')
})
