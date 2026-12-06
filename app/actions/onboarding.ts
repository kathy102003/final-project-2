'use server'

import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { getAuthSession } from '@/lib/auth-session'
import { dislikeOptions, roleOptions, techOptions } from '@/lib/vettedstack-data'

function readOptions(value: unknown, options: string[]) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && options.includes(item)))]
}

function parseAnswers(value: unknown): OnboardingAnswers | null {
  if (typeof value !== 'object' || value === null) return null
  const input = value as Record<string, unknown>
  const resumeFilename = typeof input.resumeFilename === 'string' ? input.resumeFilename.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 255) : ''
  const githubUsername = typeof input.githubUsername === 'string' ? input.githubUsername.trim().slice(0, 39) : ''
  if (githubUsername && !/^[a-zA-Z0-9-]{1,39}$/.test(githubUsername)) return null
  const workStyleOptions = ['Remote', 'Hybrid', 'On-site']
  const companySizeOptions = ['Startup', 'Mid-size', 'Enterprise']
  return { resumeFilename, githubUsername, roles: readOptions(input.roles, roleOptions), loves: readOptions(input.loves, techOptions), dislikes: readOptions(input.dislikes, dislikeOptions), workStyle: typeof input.workStyle === 'string' && workStyleOptions.includes(input.workStyle) ? input.workStyle : 'Remote', companySize: typeof input.companySize === 'string' && companySizeOptions.includes(input.companySize) ? input.companySize : 'Mid-size' }
}

export async function saveOnboardingProfile(input: unknown) {
  const account = await getAuthSession()
  if (!account) return
  const answers = parseAnswers(input)
  if (!answers) throw new Error('The onboarding answers were invalid. Please review them and try again.')
  await getDb().insert(onboardingProfiles).values({ userId: account.id, answers }).onConflictDoUpdate({ target: onboardingProfiles.userId, set: { answers, updatedAt: new Date() } })
}
