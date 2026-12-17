import { expect, test } from 'vitest'
import { buildEventFields, checkEventForm, EMPTY_EVENT_FORM, toIsoTimestamp } from '../src/eventForm.js'

const file = { name: 'restart_field_demo.csv' }

const validForm = {
  ...EMPTY_EVENT_FORM,
  wellId: ' OKN-07 ',
  shutInLocal: '2026-03-12T18:00',
  restartLocal: '2026-03-14T06:00',
  utcOffset: '+01:00',
  baselineOilRate: '1240',
  baselineWaterRate: '0',
  baselineGasRate: '1850000',
}

test('a complete form has no errors; zero baseline is allowed', () => {
  expect(checkEventForm(validForm, file)).toEqual({})
})

test('the UTC offset is required, not guessed', () => {
  expect(checkEventForm({ ...validForm, utcOffset: '' }, file).utc_offset).toMatch(/UTC offset/)
})

test('restart must be later than shut-in', () => {
  const errors = checkEventForm({ ...validForm, restartLocal: '2026-03-12T18:00' }, file)
  expect(errors.restart_at).toMatch(/later than the shut-in/)
})

test('baseline rates are required and cannot be negative; pressure is optional', () => {
  const errors = checkEventForm({ ...validForm, baselineOilRate: '', baselineGasRate: '-1' }, file)
  expect(errors.baseline_oil_rate).toMatch(/required/)
  expect(errors.baseline_gas_rate).toMatch(/cannot be negative/)
  expect(errors.baseline_flowing_pressure).toBeUndefined()
})

test('a measurements file is required', () => {
  expect(checkEventForm(validForm, null).file).toMatch(/CSV/)
})

test('local date-times get the chosen offset and seconds', () => {
  expect(toIsoTimestamp('2026-03-14T06:00', '+01:00')).toBe('2026-03-14T06:00:00+01:00')
  expect(toIsoTimestamp('2026-03-14T06:00', '')).toBe('')
})

test('form values map to the API field names', () => {
  expect(buildEventFields(validForm)).toEqual({
    well_id: 'OKN-07',
    shut_in_at: '2026-03-12T18:00:00+01:00',
    restart_at: '2026-03-14T06:00:00+01:00',
    baseline_oil_rate: '1240',
    baseline_water_rate: '0',
    baseline_gas_rate: '1850000',
    baseline_flowing_pressure: '',
    tolerance_percent: '5',
    consecutive_observations: '4',
  })
})
