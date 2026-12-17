import { buildRecoveryReport, reportFileName } from '../reports/recoveryReport.js'
import { runAnalysisFromRequest } from './analysisController.js'

// POST /api/reports
// Takes exactly the same input as POST /api/analyses and re-runs the
// analysis on the server, so the report always matches what the analysis
// endpoint calculates (numbers sent back by a browser are never trusted).
export function createReport(req, res) {
  const result = runAnalysisFromRequest(req)
  res
    .status(200)
    .type('text/csv; charset=utf-8')
    .attachment(reportFileName(result))
    .send(buildRecoveryReport(result))
}
