// Restart event form: initial values, quick client-side checks and
// conversion to the API's field names. The server repeats every check and
// is the authority; these checks only give faster feedback.

export const EMPTY_EVENT_FORM = {
  wellId: '',
  shutInLocal: '',
  restartLocal: '',
  utcOffset: '',
  baselineOilRate: '',
  baselineWaterRate: '',
  baselineGasRate: '',
  baselineFlowingPressure: '',
  tolerancePercent: '5',
  consecutiveObservations: '4',
}

// Offsets in use worldwide, from UTC−12:00 to UTC+14:00.
export const UTC_OFFSETS = [
  '-12:00', '-11:00', '-10:00', '-09:30', '-09:00', '-08:00', '-07:00', '-06:00', '-05:00',
  '-04:00', '-03:30', '-03:00', '-02:00', '-01:00', '+00:00', '+01:00', '+02:00', '+03:00',
  '+03:30', '+04:00', '+04:30', '+05:00', '+05:30', '+05:45', '+06:00', '+06:30', '+07:00',
  '+08:00', '+08:45', '+09:00', '+09:30', '+10:00', '+10:30', '+11:00', '+12:00', '+12:45',
  '+13:00', '+14:00',
]

// <input type="datetime-local"> gives "2026-03-14T06:00" (no timezone).
// The event's UTC offset is appended to make a full ISO 8601 timestamp.
export function toIsoTimestamp(localValue, utcOffset) {
  if (!localValue || !utcOffset) return ''
  const withSeconds = localValue.length === 16 ? `${localValue}:00` : localValue
  return `${withSeconds}${utcOffset}`
}

// Converts form values to the API's multipart field names.
export function buildEventFields(form) {
  return {
    well_id: form.wellId.trim(),
    shut_in_at: toIsoTimestamp(form.shutInLocal, form.utcOffset),
    restart_at: toIsoTimestamp(form.restartLocal, form.utcOffset),
    baseline_oil_rate: form.baselineOilRate,
    baseline_water_rate: form.baselineWaterRate,
    baseline_gas_rate: form.baselineGasRate,
    baseline_flowing_pressure: form.baselineFlowingPressure,
    tolerance_percent: form.tolerancePercent,
    consecutive_observations: form.consecutiveObservations,
  }
}

const RATE_FIELDS = [
  ['baselineOilRate', 'Baseline oil rate'],
  ['baselineWaterRate', 'Baseline water rate'],
  ['baselineGasRate', 'Baseline gas rate'],
]

// Returns { fieldName: message } for problems found before sending.
// Keys use the API field names so server errors land in the same places.
export function checkEventForm(form, file) {
  const errors = {}
  if (form.wellId.trim() === '') errors.well_id = 'Well ID is required.'
  if (!form.shutInLocal) errors.shut_in_at = 'Shut-in time is required.'
  if (!form.restartLocal) errors.restart_at = 'Restart time is required.'
  if (!form.utcOffset) errors.utc_offset = 'Choose the UTC offset these times are recorded in.'

  // Both times share one offset, so comparing the local strings is valid.
  if (form.shutInLocal && form.restartLocal && form.restartLocal <= form.shutInLocal) {
    errors.restart_at = 'Restart time must be later than the shut-in time.'
  }

  for (const [key, label] of RATE_FIELDS) {
    const message = checkNonNegative(form[key], label, true)
    if (message) errors[toApiName(key)] = message
  }
  const pressureMessage = checkNonNegative(form.baselineFlowingPressure, 'Baseline flowing pressure', false)
  if (pressureMessage) errors.baseline_flowing_pressure = pressureMessage

  if (!file) errors.file = 'Choose a CSV file of post-restart measurements.'
  return errors
}

function checkNonNegative(value, label, required) {
  if (String(value).trim() === '') return required ? `${label} is required. Enter 0 if none.` : null
  const number = Number(value)
  if (!Number.isFinite(number)) return `${label} must be a number.`
  if (number < 0) return `${label} cannot be negative.`
  return null
}

// baselineOilRate -> baseline_oil_rate
function toApiName(key) {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}
