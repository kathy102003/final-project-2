import 'server-only'

import { NextRequest } from 'next/server'
import { sql } from 'drizzle-orm'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles, updateProfileSettings } from '@/lib/calibration-profiles'
import { buildCompanyLogoCandidates } from '@/lib/company-logo'
import { getDb } from '@/lib/db'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { sanitizeJobTitle, scoreMatchedRoles, type RawJobForMatching } from '@/lib/role-ledger'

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

type SerpApiIndeedJob = {
  job_id?: string
  id?: string
  title?: string
  company_name?: string
  company?: string
  location?: string
  description?: string
  snippet?: string
  via?: string
  thumbnail?: string
  company_logo?: string
  posted_at?: string
  date?: string
  job_type?: string
  job_types?: string[]
  salary?:
    | string
    | {
        text?: string
        min?: number | string
        max?: number | string
        type?: string
      }
  detected_extensions?: {
    posted_at?: string
    schedule_type?: string
    salary?: string
  }
  apply_link?: string
  link?: string
  job_link?: string
}

type RemotiveJob = {
  id?: number | string
  url?: string
  title?: string
  company_name?: string
  company_logo?: string
  job_type?: string
  publication_date?: string
  candidate_required_location?: string
  salary?: string
  description?: string
}

type JSearchJob = {
  job_id?: string
  job_title?: string
  employer_name?: string
  employer_logo?: string
  job_publisher?: string
  job_apply_link?: string
  job_google_link?: string
  job_description?: string
  job_is_remote?: boolean
  job_city?: string
  job_state?: string
  job_country?: string
  job_employment_type?: string
  job_posted_at_timestamp?: number
  job_min_salary?: number | null
  job_max_salary?: number | null
  job_salary_period?: string | null
}

function normalizeSourceLabel(raw?: string | null, fallback = 'Google Jobs'): string {
  if (!raw || typeof raw !== 'string') return fallback
  const cleaned = raw.replace(/^via\s+/i, '').trim()
  return (cleaned || fallback).slice(0, 120)
}

function detectBoardFromLinks(
  via: string | undefined,
  applyOptions?: Array<{ title?: string; link?: string }>,
  shareLink?: string,
  preferredSourceLabel?: string,
): string {
  const normalizedVia = normalizeSourceLabel(via, '')
  const links = [
    ...(Array.isArray(applyOptions) ? applyOptions.map((opt) => opt.link || '') : []),
    shareLink || '',
  ]
  const titles = Array.isArray(applyOptions) ? applyOptions.map((opt) => opt.title || '') : []
  const hasLinkedIn = links.some((link) => /linkedin\.com/i.test(link)) || titles.some((t) => /linkedin/i.test(t))
  const hasIndeed = links.some((link) => /indeed\.com/i.test(link)) || titles.some((t) => /indeed/i.test(t))

  if (preferredSourceLabel === 'LinkedIn' && hasLinkedIn) return 'LinkedIn'
  if (preferredSourceLabel === 'Indeed' && hasIndeed) return 'Indeed'
  if (!normalizedVia || /^google jobs$/i.test(normalizedVia)) {
    if (hasLinkedIn) return 'LinkedIn'
    if (hasIndeed) return 'Indeed'
  }
  return normalizedVia || preferredSourceLabel || 'Google Jobs'
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatRelativeDate(input?: string | number | null): string {
  if (!input) return 'Recently posted'
  const date = typeof input === 'number' ? new Date(input * 1000) : new Date(input)
  if (Number.isNaN(date.getTime())) return 'Recently posted'
  const diffHours = Math.max(1, Math.round((Date.now() - date.getTime()) / (1000 * 60 * 60)))
  if (diffHours < 24) return `${diffHours} hours ago`
  const diffDays = Math.max(1, Math.round(diffHours / 24))
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`
}

function formatIndeedSalary(salary: SerpApiIndeedJob['salary']): string {
  if (!salary) return ''
  if (typeof salary === 'string') return salary.trim().slice(0, 120)
  if (typeof salary.text === 'string' && salary.text.trim()) return salary.text.trim().slice(0, 120)
  const minVal = salary.min !== undefined && salary.min !== '' ? Number(salary.min) : null
  const maxVal = salary.max !== undefined && salary.max !== '' ? Number(salary.max) : null
  const unit = salary.type ? ` ${salary.type}` : ''
  if (minVal && maxVal) {
    return `$${minVal.toLocaleString('en-US')} - $${maxVal.toLocaleString('en-US')}${unit}`.slice(0, 120)
  }
  if (minVal) return `$${minVal.toLocaleString('en-US')}${unit}`.slice(0, 120)
  if (maxVal) return `$${maxVal.toLocaleString('en-US')}${unit}`.slice(0, 120)
  return ''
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

async function queryGoogleJobsOnce(
  apiKey: string,
  q: string,
  location: string,
  preferredSourceLabel?: string,
): Promise<{ ok: boolean; status: number; jobs: RawJobForMatching[] }> {
  const params = new URLSearchParams({
    engine: 'google_jobs',
    q,
    api_key: apiKey,
  })
  if (location.trim()) params.set('location', location.trim())

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    return { ok: false, status: response.status, jobs: [] }
  }
  const data = (await response.json()) as { jobs_results?: SerpApiJob[] }
  const rows = Array.isArray(data.jobs_results) ? data.jobs_results : []
  const jobs = rows.map((job, index): RawJobForMatching => {
    const applyOptions = Array.isArray(job.apply_options) ? job.apply_options : []
    const linkedInOption = applyOptions.find(
      (opt) =>
        typeof opt.link === 'string' &&
        opt.link.startsWith('http') &&
        (/linkedin\.com/i.test(opt.link) || /linkedin/i.test(opt.title || '')),
    )?.link
    const indeedOption = applyOptions.find(
      (opt) =>
        typeof opt.link === 'string' &&
        opt.link.startsWith('http') &&
        (/indeed\.com/i.test(opt.link) || /indeed/i.test(opt.title || '')),
    )?.link
    const defaultApplyLink = applyOptions.find(
      (opt) => typeof opt.link === 'string' && opt.link.startsWith('http'),
    )?.link
    const shareLink = typeof job.share_link === 'string' && job.share_link.startsWith('http')
      ? job.share_link
      : undefined

    const preferredLink =
      preferredSourceLabel === 'LinkedIn'
        ? linkedInOption
        : preferredSourceLabel === 'Indeed'
          ? indeedOption
          : undefined

    const companyName = (job.company_name || 'Company not listed').trim().slice(0, 160)
    const logoCandidates = buildCompanyLogoCandidates({
      company: companyName,
      primaryLogo: job.thumbnail,
      applyUrls: [
        ...applyOptions.map((opt) => opt.link),
        shareLink,
      ],
    })

    return {
      id: job.job_id || `${job.company_name || 'job'}-${index}-${job.title || q}`,
      title: sanitizeJobTitle(job.title || 'Software Engineer', companyName),
      company: companyName,
      location: (job.location || location || 'United States').trim().slice(0, 160),
      description: (job.description || '').trim().slice(0, 4000),
      posted: (job.detected_extensions?.posted_at || 'Recently posted').trim().slice(0, 80),
      scheduleType: (job.detected_extensions?.schedule_type || '').trim().slice(0, 80),
      salary: (job.detected_extensions?.salary || '').trim().slice(0, 120),
      source: detectBoardFromLinks(job.via, applyOptions, shareLink, preferredSourceLabel),
      logo: logoCandidates[0] ?? null,
      applyUrl: preferredLink || defaultApplyLink || shareLink || null,
    }
  })
  return { ok: true, status: response.status, jobs }
}

async function querySerpApiIndeedOnce(
  apiKey: string,
  q: string,
  location: string,
  workStyle?: string,
): Promise<RawJobForMatching[]> {
  try {
    const params = new URLSearchParams({
      engine: 'indeed_jobs',
      q,
      api_key: apiKey,
    })
    const cleanLocation = location.trim()
    const effectiveLocation =
      workStyle === 'Remote' && (!cleanLocation || /^united states$/i.test(cleanLocation))
        ? 'Remote'
        : cleanLocation
    if (effectiveLocation) {
      params.set('l', effectiveLocation)
    }

    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(25_000),
    })

    if (response.ok) {
      const data = (await response.json()) as {
        jobs_results?: SerpApiIndeedJob[]
        organic_results?: SerpApiIndeedJob[]
      }
      const rows = Array.isArray(data.jobs_results)
        ? data.jobs_results
        : Array.isArray(data.organic_results)
          ? data.organic_results
          : []

      if (rows.length > 0) {
        return rows.map((job, index): RawJobForMatching => {
          const companyName = (job.company_name || job.company || 'Company not listed')
            .trim()
            .slice(0, 160)
          const applyUrl =
            [job.apply_link, job.link, job.job_link].find(
              (link) => typeof link === 'string' && link.startsWith('http'),
            ) || null
          const logoCandidates = buildCompanyLogoCandidates({
            company: companyName,
            primaryLogo: job.thumbnail || job.company_logo,
            applyUrls: [applyUrl],
          })

          return {
            id: job.job_id || job.id || `indeed-${index}-${companyName}-${job.title || q}`,
            title: sanitizeJobTitle(job.title || 'Software Engineer', companyName),
            company: companyName,
            location: (job.location || effectiveLocation || 'United States').trim().slice(0, 160),
            description: (job.description || job.snippet || '').trim().slice(0, 4000),
            posted: (
              job.posted_at ||
              job.date ||
              job.detected_extensions?.posted_at ||
              'Recently posted'
            )
              .trim()
              .slice(0, 80),
            scheduleType: (
              job.job_type ||
              (Array.isArray(job.job_types) ? job.job_types[0] : '') ||
              job.detected_extensions?.schedule_type ||
              ''
            )
              .trim()
              .slice(0, 80),
            salary:
              formatIndeedSalary(job.salary) ||
              (job.detected_extensions?.salary || '').trim().slice(0, 120),
            source: 'Indeed',
            logo: logoCandidates[0] ?? null,
            applyUrl,
          }
        })
      }
    }
  } catch (error) {
    console.warn('SerpApi indeed_jobs lookup failed; falling back to Google Jobs Indeed query', error)
  }

  try {
    let fallback = await queryGoogleJobsOnce(apiKey, `${q} Indeed`, location, 'Indeed')
    if ((!fallback.ok && fallback.status === 400) || (fallback.ok && fallback.jobs.length === 0 && location.trim())) {
      fallback = await queryGoogleJobsOnce(apiKey, `${q} Indeed`, '', 'Indeed')
    }
    return fallback.ok ? fallback.jobs : []
  } catch {
    return []
  }
}

async function queryRemotiveJobs(baseQuery: string, workStyle?: string): Promise<RawJobForMatching[]> {
  if (workStyle === 'On-site') return []
  try {
    const searchTerm = baseQuery.replace(/\bremote\b/gi, '').trim() || 'software engineer'
    const response = await fetch(
      `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(searchTerm)}&limit=10`,
      {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!response.ok) return []
    const data = (await response.json()) as { jobs?: RemotiveJob[] }
    const rows = Array.isArray(data.jobs) ? data.jobs : []
    return rows.map((job, index): RawJobForMatching => {
      const companyName = (job.company_name || 'Company not listed').trim().slice(0, 160)
      const applyUrl = typeof job.url === 'string' && job.url.startsWith('http') ? job.url : null
      const logoCandidates = buildCompanyLogoCandidates({
        company: companyName,
        primaryLogo: job.company_logo,
        applyUrls: [applyUrl],
      })
      return {
        id: `remotive-${job.id ?? index}`,
        title: sanitizeJobTitle(job.title || 'Software Engineer', companyName),
        company: companyName,
        location: (job.candidate_required_location || 'Remote').trim().slice(0, 160),
        description: stripHtmlTags(job.description || '').slice(0, 4000),
        posted: formatRelativeDate(job.publication_date),
        scheduleType: (job.job_type || 'Full-time').replace(/_/g, ' ').trim().slice(0, 80),
        salary: (job.salary || '').trim().slice(0, 120),
        source: 'Remotive',
        logo: logoCandidates[0] ?? null,
        applyUrl,
      }
    })
  } catch {
    return []
  }
}

async function queryJSearchJobs(
  q: string,
  location: string,
  workStyle?: string,
): Promise<RawJobForMatching[]> {
  const rapidApiKey = process.env.RAPIDAPI_KEY?.trim()
  if (!rapidApiKey) return []
  try {
    const remotePrefix = workStyle === 'Remote' ? '&remote_jobs_only=true' : ''
    const queryWithLocation = `${q} in ${location.trim() || 'United States'}`
    const response = await fetch(
      `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(queryWithLocation)}&num_pages=1${remotePrefix}`,
      {
        headers: {
          Accept: 'application/json',
          'X-RapidAPI-Key': rapidApiKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    )
    if (!response.ok) return []
    const payload = (await response.json()) as { data?: JSearchJob[] }
    const rows = Array.isArray(payload.data) ? payload.data : []
    return rows.map((job, index): RawJobForMatching => {
      const companyName = (job.employer_name || 'Company not listed').trim().slice(0, 160)
      const applyUrl =
        [job.job_apply_link, job.job_google_link].find(
          (link) => typeof link === 'string' && link.startsWith('http'),
        ) || null
      const logoCandidates = buildCompanyLogoCandidates({
        company: companyName,
        primaryLogo: job.employer_logo,
        applyUrls: [applyUrl],
      })
      const locParts = [job.job_city, job.job_state, job.job_country].filter(Boolean)
      const salaryText =
        job.job_min_salary && job.job_max_salary
          ? `$${Math.round(job.job_min_salary).toLocaleString('en-US')} - $${Math.round(job.job_max_salary).toLocaleString('en-US')}${job.job_salary_period ? `/${job.job_salary_period.toLowerCase()}` : ''}`
          : ''
      return {
        id: job.job_id || `jsearch-${index}-${companyName}`,
        title: sanitizeJobTitle(job.job_title || 'Software Engineer', companyName),
        company: companyName,
        location: (
          locParts.length > 0
            ? locParts.join(', ')
            : job.job_is_remote
              ? 'Remote'
              : location || 'United States'
        ).slice(0, 160),
        description: (job.job_description || '').trim().slice(0, 4000),
        posted: formatRelativeDate(job.job_posted_at_timestamp),
        scheduleType: (job.job_employment_type || '').trim().slice(0, 80),
        salary: salaryText.slice(0, 120),
        source: normalizeSourceLabel(job.job_publisher, 'JSearch'),
        logo: logoCandidates[0] ?? null,
        applyUrl,
      }
    })
  } catch {
    return []
  }
}

function richnessScore(job: RawJobForMatching): number {
  return (
    Math.min(2000, job.description.length) +
    (job.salary ? 400 : 0) +
    (job.logo ? 250 : 0) +
    (job.applyUrl ? 150 : 0) +
    (/linkedin|indeed/i.test(job.source) ? 100 : 0)
  )
}

async function fetchLiveJobsForProfile(profile: OnboardingAnswers): Promise<RawJobForMatching[]> {
  const apiKey = process.env.SERPAPI_KEY
  if (!apiKey) {
    throw new Error('Live job matching requires SERPAPI_KEY in server environment variables.')
  }

  const baseQuery = buildSearchQueries(profile)[0]
  const location = profile.location?.trim() || 'United States'

  const runGoogleWithFallback = async (query: string, preferredSourceLabel?: string) => {
    let attempt = await queryGoogleJobsOnce(apiKey, query, location, preferredSourceLabel)
    if ((!attempt.ok && attempt.status === 400) || (attempt.ok && attempt.jobs.length === 0 && location.trim())) {
      attempt = await queryGoogleJobsOnce(apiKey, query, '', preferredSourceLabel)
    }
    if (!attempt.ok) {
      throw new Error(`SerpApi returned ${attempt.status} for "${query}".`)
    }
    return attempt.jobs
  }

  const outcomes = await Promise.allSettled([
    runGoogleWithFallback(baseQuery),
    runGoogleWithFallback(`${baseQuery} LinkedIn`, 'LinkedIn'),
    querySerpApiIndeedOnce(apiKey, baseQuery, location, profile.workStyle),
    queryRemotiveJobs(baseQuery, profile.workStyle),
    queryJSearchJobs(baseQuery, location, profile.workStyle),
  ])

  const dedupedByKey = new Map<string, RawJobForMatching>()
  const seenIds = new Set<string>()

  for (const outcome of outcomes) {
    if (outcome.status !== 'fulfilled') continue
    for (const job of outcome.value) {
      if (seenIds.has(job.id)) continue
      seenIds.add(job.id)
      const dedupeKey = `${job.title.toLowerCase()}::${job.company.toLowerCase()}`
      const existing = dedupedByKey.get(dedupeKey)
      if (!existing || richnessScore(job) > richnessScore(existing)) {
        dedupedByKey.set(dedupeKey, job)
      }
    }
  }

  const jobs = Array.from(dedupedByKey.values())

  if (jobs.length === 0) {
    const rejected = outcomes.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (rejected) {
      throw new Error(rejected.reason instanceof Error ? rejected.reason.message : 'Could not fetch live job postings.')
    }
  }

  return jobs.slice(0, 24)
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
        jobIds.slice(0, 24).map(async (jobId) => {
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
        const sources = Array.from(
          new Set(target.cachedJobs.map((j) => normalizeSourceLabel(j.source)).filter(Boolean)),
        )
        return Response.json(
          {
            roles: target.cachedJobs,
            scrapedAt: target.lastScrapedAt,
            cached: true,
            sources,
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
    const rawJobs = await fetchLiveJobsForProfile(profile)
    const priorSightings = await trackAndReadPriorSightings(rawJobs.map((j) => j.id))
    const roles = scoreMatchedRoles(rawJobs, profile, priorSightings)
    const scrapedAt = new Date().toISOString()
    const sources = Array.from(
      new Set(roles.map((role) => normalizeSourceLabel(role.source)).filter(Boolean)),
    )

    if (account && profileId) {
      await updateProfileSettings(account.id, profileId, {
        cachedJobs: roles,
        lastScrapedAt: scrapedAt,
      })
    }

    return Response.json(
      { roles, scrapedAt, cached: false, sources },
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
