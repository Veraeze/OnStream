import express from 'express'
import analysisRoutes from './routes/analysisRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import reportRoutes from './routes/reportRoutes.js'
import { HttpError } from './utils/httpError.js'

// Builds and configures the Express app without starting a server.
// server.js starts it; tests import it directly and listen on a random port.
export function createApp() {
  const app = express()

  app.use('/api/health', healthRoutes)
  app.use('/api/analyses', analysisRoutes)
  app.use('/api/reports', reportRoutes)

  // Unknown /api routes get a JSON 404 instead of Express's default HTML page.
  app.use('/api', (req, res) => {
    res
      .status(404)
      .json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } })
  })

  // Error handler. Known errors (HttpError) are sent with their status and
  // message. Anything else is logged on the server and the user gets a
  // generic message: stack traces are never sent to the client.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
      const error = { code: err.code, message: err.message }
      if (err.fields) error.fields = err.fields
      if (err.details) error.details = err.details
      return res.status(err.status).json({ success: false, error })
    }

    console.error(err)
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An unexpected server error occurred.' },
    })
  })

  return app
}
