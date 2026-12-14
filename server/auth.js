import { createHash, randomBytes } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { ApiError } from './errors.js'
import { hashPassword, verifyPassword } from './passwords.js'

const email = z.string().trim().max(254).email('Enter a valid email address.').toLowerCase()
export const credentials = z.object({
  name: z.string().trim().min(2).max(60),
  email,
  password: z.string().min(10).max(128).refine(value => !!value.trim(), 'Choose a password.'),
}).strict()
const login = z.object({ email, password: z.string().min(1).max(128) }).strict()

const sessionLifetime = 24 * 60 * 60 * 1000
const digest = token => createHash('sha256').update(token).digest('hex')
const profile = user => ({
  id: user._id.toString(), name: user.name, email: user.email, role: user.role,
})

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'Sign in to continue.')
    if (!roles.includes(req.user.role)) throw new ApiError(403, 'Your role cannot perform this action.')
    next()
  }
}

export function addAuth(api, db, { demo, production }) {
  const users = db.collection('users')
  const sessions = db.collection('sessions')
  const cookieName = production ? '__Host-kw' : 'kw'
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: production, path: '/' }
  const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 12, skipSuccessfulRequests: true,
    legacyHeaders: false, standardHeaders: 'draft-7',
    message: { error: 'Too many unsuccessful attempts. Try again in 15 minutes.' },
  })

  api.use(async (req, res, next) => {
    const token = req.cookies[cookieName]
    if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
      req.sessionId = digest(token)
      // MongoDB cleans up expired sessions asynchronously. Enforce expiry here too.
      const session = await sessions.findOne({ _id: req.sessionId, expiresAt: { $gt: new Date() } })
      if (session) {
        const user = await users.findOne({ _id: session.userId }, { projection: { passwordHash: 0 } })
        if (user && (demo || !user.demo)) req.user = user
      }
    }
    next()
  })

  async function issueSession(req, res, user) {
    const token = randomBytes(32).toString('hex')
    if (req.sessionId) await sessions.deleteOne({ _id: req.sessionId })
    await sessions.insertOne({
      _id: digest(token), userId: user._id, expiresAt: new Date(Date.now() + sessionLifetime),
    })
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime })
  }

  api.get('/session', (req, res) => {
    res.json({ user: req.user ? profile(req.user) : null, demo })
  })

  api.post('/register', authLimit, async (req, res) => {
    const { name, email, password } = credentials.parse(req.body)
    const user = { name, email, role: 'citizen', passwordHash: await hashPassword(password), createdAt: new Date() }
    try {
      const { insertedId } = await users.insertOne(user)
      user._id = insertedId
    } catch (error) {
      if (error.code === 11000) throw new ApiError(409, 'An account already exists with that email.')
      throw error
    }
    await issueSession(req, res, user)
    res.status(201).json({ user: profile(user) })
  })

  api.post('/login', authLimit, async (req, res) => {
    const { email, password } = login.parse(req.body)
    const user = await users.findOne({ email })
    if (!await verifyPassword(password, user?.passwordHash) || (user?.demo && !demo)) {
      throw new ApiError(401, 'Incorrect email or password.')
    }
    await issueSession(req, res, user)
    res.json({ user: profile(user) })
  })

  api.post('/logout', async (req, res) => {
    if (req.sessionId) await sessions.deleteOne({ _id: req.sessionId })
    res.clearCookie(cookieName, cookieOptions)
    res.json({ ok: true })
  })
}
