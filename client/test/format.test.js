import { describe, expect, test } from 'vitest'
import {
  formatHours,
  formatOffset,
  formatPercent,
  formatRate,
  formatShortfall,
  formatTimestamp,
  NOT_AVAILABLE,
} from '../src/format.js'

describe('unavailable values are explicit', () => {
  test('null, undefined, NaN and Infinity show n/a, never 0 or blank', () => {
    for (const value of [null, undefined, NaN, Infinity]) {
      expect(formatPercent(value)).toBe(NOT_AVAILABLE)
      expect(formatRate(value)).toBe(NOT_AVAILABLE)
      expect(formatHours(value)).toBe(NOT_AVAILABLE)
      expect(formatShortfall(value)).toBe(NOT_AVAILABLE)
    }
  })

  test('zero is shown as a real value', () => {
    expect(formatRate(0)).toBe('0')
    expect(formatPercent(0)).toBe('0.0%')
    expect(formatShortfall(0)).toBe('0')
  })
})

test('rates use thousands separators', () => {
  expect(formatRate(1_850_000)).toBe('1,850,000')
  expect(formatRate(1203.5)).toBe('1,204')
})

test('percentages and hours', () => {
  expect(formatPercent(94.35483870967742)).toBe('94.4%')
  expect(formatPercent(106.1)).toBe('106.1%')
  expect(formatHours(0.5)).toBe('0.50')
  expect(formatHours(72)).toBe('72.00')
})

test('shortfall is signed: + below baseline, − above', () => {
  expect(formatShortfall(70)).toBe('+70')
  expect(formatShortfall(-19)).toBe('−19')
  expect(formatShortfall(103000)).toBe('+103,000')
})

test('offsets are labelled', () => {
  expect(formatOffset(60)).toBe('UTC+01:00')
  expect(formatOffset(-300)).toBe('UTC−05:00')
  expect(formatOffset(345)).toBe('UTC+05:45')
})

test('timestamps are shown in the restart event offset', () => {
  expect(formatTimestamp('2026-03-14T14:00+01:00', 60)).toBe('14 Mar 2026 14:00')
  expect(formatTimestamp('2026-03-14T13:00Z', 60)).toBe('14 Mar 2026 14:00')
  expect(formatTimestamp('2026-03-14T23:30Z', 60)).toBe('15 Mar 2026 00:30')
})

test('unreadable timestamps are returned unchanged', () => {
  expect(formatTimestamp('2026-03-14T12:00', 60)).toBe('2026-03-14T12:00')
  expect(formatTimestamp('not a date', 60)).toBe('not a date')
})
