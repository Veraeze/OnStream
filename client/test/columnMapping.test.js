import { expect, test } from 'vitest'
import { checkColumnMapping, initialMapping, isIdentityMapping } from '../src/columnMapping.js'

const complete = {
  timestamp: 'Date/Time',
  oil_rate: 'Oil (STB/d)',
  water_rate: 'Water (STB/d)',
  gas_rate: 'Gas (scf/d)',
  flowing_pressure: 'FTHP (psig)',
}

test('starts from the suggestion and leaves unmatched fields empty', () => {
  expect(initialMapping({ ...complete, oil_rate: null })).toEqual({ ...complete, oil_rate: '' })
})

test('a complete mapping has no errors', () => {
  expect(checkColumnMapping(complete)).toEqual({})
})

test('every field must be chosen', () => {
  expect(checkColumnMapping({ ...complete, gas_rate: '' }).gas_rate).toMatch(/Choose/)
})

test('a column cannot be used for two fields', () => {
  const errors = checkColumnMapping({ ...complete, water_rate: 'Oil (STB/d)' })
  expect(errors.water_rate).toMatch(/already used for oil_rate/)
})

test('detects when the file already used the required names', () => {
  const identity = Object.fromEntries(Object.keys(complete).map((field) => [field, field]))
  expect(isIdentityMapping(identity)).toBe(true)
  expect(isIdentityMapping(complete)).toBe(false)
})
