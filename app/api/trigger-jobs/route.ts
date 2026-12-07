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

// Normalize common province/state names so a search for "Calgary, Alberta"
// can match provider results formatted as "Calgary, AB" without broadening
// the search to other regions.
const regionAliases: Record<string, string> = {
  alberta: 'ab', 'british columbia': 'bc', manitoba: 'mb', 'new brunswick': 'nb',
  'newfoundland and labrador': 'nl', 'newfoundland & labrador': 'nl',
  'northwest territories': 'nt', 'nova scotia': 'ns', nunavut: 'nu', ontario: 'on',
  'prince edward island': 'pe', quebec: 'qc', saskatchewan: 'sk', yukon: 'yt',
  'new south wales': 'nsw', victoria: 'vic', queensland: 'qld',
  'south australia': 'sa', 'western australia': 'wa', tasmania: 'tas',
  'northern territory': 'nt', 'district of columbia': 'dc',
  alabama: 'al', alaska: 'ak', arizona: 'az', arkansas: 'ar', california: 'ca',
  colorado: 'co', connecticut: 'ct', delaware: 'de', florida: 'fl', georgia: 'ga',
  hawaii: 'hi', idaho: 'id', illinois: 'il', indiana: 'in', iowa: 'ia', kansas: 'ks',
  kentucky: 'ky', louisiana: 'la', maine: 'me', maryland: 'md', massachusetts: 'ma',
  michigan: 'mi', minnesota: 'mn', mississippi: 'ms', missouri: 'mo', montana: 'mt',
  nebraska: 'ne', nevada: 'nv', 'new hampshire': 'nh', 'new jersey': 'nj',
  'new mexico': 'nm', 'new york': 'ny', 'north carolina': 'nc', 'north dakota': 'nd',
  ohio: 'oh', oklahoma: 'ok', oregon: 'or', pennsylvania: 'pa', 'rhode island': 'ri',
  'south carolina': 'sc', 'south dakota': 'sd', tennessee: 'tn', texas: 'tx', utah: 'ut',
  vermont: 'vt', virginia: 'va', washington: 'wa', 'west virginia': 'wv',
  wisconsin: 'wi', wyoming: 'wy',
}

function normalizeLocation(value: string) {
  let normalized = value.toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, ' ').trim()
  for (const [fullName, abbreviation] of Object.entries(regionAliases)) {
    normalized = normalized.replace(new RegExp(`(^| )${fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?= |$)`, 'g'), `$1${abbreviation}`)
  }
  return normalized.replace(/\s+/g, ' ')
}

function matchesRequestedLocation(jobLocation: string, requestedLocation: string) {
  if (!requestedLocation) return true
  const requested = normalizeLocation(requestedLocation)
  const actual = normalizeLocation(jobLocation)
  if (!requested || !actual) return false

  // Every comma-separated part is a constraint. This avoids returning a job
  // in a different province/state when the user specified a city and region.
  const parts = requestedLocation.split(',').map(normalizeLocation).filter(Boolean)
  return parts.every((part) => new RegExp(`(^| )${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`).test(actual))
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
    const seen = new Set<string>()
    const jobs = (Array.isArray(result.jobs_results) ? result.jobs_results : []).flatMap((job, index) => {
      const title = clean(job.title, 180) || 'Untitled role'
      const company = clean(job.company_name, 160) || 'Company not listed'
      const jobLocation = clean(job.location, 160) || 'Location not listed'
      if (location && !matchesRequestedLocation(jobLocation, location)) return []

      const applyLink = job.apply_options?.find((option) => typeof option.link === 'string' && option.link.startsWith('https'))?.link
      const shareLink = typeof job.share_link === 'string' && job.share_link.startsWith('https') ? job.share_link : undefined
      const applyUrl = applyLink || shareLink || null
      const duplicateKey = [title, company, jobLocation, applyUrl || ''].join('|').toLowerCase()
      if (seen.has(duplicateKey)) return []
      seen.add(duplicateKey)

      return [{
        id: clean(job.job_id, 240) || `${company}-${index}-${title}`,
        title,
        company,
        location: jobLocation,
        description: clean(job.description, 1200),
        posted: clean(job.detected_extensions?.posted_at, 80) || 'Posting date not provided',
        scheduleType: clean(job.detected_extensions?.schedule_type, 80),
        salary: clean(job.detected_extensions?.salary, 120),
        source: clean(job.via, 120) || 'Google Jobs via SerpApi',
        logo: typeof job.thumbnail === 'string' && job.thumbnail.startsWith('https') ? job.thumbnail : null,
        applyUrl,
      }]
    }).filter((job) => job.title && job.company)

    return Response.json({ jobs, source: 'Google Jobs via SerpApi', fetchedAt: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('Unable to reach SerpApi', error)
    return Response.json({ error: 'Could not reach the live job provider. Please try again.' }, { status: 502 })
  }
}
