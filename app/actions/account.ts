'use server'

import { eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { authAccounts, onboardingProfiles } from '@/lib/db/schema'
import { getDb } from '@/lib/db'
import { clearAuthSession, getAuthSession } from '@/lib/auth-session'

export async function deleteAccount() {
  const account = await getAuthSession()
  if (!account) redirect('/login')
  const db = getDb()
  await db.delete(onboardingProfiles).where(eq(onboardingProfiles.userId, account.id))
  await clearAuthSession()
  await db.delete(authAccounts).where(eq(authAccounts.id, account.id))
  redirect('/')
}
