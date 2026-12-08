'use server'

import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { getAuthSession } from '@/lib/auth-session'

function cleanText(value: unknown, max: number) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/\s+/g, ' ').slice(0, max)
}

function cleanMultilineText(value: unknown, max: number) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, max)
}

function readStringList(value: unknown, maxItems = 30, maxLength = 60) {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const cleaned = item.replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/\s+/g, ' ').slice(0, maxLength)
    const key = cleaned.toLowerCase()
    if (cleaned && !seen.has(key)) { seen.add(key); result.push(cleaned) }
    if (result.length >= maxItems) break
  }
  return result
}

function parseAnswers(value: unknown): OnboardingAnswers | null {
  if (typeof value !== 'object' || value === null) return null
  const input = value as Record<string, unknown>
  const resumeFilename = cleanText(input.resumeFilename, 255)
  const githubUsername = cleanText(input.githubUsername, 39)
  if (githubUsername && !/^[a-zA-Z0-9-]{1,39}$/.test(githubUsername)) return null

  const workStyleOptions = ['Remote', 'Hybrid', 'On-site', 'Does not matter']
  const companySizeOptions = ['Startup', 'Mid-size', 'Enterprise', 'Does not matter']
  const employmentOptions = ['Full-time', 'Internship', 'Part-time', 'Does not matter']
  const profileMode = input.profileMode === 'manual' || input.profileMode === 'resume' ? input.profileMode : undefined
  const salaryFloor = typeof input.salaryFloor === 'number' && Number.isFinite(input.salaryFloor)
    ? Math.min(260000, Math.max(70000, Math.round(input.salaryFloor / 5000) * 5000))
    : 70000

  return {
    resumeFilename,
    githubUsername,
    roles: readStringList(input.roles),
    loves: readStringList(input.loves),
    dislikes: readStringList(input.dislikes),
    workStyle: typeof input.workStyle === 'string' && workStyleOptions.includes(input.workStyle) ? input.workStyle : 'Remote',
    companySize: typeof input.companySize === 'string' && companySizeOptions.includes(input.companySize) ? input.companySize : 'Mid-size',
    profileMode,
    fullName: cleanText(input.fullName, 120),
    email: cleanText(input.email, 254),
    phone: cleanText(input.phone, 40),
    location: cleanText(input.location, 120),
    education: cleanText(input.education, 240),
    employmentTypes: readStringList(input.employmentTypes).filter((item) => employmentOptions.includes(item)),
    salaryFloor,
    resumeText: cleanMultilineText(input.resumeText, 12000),
    experienceSummary: cleanText(input.experienceSummary, 500),
    projects: readStringList(input.projects, 8, 240),
  }
}

export async function saveOnboardingProfile(input: unknown) {
  const account = await getAuthSession()
  if (!account) return
  const answers = parseAnswers(input)
  if (!answers) throw new Error('The onboarding answers were invalid. Please review them and try again.')
  await getDb().insert(onboardingProfiles).values({ userId: account.id, answers }).onConflictDoUpdate({ target: onboardingProfiles.userId, set: { answers, updatedAt: new Date() } })
}
