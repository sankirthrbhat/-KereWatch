import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
// One of OWASP's scrypt profiles. Store its version alongside the hash so
// future work-factor changes don't lock existing users out.
const profiles = {
  v1: { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await derive(password, salt, 64, profiles.v1)
  return ['v1', salt.toString('hex'), key.toString('hex')].join('$')
}

export async function verifyPassword(password, stored) {
  // Also perform the slow hash for unknown accounts.
  const [profile, salt, key] = stored?.split('$') ?? ['v1', '00'.repeat(16), '00'.repeat(64)]
  const candidate = await derive(password, Buffer.from(salt, 'hex'), 64, profiles[profile])
  return timingSafeEqual(candidate, Buffer.from(key, 'hex')) && Boolean(stored)
}
