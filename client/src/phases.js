// Display settings for each measured stream. Colours follow the common
// production-plot convention: oil green, water blue, gas red, pressure ink.
export const PHASES = [
  { key: 'oil', label: 'Oil', unit: 'STB/d', color: '#2E7D46' },
  { key: 'water', label: 'Water', unit: 'STB/d', color: '#2B62A8' },
  { key: 'gas', label: 'Gas', unit: 'scf/d', color: '#B8432F' },
]

export const PRESSURE = { key: 'flowingPressure', label: 'Flowing pressure', unit: 'psig', color: '#2A2E33' }
