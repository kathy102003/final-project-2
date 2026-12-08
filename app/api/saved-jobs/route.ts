import 'server-only'

import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import type { CuratedRole } from '@/lib/role-ledger'
import {
  adoptLegacySavedJobsForProfile,
  deleteUserSavedJob,
  listUserSavedJobs,
  toggleUserSavedJob,
} from '@/lib/saved-jobs'

export const runtime = 'nodejs'

async function resolveSavedJobsProfileId(
  userId: string,
  explicitId?: string | null,
): Promise<string | null> {
  const profiles = await listUserProfiles(userId)
  if (profiles.length === 0) return null
  const legacyOwner =
    profiles.find((p) => /^Profile I\b/i.test(p.label)) ?? profiles[profiles.length - 1] ?? profiles[0]
  await adoptLegacySavedJobsForProfile(userId, legacyOwner.id)
  if (explicitId && profiles.some((p) => p.id === explicitId)) {
    return explicitId
  }
  const active = profiles.find((p) => p.isActive) ?? profiles[0]
  return active?.id ?? null
}

export async function GET(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to view saved jobs.' }, { status: 401 })
  const requestedProfileId = new URL(request.url).searchParams.get('profileId')?.trim() || null
  const profileId = await resolveSavedJobsProfileId(account.id, requestedProfileId)
  const savedJobs = await listUserSavedJobs(account.id, profileId)
  return Response.json({ savedJobs }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to save jobs.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const job = obj.job as CuratedRole | undefined
  const requestedProfileId = typeof obj.profileId === 'string' ? obj.profileId.trim() : null
  if (!job || typeof job !== 'object' || typeof job.id !== 'string' || !job.id.trim()) {
    return Response.json({ error: 'A valid job object is required.' }, { status: 400 })
  }

  try {
    const profileId = await resolveSavedJobsProfileId(account.id, requestedProfileId)
    const result = await toggleUserSavedJob(account.id, job, profileId)
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not toggle saved job', error)
    return Response.json({ error: 'Could not update saved jobs.' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to remove saved jobs.' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const jobId = searchParams.get('jobId')?.trim() || ''
  const requestedProfileId = searchParams.get('profileId')?.trim() || null
  if (!jobId) {
    return Response.json({ error: 'jobId is required.' }, { status: 400 })
  }

  try {
    const profileId = await resolveSavedJobsProfileId(account.id, requestedProfileId)
    const savedJobs = await deleteUserSavedJob(account.id, jobId, profileId)
    return Response.json({ savedJobs }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not delete saved job', error)
    return Response.json({ error: 'Could not remove saved job.' }, { status: 500 })
  }
}
