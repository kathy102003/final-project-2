import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { runJobAgentWorkflow } from '@/lib/ai-agent-workflow'

export const runtime = 'nodejs'

function clean(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

export async function POST(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to run the job analysis workflow.' }, { status: 401 })

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const body = typeof input === 'object' && input !== null ? input as Record<string, unknown> : {}
  const rawJob = typeof body.job === 'object' && body.job !== null ? body.job as Record<string, unknown> : {}
  const job = {
    id: clean(rawJob.id, 240),
    title: clean(rawJob.title, 180),
    company: clean(rawJob.company, 160),
    location: clean(rawJob.location, 160),
    description: clean(rawJob.description, 8000),
    posted: clean(rawJob.posted, 100),
    applyUrl: clean(rawJob.applyUrl, 1200),
  }
  if (!job.id || !job.title || !job.company || !job.description) {
    return Response.json({ error: 'Choose a job with a title, company, description, and provider ID.' }, { status: 400 })
  }
  if (job.applyUrl && !/^https:\/\//i.test(job.applyUrl)) {
    return Response.json({ error: 'The job application URL must use HTTPS.' }, { status: 400 })
  }

  try {
    const [profile] = await getDb().select({ answers: onboardingProfiles.answers })
      .from(onboardingProfiles)
      .where(eq(onboardingProfiles.userId, account.id))
      .limit(1)
    if (!profile) return Response.json({ error: 'Complete onboarding before analyzing job fit.' }, { status: 409 })

    const result = await runJobAgentWorkflow(job, profile.answers)
    return Response.json({ job, result }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Job agent workflow failed', error)
    return Response.json({ error: error instanceof Error ? error.message : 'The job analysis workflow failed.' }, { status: 502 })
  }
}
