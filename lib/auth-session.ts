import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, sql } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { authAccounts, authSessions, onboardingProfiles } from '@/lib/db/schema'
import { getDb } from '@/lib/db'

const sessionCookie = 'vettedstack_auth_session'
const sessionLifetimeSeconds = 60 * 60 * 24 * 30
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function ensureAuthTables() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS auth_accounts (id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS auth_sessions (token_hash text PRIMARY KEY, account_id text NOT NULL REFERENCES auth_accounts(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL)`)
}

export async function getAuthSession() {
  const token = (await cookies()).get(sessionCookie)?.value
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null
  await ensureAuthTables()
  const [session] = await getDb().select({ id: authAccounts.id, email: authAccounts.email, name: authAccounts.name })
    .from(authSessions)
    .innerJoin(authAccounts, eq(authSessions.accountId, authAccounts.id))
    .where(and(eq(authSessions.tokenHash, hashToken(token)), gt(authSessions.expiresAt, new Date())))
    .limit(1)
  return session ?? null
}

export async function createAuthSession(accountId: string) {
  await ensureAuthTables()
  const token = randomBytes(32).toString('hex')
  await getDb().insert(authSessions).values({ tokenHash: hashToken(token), accountId, expiresAt: new Date(Date.now() + sessionLifetimeSeconds * 1000) })
  ;(await cookies()).set(sessionCookie, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: sessionLifetimeSeconds })
}

export async function clearAuthSession() {
  const cookieStore = await cookies()
  const token = cookieStore.get(sessionCookie)?.value
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await ensureAuthTables()
    await getDb().delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)))
  }
  cookieStore.delete(sessionCookie)
}

export async function clearLegacyAnonymousProfile() {
  const cookieStore = await cookies()
  const profileId = cookieStore.get('vettedstack_profile_id')?.value
  if (profileId) {
    await getDb().delete(onboardingProfiles).where(eq(onboardingProfiles.userId, profileId))
    cookieStore.delete('vettedstack_profile_id')
  }
}
