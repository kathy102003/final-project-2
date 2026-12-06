import { NextRequest } from 'next/server'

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

function clean(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

export async function POST(request: NextRequest) {
  let input: unknown

  try {
    input = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const body = typeof input === 'object' && input !== null ? input as Record<string, unknown> : {}
  const query = clean(body.query, 120)
  const location = clean(body.location, 100)

  if (!query) {
    return Response.json({ error: 'Enter a job title or keyword to search.' }, { status: 400 })
  }

  const apiKey = process.env.SERPAPI_KEY
  if (!apiKey) {
    return Response.json({ error: 'Live job search is not configured yet. Add SERPAPI_KEY to the server environment.' }, { status: 503 })
  }

  const params = new URLSearchParams({ engine: 'google_jobs', q: query, api_key: apiKey })
  if (location) params.set('location', location)

  try {
    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })

    const data: unknown = await response.json()
    if (!response.ok) {
      console.error('SerpApi job search failed', { status: response.status })
      return Response.json({ error: 'The live job provider could not complete the search. Please try again later.' }, { status: 502 })
    }

    const result = data as { jobs_results?: SerpApiJob[]; error?: string }
    const jobs = (Array.isArray(result.jobs_results) ? result.jobs_results : []).map((job, index) => {
      const applyLink = job.apply_options?.find((option) => typeof option.link === 'string' && option.link.startsWith('http'))?.link
      const shareLink = typeof job.share_link === 'string' && job.share_link.startsWith('http') ? job.share_link : undefined

      return {
        id: job.job_id || `${job.company_name || 'job'}-${index}-${job.title || query}`,
        title: clean(job.title, 180) || 'Untitled role',
        company: clean(job.company_name, 160) || 'Company not listed',
        location: clean(job.location, 160) || 'Location not listed',
        description: clean(job.description, 1200),
        posted: clean(job.detected_extensions?.posted_at, 80) || 'Posting date not provided',
        scheduleType: clean(job.detected_extensions?.schedule_type, 80),
        salary: clean(job.detected_extensions?.salary, 120),
        source: clean(job.via, 120) || 'Google Jobs via SerpApi',
        logo: typeof job.thumbnail === 'string' && job.thumbnail.startsWith('https') ? job.thumbnail : null,
        applyUrl: applyLink || shareLink || null,
      }
    }).filter((job) => job.title && job.company)

    return Response.json({ jobs, source: 'Google Jobs via SerpApi', fetchedAt: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('Unable to reach SerpApi', error)
    return Response.json({ error: 'Could not reach the live job provider. Please try again.' }, { status: 502 })
  }
}
