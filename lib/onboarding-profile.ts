import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { getAuthSession } from '@/lib/auth-session'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'

export async function getOnboardingProfile() {
  const account = await getAuthSession()
  if (!account) return null
  const [profile] = await getDb().select({ answers: onboardingProfiles.answers }).from(onboardingProfiles).where(eq(onboardingProfiles.userId, account.id)).limit(1)
  return profile?.answers ?? null
}
