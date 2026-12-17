import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNumber, isBlank } from '../src/validation/numbers.js'

test('parses decimals, signs and scientific notation', () => {
  assert.equal(parseNumber('850'), 850)
  assert.equal(parseNumber('850.25'), 850.25)
  assert.equal(parseNumber('.5'), 0.5)
  assert.equal(parseNumber('-12'), -12)
  assert.equal(parseNumber('1.85e6'), 1_850_000)
  assert.equal(parseNumber(' 0 '), 0)
  assert.equal(parseNumber(42), 42)
})

test('zero is a valid number, not a blank', () => {
  assert.equal(parseNumber('0'), 0)
  assert.equal(isBlank('0'), false)
  assert.equal(isBlank(0), false)
})

test('rejects text, units, separators and blanks', () => {
  for (const value of ['', '  ', 'abc', '850 bbl', '1,850', '12..5', '0x10', '--1', null, undefined]) {
    assert.equal(parseNumber(value), null, String(value))
  }
})

test('rejects non-finite numbers', () => {
  for (const value of ['NaN', 'Infinity', '-Infinity', '1e400', '9'.repeat(400), NaN, Infinity]) {
    assert.equal(parseNumber(value), null, String(value).slice(0, 20))
  }
})
