import { parseColumnMappingField } from '../ingestion/columnMapping.js'
import { assertCsvFile, parseProductionCsv } from '../ingestion/productionCsv.js'
import { analyseRestart } from '../services/restartAnalysis.js'
import { HttpError } from '../utils/httpError.js'
import { validateRestartEvent } from '../validation/restartEvent.js'
import { validateStabilitySettings } from '../validation/stabilitySettings.js'

// Validates the restart event, stability settings and CSV from a multipart
// request, then runs the analysis. Shared by the analysis and report
// endpoints so both always produce identical numbers.
export function runAnalysisFromRequest(req) {
  assertCsvFile(req.file)

  const input = req.body ?? {}
  const { event, errors: eventErrors } = validateRestartEvent(input)
  const { settings, errors: settingsErrors } = validateStabilitySettings(input)
  const fields = { ...eventErrors, ...settingsErrors }
  if (Object.keys(fields).length > 0) {
    throw new HttpError(422, 'INVALID_RESTART_EVENT', 'Check the restart event details.', fields)
  }

  const requestedMapping = parseColumnMappingField(input.column_mapping)
  const parsed = parseProductionCsv(req.file.buffer, requestedMapping)
  return analyseRestart({ event, settings, ...parsed })
}

// POST /api/analyses
export function createAnalysis(req, res) {
  res.status(200).json({ success: true, ...runAnalysisFromRequest(req) })
}
