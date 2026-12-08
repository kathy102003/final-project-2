export type RawMarketJob = {
  id: string
  title: string
  company: string
  location: string
  description: string
  posted: string
  source: string
  salary: string
  roleCategory: string
}

export type SkillMetric = {
  name: string
  subtitle: string
  count: number
  total: number
  percent: number
  matchedByUser?: boolean
}

export type GhostTierMetric = {
  tier: string
  subtitle: string
  count: number
  ghostProbability: number
}

export type RoleTrackTelemetry = {
  key: string
  label: string
  count: number
  sharePercent: number
  avgGhostRate: number
  medianMatch: number | null
  synthesis: string
  languages: SkillMetric[]
  infrastructure: SkillMetric[]
  ghostByTier: GhostTierMetric[]
}

export type MarketTelemetryPayload = {
  mode: 'market' | 'personalized'
  scrapedAt: string
  windowLabel: string
  totalRoles: number
  avgGhostRate: number
  medianMatch: number | null
  roles: RoleTrackTelemetry[]
  overall: RoleTrackTelemetry
  userSkills?: string[]
  targetRoles?: string[]
  cached: boolean
}

type SkillMatcher = {
  name: string
  subtitle: string
  pattern: RegExp
  aliases: string[]
}

const LANGUAGE_MATCHERS: SkillMatcher[] = [
  {
    name: 'Python (AsyncIO / FastAPI / Data)',
    subtitle: 'Backend APIs, automation & ML data pipelines',
    pattern: /\b(python|fastapi|django|flask|pytorch|pandas)\b/i,
    aliases: ['python', 'fastapi', 'django', 'flask', 'pytorch', 'pandas'],
  },
  {
    name: 'TypeScript / Node.js',
    subtitle: 'Common in full-stack & product engineering tracks',
    pattern: /\b(typescript|node\.?js|next\.?js|react|javascript|express)\b/i,
    aliases: ['typescript', 'nodejs', 'node', 'nextjs', 'react', 'javascript', 'express'],
  },
  {
    name: 'SQL / PostgreSQL Internals',
    subtitle: 'Relational modeling, indexing & query optimization',
    pattern: /\b(sql|postgres|postgresql|mysql|mariadb|sqlite)\b/i,
    aliases: ['sql', 'postgres', 'postgresql', 'mysql'],
  },
  {
    name: 'Go (Golang Microservices & RPC)',
    subtitle: 'High concentration in Infrastructure & Platform tiers',
    pattern: /\b(golang|\bgo\b(?=\s|,|\/|\)|\.|developer|engineer|services|microservices))\b/i,
    aliases: ['go', 'golang'],
  },
  {
    name: 'Java / Kotlin / Spring',
    subtitle: 'Enterprise backend & high-throughput JVM services',
    pattern: /\b(java|kotlin|spring\s*boot|jvm)\b/i,
    aliases: ['java', 'kotlin', 'spring', 'springboot'],
  },
  {
    name: 'Rust / C++',
    subtitle: 'Storage engines, systems tooling & inference planes',
    pattern: /\b(rust|c\+\+|cpp|systems programming)\b/i,
    aliases: ['rust', 'c++', 'cpp'],
  },
  {
    name: 'C# / .NET',
    subtitle: 'Cloud-native enterprise APIs & Azure services',
    pattern: /\b(c#|\.net|dotnet|asp\.net)\b/i,
    aliases: ['c#', 'dotnet', '.net'],
  },
]

const INFRA_MATCHERS: SkillMatcher[] = [
  {
    name: 'Cloud Platforms (AWS / GCP / Azure)',
    subtitle: 'Required baseline across Series B+ & Public tech',
    pattern: /\b(aws|amazon web services|gcp|google cloud|azure)\b/i,
    aliases: ['aws', 'gcp', 'azure', 'google cloud'],
  },
  {
    name: 'Docker & Kubernetes Orchestration',
    subtitle: 'Container orchestration & production deployment',
    pattern: /\b(docker|kubernetes|k8s|helm|containers?)\b/i,
    aliases: ['docker', 'kubernetes', 'k8s'],
  },
  {
    name: 'CI/CD & Infrastructure as Code',
    subtitle: 'Automated pipelines, Terraform & release hygiene',
    pattern: /\b(ci\/cd|terraform|github actions|jenkins|gitlab ci|ansible|iac)\b/i,
    aliases: ['ci/cd', 'cicd', 'terraform', 'github actions', 'ansible'],
  },
  {
    name: 'Distributed Caching (Redis / Memcached)',
    subtitle: 'Paired with rate-limiting & low-latency session state',
    pattern: /\b(redis|memcached|caching|elasticache)\b/i,
    aliases: ['redis', 'memcached', 'caching'],
  },
  {
    name: 'Event Streaming (Kafka / RabbitMQ / SQS)',
    subtitle: 'Core signal for asynchronous pipeline depth',
    pattern: /\b(kafka|rabbitmq|sqs|pubsub|event[- ]driven|kinesis)\b/i,
    aliases: ['kafka', 'rabbitmq', 'sqs', 'pubsub'],
  },
  {
    name: 'API Architecture (REST / GraphQL / gRPC)',
    subtitle: 'Service contracts & internal mesh communication',
    pattern: /\b(grpc|protobuf|graphql|rest\s*api|microservices)\b/i,
    aliases: ['grpc', 'graphql', 'rest', 'microservices'],
  },
  {
    name: 'Observability & Distributed Tracing',
    subtitle: 'Key differentiator for senior & platform roles',
    pattern: /\b(opentelemetry|datadog|prometheus|grafana|observability|tracing)\b/i,
    aliases: ['opentelemetry', 'datadog', 'prometheus', 'grafana'],
  },
]

const ROLE_LABELS: Record<string, string> = {
  backend: 'Backend & Distributed Systems',
  fullstack: 'Full-Stack Engineering',
  frontend: 'Frontend & UI Systems',
  aiml: 'AI / ML & Data Engineering',
  devops: 'Cloud, DevOps & Platform',
}

type SerpApiJob = {
  job_id?: string
  title?: string
  company_name?: string
  location?: string
  description?: string
  via?: string
  detected_extensions?: {
    posted_at?: string
    salary?: string
  }
}

function normalizeToken(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#.]/g, '')
}

function userHasMatcher(normalizedUserSkills: Set<string>, matcher: SkillMatcher) {
  if (normalizedUserSkills.size === 0) return false
  return matcher.aliases.some((alias) => normalizedUserSkills.has(normalizeToken(alias)))
}

export function classifyRoleTrack(job: { title: string; description: string }, fallbackKey = 'backend'): string {
  const text = `${job.title} ${job.description.slice(0, 400)}`.toLowerCase()
  if (/\b(machine learning|ml engineer|ai engineer|data engineer|llm|pytorch|deep learning|data scientist)\b/.test(text)) {
    return 'aiml'
  }
  if (/\b(devops|sre|site reliability|platform engineer|cloud engineer|infrastructure|kubernetes)\b/.test(text)) {
    return 'devops'
  }
  if (/\b(full[- ]stack|fullstack)\b/.test(text)) {
    return 'fullstack'
  }
  if (/\b(front[- ]end|frontend|ui engineer|react developer|design engineer)\b/.test(text)) {
    return 'frontend'
  }
  if (/\b(back[- ]end|backend|distributed systems|api engineer|systems engineer)\b/.test(text)) {
    return 'backend'
  }
  return ROLE_LABELS[fallbackKey] ? fallbackKey : 'backend'
}

export function estimateGhostRisk(job: Pick<RawMarketJob, 'posted' | 'company' | 'source' | 'salary' | 'description'>): number {
  let score = 12
  const posted = job.posted.toLowerCase()
  const agencyHaystack = `${job.company} ${job.source}`.toLowerCase()

  const daysMatch = posted.match(/(\d+)\s*\+?\s*day/)
  if (daysMatch) {
    const days = Number(daysMatch[1])
    if (days >= 30) score += 42
    else if (days >= 20) score += 24
    else if (days >= 14) score += 14
  } else if (posted.includes('month')) {
    score += 42
  } else if (posted.includes('not provided') || !posted.trim()) {
    score += 18
  }

  if (/\b(staffing|recruiting|talent|solutions|tek|cybercoders|robert half|randstad|dice|lensa|jobot)\b/.test(agencyHaystack)) {
    score += 30
  }
  if (!job.salary.trim()) {
    score += 6
  }
  if (job.description.trim().length < 220) {
    score += 12
  }

  return Math.max(5, Math.min(95, score))
}

function classifyOrgTier(job: Pick<RawMarketJob, 'company' | 'source'>): { tier: string; subtitle: string } {
  const company = job.company.toLowerCase()
  const source = job.source.toLowerCase()
  if (/\b(staffing|recruiting|talent|solutions|tek|cybercoders|robert half|randstad|jobot)\b/.test(`${company} ${source}`)) {
    return {
      tier: 'Third-Party Staffing & Contingency Agencies',
      subtitle: 'Recruiter-syndicated or multi-client pipeline listings',
    }
  }
  if (/\b(dice|lensa|ziprecruiter|indeed|talent\.com|simplyhired|adzuna|snagajob|jooble)\b/.test(source)) {
    return {
      tier: 'Job Aggregators & Syndicated Boards',
      subtitle: 'Secondary job boards with delayed closure sync',
    }
  }
  if (/\b(linkedin|greenhouse|lever|ashby|workday|careers)\b/.test(source)) {
    return {
      tier: 'Direct Company Career Portals',
      subtitle: 'First-party ATS & direct engineering team requisitions',
    }
  }
  return {
    tier: 'Enterprise & Public Tech Companies',
    subtitle: 'Indexed employer postings & engineering organizations',
  }
}

function computeSkillMetrics(
  jobs: RawMarketJob[],
  matchers: SkillMatcher[],
  normalizedUserSkills: Set<string>,
  limit: number,
): SkillMetric[] {
  const total = jobs.length
  if (total === 0) return []
  const computed = matchers.map((matcher) => {
    const count = jobs.filter((job) => matcher.pattern.test(`${job.title} ${job.description}`)).length
    return {
      name: matcher.name,
      subtitle: matcher.subtitle,
      count,
      total,
      percent: Math.round((count / total) * 100),
      ...(normalizedUserSkills.size > 0 ? { matchedByUser: userHasMatcher(normalizedUserSkills, matcher) } : {}),
    }
  })

  const sorted = computed.sort((a, b) => b.percent - a.percent || b.count - a.count)
  const nonZero = sorted.filter((item) => item.count > 0)
  return (nonZero.length >= 4 ? nonZero : sorted).slice(0, limit)
}

function computeMedian(numbers: number[]): number | null {
  if (numbers.length === 0) return null
  const sorted = [...numbers].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

function computeJobMatchScore(job: RawMarketJob, normalizedUserSkills: Set<string>): number {
  const text = `${job.title} ${job.description}`
  const detected = [...LANGUAGE_MATCHERS, ...INFRA_MATCHERS].filter((matcher) => matcher.pattern.test(text))
  if (detected.length === 0) return 50
  const matched = detected.filter((matcher) => userHasMatcher(normalizedUserSkills, matcher)).length
  return Math.round((matched / detected.length) * 100)
}

function buildTrackTelemetry(params: {
  key: string
  label: string
  jobs: RawMarketJob[]
  totalPoolCount: number
  normalizedUserSkills: Set<string>
  windowLabel: string
}): RoleTrackTelemetry {
  const { key, label, jobs, totalPoolCount, normalizedUserSkills, windowLabel } = params
  const count = jobs.length
  const sharePercent = totalPoolCount > 0 ? Math.round((count / totalPoolCount) * 100) : 0
  const ghostScores = jobs.map((job) => estimateGhostRisk(job))
  const avgGhostRate = count > 0
    ? Math.round(ghostScores.reduce((sum, score) => sum + score, 0) / count)
    : 0

  const medianMatch = normalizedUserSkills.size > 0
    ? computeMedian(jobs.map((job) => computeJobMatchScore(job, normalizedUserSkills)))
    : null

  const languages = computeSkillMetrics(jobs, LANGUAGE_MATCHERS, normalizedUserSkills, 6)
  const infrastructure = computeSkillMetrics(jobs, INFRA_MATCHERS, normalizedUserSkills, 6)

  const tierMap = new Map<string, { subtitle: string; scores: number[] }>()
  for (let i = 0; i < jobs.length; i += 1) {
    const { tier, subtitle } = classifyOrgTier(jobs[i])
    const existing = tierMap.get(tier) || { subtitle, scores: [] }
    existing.scores.push(ghostScores[i])
    tierMap.set(tier, existing)
  }

  const ghostByTier = [...tierMap.entries()]
    .map(([tier, info]) => ({
      tier,
      subtitle: info.subtitle,
      count: info.scores.length,
      ghostProbability: Math.round(info.scores.reduce((sum, s) => sum + s, 0) / info.scores.length),
    }))
    .sort((a, b) => b.ghostProbability - a.ghostProbability)

  const topLang1 = languages[0]
  const topLang2 = languages[1]
  const topInfra1 = infrastructure[0]
  const topInfra2 = infrastructure[1]

  const langPart = topLang1 && topLang2
    ? `${topLang1.percent}% require ${topLang1.name.split(' (')[0]} and ${topLang2.percent}% ask for ${topLang2.name.split(' (')[0]}`
    : topLang1
      ? `${topLang1.percent}% require ${topLang1.name.split(' (')[0]}`
      : 'diverse language requirements'
  const infraPart = topInfra1 && topInfra2
    ? `while ${topInfra1.percent}% specify ${topInfra1.name.split(' (')[0]} and ${topInfra2.percent}% list ${topInfra2.name.split(' (')[0]}.`
    : topInfra1
      ? `while ${topInfra1.percent}% specify ${topInfra1.name.split(' (')[0]}.`
      : 'across active engineering postings.'

  const synthesis = count > 0
    ? `Across ${count} ${label} roles indexed in the ${windowLabel.toLowerCase()}, ${langPart}, ${infraPart}`
    : `No active listings matched ${label} in this snapshot.`

  return {
    key,
    label,
    count,
    sharePercent,
    avgGhostRate,
    medianMatch,
    synthesis,
    languages,
    infrastructure,
    ghostByTier,
  }
}

export function buildMarketTelemetry(
  jobs: RawMarketJob[],
  options: {
    mode: 'market' | 'personalized'
    userSkills?: string[]
    targetRoles?: string[]
    windowLabel?: string
    cached?: boolean
    scrapedAt?: string
  },
): MarketTelemetryPayload {
  const windowLabel = options.windowLabel || 'LAST 24H'
  const normalizedUserSkills = new Set(
    (options.userSkills || []).map(normalizeToken).filter(Boolean),
  )

  const overall = buildTrackTelemetry({
    key: 'overall',
    label: options.mode === 'personalized' ? 'Your Target Tech Tracks' : 'All Tech Roles',
    jobs,
    totalPoolCount: jobs.length,
    normalizedUserSkills,
    windowLabel,
  })

  const buckets = new Map<string, RawMarketJob[]>()
  for (const job of jobs) {
    const trackKey = classifyRoleTrack(job, job.roleCategory)
    const list = buckets.get(trackKey) || []
    list.push(job)
    buckets.set(trackKey, list)
  }

  const roles = [...buckets.entries()]
    .map(([key, bucketJobs]) =>
      buildTrackTelemetry({
        key,
        label: ROLE_LABELS[key] || key,
        jobs: bucketJobs,
        totalPoolCount: jobs.length,
        normalizedUserSkills,
        windowLabel,
      }),
    )
    .filter((track) => track.count > 0)
    .sort((a, b) => b.count - a.count)

  return {
    mode: options.mode,
    scrapedAt: options.scrapedAt || new Date().toISOString(),
    windowLabel,
    totalRoles: overall.count,
    avgGhostRate: overall.avgGhostRate,
    medianMatch: overall.medianMatch,
    roles,
    overall,
    ...(options.userSkills ? { userSkills: options.userSkills } : {}),
    ...(options.targetRoles ? { targetRoles: options.targetRoles } : {}),
    cached: Boolean(options.cached),
  }
}

async function runSerpApiSearch(
  apiKey: string,
  q: string,
  location?: string,
): Promise<{ ok: boolean; status: number; jobs: SerpApiJob[] }> {
  const params = new URLSearchParams({
    engine: 'google_jobs',
    q,
    api_key: apiKey,
  })
  if (location && location.trim()) params.set('location', location.trim())

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    return { ok: false, status: response.status, jobs: [] }
  }
  const data = (await response.json()) as { jobs_results?: SerpApiJob[] }
  return {
    ok: true,
    status: response.status,
    jobs: Array.isArray(data.jobs_results) ? data.jobs_results : [],
  }
}

export async function fetchSerpApiTechJobs(
  queries: Array<{ query: string; categoryKey: string }>,
  location = 'United States',
): Promise<RawMarketJob[]> {
  const apiKey = process.env.SERPAPI_KEY
  if (!apiKey) {
    throw new Error('Live Market Telemetry requires SERPAPI_KEY in server environment variables.')
  }

  const trimmedLocation = location.trim()
  const isVirtualLocation =
    !trimmedLocation || /^(remote|anywhere|worldwide|global)$/i.test(trimmedLocation)

  const results = await Promise.allSettled(
    queries.map(async ({ query, categoryKey }) => {
      let attempt: { ok: boolean; status: number; jobs: SerpApiJob[] }

      if (isVirtualLocation) {
        const remoteQuery =
          /remote/i.test(trimmedLocation) && !/\bremote\b/i.test(query)
            ? `${query} remote`
            : query
        attempt = await runSerpApiSearch(apiKey, remoteQuery)
      } else {
        attempt = await runSerpApiSearch(apiKey, query, trimmedLocation)
        // SerpApi rejects non-canonical strings like "Calgary, Canada" with HTTP 400 on `location`.
        if (!attempt.ok && attempt.status === 400) {
          attempt = await runSerpApiSearch(apiKey, `${query} ${trimmedLocation}`)
        }
        if (!attempt.ok) {
          attempt = await runSerpApiSearch(apiKey, query, 'United States')
        }
      }

      if (!attempt.ok) {
        throw new Error(`SerpApi returned ${attempt.status} for "${query}"`)
      }

      const rawJobs = attempt.jobs
      return rawJobs.map((job, index): RawMarketJob => ({
        id: job.job_id || `${categoryKey}-${index}-${job.company_name || 'co'}-${job.title || 'role'}`,
        title: (job.title || 'Software Engineer').trim().slice(0, 180),
        company: (job.company_name || 'Company not listed').trim().slice(0, 160),
        location: (job.location || trimmedLocation || 'Remote').trim().slice(0, 160),
        description: (job.description || '').trim().slice(0, 3500),
        posted: (job.detected_extensions?.posted_at || 'Posting date not provided').trim().slice(0, 80),
        source: (job.via || 'Google Jobs via SerpApi').trim().slice(0, 120),
        salary: (job.detected_extensions?.salary || '').trim().slice(0, 120),
        roleCategory: categoryKey,
      }))
    }),
  )

  const seen = new Set<string>()
  const merged: RawMarketJob[] = []
  for (const outcome of results) {
    if (outcome.status !== 'fulfilled') continue
    for (const job of outcome.value) {
      const dedupeKey = `${job.title.toLowerCase()}::${job.company.toLowerCase()}`
      if (seen.has(job.id) || seen.has(dedupeKey)) continue
      seen.add(job.id)
      seen.add(dedupeKey)
      merged.push(job)
    }
  }

  if (merged.length === 0) {
    const rejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (rejected) {
      throw new Error(rejected.reason instanceof Error ? rejected.reason.message : 'Could not fetch live tech jobs from SerpApi.')
    }
  }

  return merged
}
