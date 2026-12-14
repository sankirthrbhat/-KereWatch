import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import express from 'express'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { ZodError } from 'zod'
import { addAuth } from './auth.js'
import { addReports } from './reports.js'
import { ApiError } from './errors.js'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const readOnly = req => ['GET', 'HEAD', 'OPTIONS'].includes(req.method)

function protectWrites(req, res, next) {
  res.set('Cache-Control', 'no-store')
  if (!readOnly(req)) {
    // A cross-origin form cannot supply our custom header. No cross-origin
    // preflight is granted, so other origins cannot write via browser fetch.
    if (req.get('X-KereWatch') !== '1' || req.get('Sec-Fetch-Site') === 'cross-site') {
      throw new ApiError(403, 'Use the KereWatch app for this request.')
    }
    if (!req.is('application/json')) throw new ApiError(400, 'Send a JSON request.')
  }
  next()
}

function handleError(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof ApiError) return res.status(error.status).json({ error: error.message })
  if (error instanceof ZodError) {
    const issue = error.issues[0]
    const field = issue.path[0]
    return res.status(400).json({ error: field ? `Check ${field}. ${issue.message}` : 'Check the submitted fields.' })
  }
  if (error.status === 413) return res.status(413).json({ error: 'The request is too large.' })
  if (error.status === 404) return res.status(404).json({ error: 'Page not found.' })
  if (error.status >= 400 && error.status < 500) return res.status(400).json({ error: 'Invalid request.' })
  console.error('Request failed.', error.name, error.code)
  res.status(500).json({ error: 'We could not complete the request. Try again.' })
}

export async function createApp(db, { demo = false, production = false } = {}) {
  if (production && (demo || await db.collection('users').findOne({ demo: true }))) {
    throw new Error('Use a separate database without demo users and disable DEMO_MODE for production.')
  }
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('reports').createIndex({ createdAt: -1, _id: -1 }),
  ])

  const app = express()
  if (production && process.env.TRUST_PROXY_HOPS) {
    const hops = Number(process.env.TRUST_PROXY_HOPS)
    if (!Number.isInteger(hops) || hops < 1) throw new Error('TRUST_PROXY_HOPS must be a positive integer.')
    app.set('trust proxy', hops)
  }
  app.use(helmet({
    strictTransportSecurity: production,
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'blob:'],
        'upgrade-insecure-requests': production ? [] : null,
      },
    },
  }))

  const api = express.Router()
  app.use('/api', api)
  api.use(protectWrites)
  api.use(rateLimit({
    windowMs: 5 * 60 * 1000, limit: 100, skip: readOnly,
    legacyHeaders: false, standardHeaders: 'draft-7',
    message: { error: 'Too many changes. Try again in five minutes.' },
  }))
  api.use(express.json({ limit: '3mb' }), cookieParser())
  api.get('/health', async (req, res) => {
    await db.command({ ping: 1 })
    res.json({ ok: true })
  })
  addAuth(api, db, { demo, production })
  addReports(api, db)
  api.use((req, res) => res.status(404).json({ error: 'API route not found.' }))

  app.use(express.static(dist))
  app.get('/{*path}', (req, res) => {
    if (req.path.includes('.')) throw new ApiError(404, 'File not found.')
    res.sendFile(join(dist, 'index.html'))
  })
  app.use(handleError)
  return app
}
