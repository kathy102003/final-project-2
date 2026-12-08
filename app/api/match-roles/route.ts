import 'server-only'

import { NextRequest } from 'next/server'
import { sql } from 'drizzle-orm'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles, updateProfileSettings } from '@/lib/calibration-profiles'
import { getDb } from '@/lib/db'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { buildCompanyLogoCandidates } from '@/lib/company-logo'
import { scoreMatchedRoles, type RawJobForMatching } from '@/lib/role-ledger'

export const runtime = 'nodejs'
export const maxDuration = 60

type SerpApiJob = {
  job_id?: string
  title?: string
  company_name?: string
  location?: string
  description?: string
  via?: string
  thumbnail?: string
  detected_extensions?: {
    posted_at?: string
    schedule_type?: string
    salary?: string
  }
  apply_options?: Array<{ title?: string; link?: string }>
  share_link?: string
}

function buildSearchQueries(profile: OnboardingAnswers): string[] {
  const roles = Array.isArray(profile.roles) ? profile.roles.filter(Boolean) : []
  const skills = Array.isArray(profile.loves) ? profile.loves.filter(Boolean).slice(0, 1) : []
  const remoteFlag = profile.workStyle === 'Remote' ? 'remote ' : ''
  const skillSuffix = skills.length > 0 ? ` ${skills[0]}` : ''

  if (roles.length === 0) {
    return [`${remoteFlag}software engineer${skillSuffix}`.trim()]
  }

  const cleanRole = roles[0].trim()
  const roleTerm = /engineer|developer|architect|scientist|designer/i.test(cleanRole)
    ? cleanRole
    : `${cleanRole} engineer`
  return [`${remoteFlag}${roleTerm}${skillSuffix}`.trim().slice(0, 120)]
}

async function querySerpApiOnce(apiKey: string, q: string, location: string): Promise<{ ok: boolean; status: number; jobs: RawJobForMatching[] }> {
  const params = new URLSearchParams({
    engine: 'google_jobs',
    q,
    api_key: apiKey,
  })
  if (location.trim()) params.set('location', location.trim())

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(35_000),
  })
  if (!response.ok) {
    return { ok: false, status: response.status, jobs: [] }
  }
  const data = (await response.json()) as { jobs_results?: SerpApiJob[] }
  const rows = Array.isArray(data.jobs_results) ? data.jobs_results : []
  const jobs = rows.map((job, index): RawJobForMatching => {
    const applyLink = job.apply_options?.find(
      (opt) => typeof opt.link === 'string' && opt.link.startsWith('http'),
    )?.link
    const shareLink = typeof job.share_link === 'string' && job.share_link.startsWith('http')
      ? job.share_link
      : undefined
    const companyName = (job.company_name || 'Company not listed').trim().slice(0, 160)
    const logoCandidates = buildCompanyLogoCandidates({
      company: companyName,
      primaryLogo: job.thumbnail,
      applyUrls: [
        ...(Array.isArray(job.apply_options) ? job.apply_options.map((opt) => opt.link) : []),
        shareLink,
      ],
    })

    return {
      id: job.job_id || `${job.company_name || 'job'}-${index}-${job.title || q}`,
      title: (job.title || 'Software Engineer').trim().slice(0, 180),
      company: companyName,
      location: (job.location || location || 'United States').trim().slice(0, 160),
      description: (job.description || '').trim().slice(0, 4000),
      posted: (job.detected_extensions?.posted_at || 'Recently posted').trim().slice(0, 80),
      scheduleType: (job.detected_extensions?.schedule_type || '').trim().slice(0, 80),
      salary: (job.detected_extensions?.salary || '').trim().slice(0, 120),
      source: (job.via || 'Google Jobs via SerpApi').trim().slice(0, 120),
      logo: logoCandidates[0] ?? null,
      applyUrl: applyLink || shareLink || null,
    }
  })
  return { ok: true, status: response.status, jobs }
}

async function fetchLiveJobsForQueries(queries: string[], location: string): Promise<RawJobForMatching[]> {
  const apiKey = process.env.SERPAPI_KEY
  if (!apiKey) {
    throw new Error('Live job matching requires SERPAPI_KEY in server environment variables.')
  }

  const outcomes = await Promise.allSettled(
    queries.map(async (q) => {
      let attempt = await querySerpApiOnce(apiKey, q, location)
      if ((!attempt.ok && attempt.status === 400) || (attempt.ok && attempt.jobs.length === 0 && location.trim())) {
        attempt = await querySerpApiOnce(apiKey, q, '')
      }
      if (!attempt.ok) {
        throw new Error(`SerpApi returned ${attempt.status} for "${q}".`)
      }
      return attempt.jobs
    }),
  )

  const seen = new Set<string>()
  const jobs: RawJobForMatching[] = []
  for (const outcome of outcomes) {
    if (outcome.status !== 'fulfilled') continue
    for (const job of outcome.value) {
      const dedupeKey = `${job.title.toLowerCase()}::${job.company.toLowerCase()}`
      if (seen.has(job.id) || seen.has(dedupeKey)) continue
      seen.add(job.id)
      seen.add(dedupeKey)
      jobs.push(job)
    }
  }

  if (jobs.length === 0) {
    const rejected = outcomes.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (rejected) {
      throw new Error(rejected.reason instanceof Error ? rejected.reason.message : 'Could not fetch live job postings.')
    }
  }

  return jobs.slice(0, 15)
}

async function trackAndReadPriorSightings(jobIds: string[]): Promise<Record<string, number>> {
  if (!process.env.DATABASE_URL || jobIds.length === 0) return {}
  const map: Record<string, number> = {}
  try {
    const db = getDb()
    const work = async () => {
      await db.execute(sql`CREATE TABLE IF NOT EXISTS job_sightings (
        job_id text PRIMARY KEY,
        seen_count integer NOT NULL DEFAULT 0,
        first_seen_at timestamptz NOT NULL DEFAULT now(),
        last_seen_at timestamptz NOT NULL DEFAULT now()
      )`)

      await Promise.allSettled(
        jobIds.slice(0, 15).map(async (jobId) => {
          const result = await db.execute(sql`INSERT INTO job_sightings (job_id, seen_count)
            VALUES (${jobId}, 1)
            ON CONFLICT (job_id) DO UPDATE SET
              seen_count = job_sightings.seen_count + 1,
              last_seen_at = now()
            RETURNING seen_count`)
          const seenCount = Number((result.rows[0] as { seen_count?: number | string } | undefined)?.seen_count ?? 1)
          map[jobId] = Math.max(0, seenCount - 1)
        }),
      )
    }

    await Promise.race([
      work(),
      new Promise<void>((resolve) => setTimeout(resolve, 4_000)),
    ])
  } catch (error) {
    console.warn('Could not read/update job_sightings', error)
  }
  return map
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const profile = obj.profile as OnboardingAnswers | undefined
  const profileId = typeof obj.profileId === 'string' ? obj.profileId.trim() : ''
  const forceRefresh = Boolean(obj.forceRefresh)

  if (!profile || typeof profile !== 'object') {
    return Response.json({ error: 'Calibration profile answers are required.' }, { status: 400 })
  }

  const account = await getAuthSession()

  // For signed-in members with a saved profile, honor their auto-scan cadence unless forced.
  if (account && profileId && !forceRefresh) {
    const savedProfiles = await listUserProfiles(account.id)
    const target = savedProfiles.find((p) => p.id === profileId)
    if (target && target.cachedJobs.length > 0) {
      const intervalMs = target.scrapeIntervalHours * 60 * 60 * 1000
      const lastMs = target.lastScrapedAt ? new Date(target.lastScrapedAt).getTime() : 0
      const withinCadence = target.scrapeIntervalHours === 0 || (lastMs > 0 && Date.now() - lastMs < intervalMs)
      if (withinCadence) {
        return Response.json(
          {
            roles: target.cachedJobs,
            scrapedAt: target.lastScrapedAt,
            cached: true,
          },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      }
    }
  }

  if (!process.env.SERPAPI_KEY) {
    return Response.json(
      { error: 'Live job matching requires SERPAPI_KEY in server environment variables.' },
      { status: 503 },
    )
  }

  try {
    const queries = buildSearchQueries(profile)
    const location = profile.location?.trim() || 'United States'
    const rawJobs = await fetchLiveJobsForQueries(queries, location)
    const priorSightings = await trackAndReadPriorSightings(rawJobs.map((j) => j.id))
    const roles = scoreMatchedRoles(rawJobs, profile, priorSightings)
    const scrapedAt = new Date().toISOString()

    if (account && profileId) {
      await updateProfileSettings(account.id, profileId, {
        cachedJobs: roles,
        lastScrapedAt: scrapedAt,
      })
    }

    return Response.json(
      { roles, scrapedAt, cached: false },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.error('Role matching failed', error)
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not fetch matching roles.' },
      { status: 502 },
    )
  }
}
