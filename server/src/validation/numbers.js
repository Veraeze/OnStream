// Strict decimal number parsing for user input and CSV cells.
// Accepts plain decimals and scientific notation (850, 850.5, .5, 1.2e6).
// Rejects blanks, thousands separators, units ("850 bbl"), "NaN",
// "Infinity" and values too large to be finite (e.g. 1e400).
const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/

// Returns a finite number, or null when the value is not a valid number.
export function parseNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!DECIMAL.test(text)) return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

export function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === ''
}
