import { Router } from 'express'
import { createAnalysis } from '../controllers/analysisController.js'
import { uploadMeasurementsCsv } from '../middleware/upload.js'

const router = Router()

// POST /api/analyses  (multipart/form-data)
// Fields: file (CSV), well_id, shut_in_at, restart_at, baseline_oil_rate,
// baseline_water_rate, baseline_gas_rate, baseline_flowing_pressure
// (optional), tolerance_percent (optional), consecutive_observations
// (optional), column_mapping (optional JSON, e.g.
// {"timestamp":"Date/Time","oil_rate":"Oil (STB/d)"}).
router.post('/', uploadMeasurementsCsv, createAnalysis)

export default router
