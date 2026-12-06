'use server'

import { eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { authAccounts } from '@/lib/db/schema'
import { getDb } from '@/lib/db'
import { clearAuthSession, clearLegacyAnonymousProfile, createAuthSession, ensureAuthTables } from '@/lib/auth-session'
import { hashPassword, verifyPassword } from '@/lib/password'

const loginError = (message: string): never => redirect(`/login?error=${encodeURIComponent(message)}`)
const registerError = (message: string): never => redirect(`/register?error=${encodeURIComponent(message)}`)

export async function registerAccount(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80)
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 254)
  const password = String(formData.get('password') ?? '')
  if (name.length < 2) registerError('Enter your name (at least 2 characters).')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) registerError('Enter a valid email address.')
  if (password.length < 8 || password.length > 256) registerError('Use a password between 8 and 256 characters.')

  await ensureAuthTables()
  const db = getDb()
  const [existing] = await db.select({ id: authAccounts.id }).from(authAccounts).where(eq(authAccounts.email, email)).limit(1)
  if (existing) registerError('An account with this email already exists.')
  const id = randomUUID()
  try {
    await db.insert(authAccounts).values({ id, name, email, passwordHash: hashPassword(password) })
  } catch {
    registerError('Could not create this account. The email may already be registered.')
  }
  await createAuthSession(id)
  redirect('/')
}

export async function loginAccount(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 254)
  const password = String(formData.get('password') ?? '')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length > 256) loginError('Email or password is incorrect.')
  await ensureAuthTables()
  const [account] = await getDb().select().from(authAccounts).where(eq(authAccounts.email, email)).limit(1)
  if (!account || !verifyPassword(password, account.passwordHash)) loginError('Email or password is incorrect.')
  await createAuthSession(account.id)
  redirect('/')
}

export async function logoutAccount() {
  await clearAuthSession()
  await clearLegacyAnonymousProfile()
  redirect('/')
}

export async function useAnonymousMode() {
  await clearAuthSession()
  await clearLegacyAnonymousProfile()
  redirect('/')
}
