import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateElapsedHours,
  calculateRecoveryPercentage,
  calculateProductionShortfall,
  calculatePhaseRecovery,
} from '../src/calculations/recovery.js'

const restart = Date.UTC(2026, 2, 14, 5, 0)

test('elapsed hours from restart, including fractions and irregular gaps', () => {
  assert.equal(calculateElapsedHours(restart, restart), 0)
  assert.equal(calculateElapsedHours(restart + 30 * 60_000, restart), 0.5)
  assert.equal(calculateElapsedHours(restart + 72 * 3_600_000, restart), 72)
  assert.equal(calculateElapsedHours(restart + 100 * 60_000, restart), 100 / 60)
})

test('recovery percentage = measured / baseline x 100', () => {
  assert.equal(calculateRecoveryPercentage(1240, 1240), 100)
  assert.equal(calculateRecoveryPercentage(620, 1240), 50)
  assert.equal(calculateRecoveryPercentage(0, 1240), 0)
  assert.ok(Math.abs(calculateRecoveryPercentage(1170, 1240) - 94.354838) < 1e-5)
})

test('recovery above baseline is kept above 100%', () => {
  assert.equal(calculateRecoveryPercentage(1302, 1240), 105)
})

test('zero baseline gives null recovery, never Infinity or NaN', () => {
  assert.equal(calculateRecoveryPercentage(330, 0), null)
  assert.equal(calculateRecoveryPercentage(0, 0), null)
})

test('shortfall = baseline - measured, negative when above baseline', () => {
  assert.equal(calculateProductionShortfall(1240, 1170), 70)
  assert.equal(calculateProductionShortfall(1240, 1240), 0)
  assert.equal(calculateProductionShortfall(1240, 1302), -62)
  assert.equal(calculateProductionShortfall(0, 330), -330)
})

test('phase recovery explains an unavailable percentage', () => {
  assert.deepEqual(calculatePhaseRecovery(330, 0), {
    rate: 330,
    recoveryPercent: null,
    recoveryUnavailable: 'BASELINE_ZERO',
    shortfall: -330,
  })
  assert.deepEqual(calculatePhaseRecovery(155, 310), {
    rate: 155,
    recoveryPercent: 50,
    recoveryUnavailable: null,
    shortfall: 155,
  })
})
