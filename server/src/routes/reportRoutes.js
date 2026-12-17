import { Router } from 'express'
import { createReport } from '../controllers/reportController.js'
import { uploadMeasurementsCsv } from '../middleware/upload.js'

const router = Router()

// POST /api/reports (multipart/form-data, same fields as /api/analyses)
// Responds with a CSV file download.
router.post('/', uploadMeasurementsCsv, createReport)

export default router
