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
