import 'server-only'

import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import type { CuratedRole } from '@/lib/role-ledger'
import { deleteUserSavedJob, listUserSavedJobs, toggleUserSavedJob } from '@/lib/saved-jobs'

export const runtime = 'nodejs'

export async function GET() {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to view saved jobs.' }, { status: 401 })
  const savedJobs = await listUserSavedJobs(account.id)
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
  if (!job || typeof job !== 'object' || typeof job.id !== 'string' || !job.id.trim()) {
    return Response.json({ error: 'A valid job object is required.' }, { status: 400 })
  }

  try {
    const result = await toggleUserSavedJob(account.id, job)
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
  if (!jobId) {
    return Response.json({ error: 'jobId is required.' }, { status: 400 })
  }

  try {
    const savedJobs = await deleteUserSavedJob(account.id, jobId)
    return Response.json({ savedJobs }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Could not delete saved job', error)
    return Response.json({ error: 'Could not remove saved job.' }, { status: 500 })
  }
}
