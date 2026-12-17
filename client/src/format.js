// Number, unit and time formatting for display. Unavailable values are shown
// explicitly, never as 0 or a blank that could be mistaken for data.

export const NOT_AVAILABLE = 'n/a'

const integer = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const twoDecimals = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// Rates: whole numbers with thousands separators (1,850,000).
export function formatRate(value) {
  return isNumber(value) ? integer.format(value) : NOT_AVAILABLE
}

export function formatPressure(value) {
  return isNumber(value) ? integer.format(value) : NOT_AVAILABLE
}

export function formatPercent(value) {
  return isNumber(value) ? `${oneDecimal.format(value)}%` : NOT_AVAILABLE
}

export function formatHours(value) {
  return isNumber(value) ? twoDecimals.format(value) : NOT_AVAILABLE
}

// Signed shortfall: "+70" below baseline, "−5" above baseline.
export function formatShortfall(value) {
  if (!isNumber(value)) return NOT_AVAILABLE
  if (value === 0) return '0'
  return `${value > 0 ? '+' : '−'}${integer.format(Math.abs(value))}`
}

// "+01:00" style label for an offset in minutes.
export function formatOffset(offsetMinutes) {
  const sign = offsetMinutes < 0 ? '−' : '+'
  const abs = Math.abs(offsetMinutes)
  const hours = String(Math.floor(abs / 60)).padStart(2, '0')
  const minutes = String(abs % 60).padStart(2, '0')
  return `UTC${sign}${hours}:${minutes}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Shows an ISO 8601 timestamp (with its own offset) as wall-clock time in
// the restart event's offset, so every time on screen uses one clock:
// "14 Mar 2026 14:00". Unreadable text is returned unchanged.
export function formatTimestamp(text, displayOffsetMinutes) {
  const instant = Date.parse(text)
  if (!text || Number.isNaN(instant) || !/(Z|[+-]\d{2}:\d{2})$/.test(text)) return text || NOT_AVAILABLE
  const wall = new Date(instant + displayOffsetMinutes * 60_000)
  const pad = (n) => String(n).padStart(2, '0')
  return (
    `${wall.getUTCDate()} ${MONTHS[wall.getUTCMonth()]} ${wall.getUTCFullYear()} ` +
    `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`
  )
}
