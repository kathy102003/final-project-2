import 'server-only'

import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import {
  createOrUpdateUserProfile,
  deleteUserProfile,
  listUserProfiles,
  updateProfileSettings,
} from '@/lib/calibration-profiles'
import type { OnboardingAnswers } from '@/lib/onboarding-types'

export const runtime = 'nodejs'

export async function GET() {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to access saved profiles.' }, { status: 401 })
  const profiles = await listUserProfiles(account.id)
  return Response.json({ profiles }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to save calibration profiles.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const answers = obj.answers as OnboardingAnswers | undefined
  if (!answers || typeof answers !== 'object') {
    return Response.json({ error: 'Calibration answers are required.' }, { status: 400 })
  }

  try {
    const profile = await createOrUpdateUserProfile(account.id, {
      id: typeof obj.id === 'string' ? obj.id : undefined,
      label: typeof obj.label === 'string' ? obj.label : undefined,
      answers,
      scrapeIntervalHours: [0, 24, 48, 72].includes(Number(obj.scrapeIntervalHours))
        ? (Number(obj.scrapeIntervalHours) as 0 | 24 | 48 | 72)
        : 24,
    })
    const profiles = await listUserProfiles(account.id)
    return Response.json({ profile, profiles }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not save calibration profile', error)
    return Response.json({ error: 'Could not save calibration profile.' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to update profile settings.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const profileId = typeof obj.profileId === 'string' ? obj.profileId.trim() : ''
  if (!profileId) {
    return Response.json({ error: 'profileId is required.' }, { status: 400 })
  }

  try {
    const updates: Parameters<typeof updateProfileSettings>[2] = {}
    if (obj.isActive === true) updates.isActive = true
    if ([0, 24, 48, 72].includes(Number(obj.scrapeIntervalHours)) && obj.scrapeIntervalHours !== undefined) {
      updates.scrapeIntervalHours = Number(obj.scrapeIntervalHours) as 0 | 24 | 48 | 72
    }
    if (typeof obj.label === 'string') updates.label = obj.label
    if (obj.answers && typeof obj.answers === 'object') {
      updates.answers = obj.answers as OnboardingAnswers
    }

    if (typeof obj.toggleSavedJobId === 'string' && obj.toggleSavedJobId.trim()) {
      const currentProfiles = await listUserProfiles(account.id)
      const target = currentProfiles.find((p) => p.id === profileId)
      if (target) {
        const jobId = obj.toggleSavedJobId.trim()
        const exists = target.savedJobIds.includes(jobId)
        updates.savedJobIds = exists
          ? target.savedJobIds.filter((id) => id !== jobId)
          : [...target.savedJobIds, jobId]
      }
    } else if (Array.isArray(obj.savedJobIds)) {
      updates.savedJobIds = obj.savedJobIds.filter((x): x is string => typeof x === 'string')
    }

    await updateProfileSettings(account.id, profileId, updates)
    const profiles = await listUserProfiles(account.id)
    return Response.json({ profiles }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not update profile settings', error)
    return Response.json({ error: 'Could not update profile settings.' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to delete saved profiles.' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const profileId = searchParams.get('id')?.trim() || ''
  if (!profileId) return Response.json({ error: 'Profile id is required.' }, { status: 400 })

  try {
    const profiles = await deleteUserProfile(account.id, profileId)
    return Response.json({ profiles }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not delete calibration profile', error)
    return Response.json({ error: 'Could not delete profile.' }, { status: 500 })
  }
}
