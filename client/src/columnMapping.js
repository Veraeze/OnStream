// Column mapping: which header in the user's file holds each required field.

export const REQUIRED_FIELDS = [
  { field: 'timestamp', label: 'Timestamp', unit: 'ISO 8601 with UTC offset' },
  { field: 'oil_rate', label: 'Oil rate', unit: 'STB/d' },
  { field: 'water_rate', label: 'Water rate', unit: 'STB/d' },
  { field: 'gas_rate', label: 'Gas rate', unit: 'scf/d' },
  { field: 'flowing_pressure', label: 'Flowing pressure', unit: 'psig' },
]

// Starting values for the mapping screen: the server's suggestion, with
// unmatched fields left empty so the user must choose them.
export function initialMapping(suggestedMapping) {
  return Object.fromEntries(REQUIRED_FIELDS.map(({ field }) => [field, suggestedMapping?.[field] ?? '']))
}

// Returns { field: message } for unchosen fields and columns used twice.
export function checkColumnMapping(mapping) {
  const errors = {}
  const seen = new Map()
  for (const { field } of REQUIRED_FIELDS) {
    const column = mapping[field]
    if (!column) {
      errors[field] = 'Choose the column that holds this field.'
    } else if (seen.has(column)) {
      errors[field] = `"${column}" is already used for ${seen.get(column)}.`
    } else {
      seen.set(column, field)
    }
  }
  return errors
}

// True when every field is read from a column with its own name.
export function isIdentityMapping(mapping) {
  return REQUIRED_FIELDS.every(({ field }) => mapping[field] === field)
}
