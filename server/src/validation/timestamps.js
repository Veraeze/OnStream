// Strict ISO 8601 timestamps with an explicit UTC offset.
//
// Accepted:  2026-03-14T06:00Z
//            2026-03-14T06:00:00+01:00
//            2026-03-14T06:00:00.500-05:00
// Rejected:  anything without Z or ±HH:mm, a space instead of T, date-only
//            values, and impossible dates such as 2026-02-30.
//
// JavaScript's Date.parse is too lenient for this (it accepts values with
// no offset and treats them as local time), so the format is checked here
// and the instant is calculated explicitly.

const ISO_WITH_OFFSET =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/

const MS_PER_MINUTE = 60_000

// Returns { text, instantMs, offsetMinutes } or null when the value is not a
// valid timestamp. instantMs is milliseconds since 1970-01-01T00:00Z, so two
// timestamps written with different offsets compare correctly.
export function parseTimestamp(value) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const match = ISO_WITH_OFFSET.exec(text)
  if (!match) return null

  const [, year, month, day, hour, minute, second = '0', fraction = '0', offset] = match
  const y = Number(year)
  const mo = Number(month)
  const d = Number(day)
  const h = Number(hour)
  const mi = Number(minute)
  const s = Number(second)
  const ms = Number(fraction.padEnd(3, '0'))

  // Years before 1900 are rejected: Date.UTC maps years 0-99 to 1900-1999.
  if (y < 1900 || mo < 1 || mo > 12 || h > 23 || mi > 59 || s > 59) return null

  // Date.UTC rolls 30 February over to 2 March; comparing the day back
  // catches impossible dates.
  const wallClockMs = Date.UTC(y, mo - 1, d, h, mi, s, ms)
  if (new Date(wallClockMs).getUTCDate() !== d || d < 1) return null

  const offsetMinutes = parseOffsetMinutes(offset)
  if (offsetMinutes === null) return null

  return { text, instantMs: wallClockMs - offsetMinutes * MS_PER_MINUTE, offsetMinutes }
}

function parseOffsetMinutes(offset) {
  if (offset === 'Z') return 0
  const sign = offset[0] === '-' ? -1 : 1
  const hours = Number(offset.slice(1, 3))
  const minutes = Number(offset.slice(4, 6))
  // Real-world offsets run from -12:00 to +14:00.
  if (hours > 14 || minutes > 59) return null
  return sign * (hours * 60 + minutes)
}
