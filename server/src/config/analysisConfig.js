// Analytical settings for the stability assessment. These are configurable
// starting points, not petroleum engineering standards.
export const STABILITY_DEFAULTS = {
  tolerancePercent: 5,
  consecutiveObservations: 4,
}

export const STABILITY_LIMITS = {
  tolerancePercent: { min: 0.5, max: 50 },
  // Two points cannot show scatter, so at least three are required.
  consecutiveObservations: { min: 3, max: 50 },
}

export const WELL_ID_MAX_LENGTH = 64

// Post-restart measurement CSV schema. Extra columns are allowed: they are
// kept in the report but never validated or used.
export const REQUIRED_COLUMNS = ['timestamp', 'oil_rate', 'water_rate', 'gas_rate', 'flowing_pressure']

export const RATE_COLUMNS = ['oil_rate', 'water_rate', 'gas_rate']

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

// Common alternative header names, used ONLY to pre-fill suggestions when
// the required columns are not found. The user always confirms the mapping.
// Headers are compared after normalising (lower case, non-alphanumerics to
// "_"). "liquid" is deliberately absent: liquid rate (oil + water) is not
// an oil rate.
export const COLUMN_ALIASES = {
  timestamp: ['timestamp', 'time', 'datetime', 'date_time', 'time_stamp', 'reading_time', 'measurement_time', 'test_time', 'date'],
  oil_rate: ['oil_rate', 'oil', 'qo', 'oil_rate_stbd', 'oil_stbd', 'bopd', 'stbopd'],
  water_rate: ['water_rate', 'water', 'qw', 'water_rate_stbd', 'water_stbd', 'bwpd', 'stbwpd'],
  gas_rate: ['gas_rate', 'gas', 'qg', 'gas_rate_scfd', 'gas_scfd', 'scfd'],
  flowing_pressure: ['flowing_pressure', 'pressure', 'fthp', 'ftp', 'thp', 'whp', 'fwhp', 'tubing_pressure', 'pwf', 'fbhp'],
}
