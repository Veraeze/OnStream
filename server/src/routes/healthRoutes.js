import { Router } from 'express'

const router = Router()

// GET /api/health
// A lightweight check that the API is running. The frontend calls it to
// confirm it can reach the backend.
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'onstream-api',
    timestamp: new Date().toISOString(),
  })
})

export default router
