import 'server-only'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  const digest = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${digest}`
}

export function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, expectedHex, extra] = stored.split('$')
  if (algorithm !== 'scrypt' || !salt || !expectedHex || extra !== undefined) return false
  const expected = Buffer.from(expectedHex, 'hex')
  const actual = scryptSync(password, salt, 64)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
