import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { estimateGhostRisk } from '@/lib/market-telemetry'

export type SkillCompatibility = {
  skill: string
  percent: number
  matched: boolean
}

export type CuratedRole = {
  id: string
  title: string
  company: string
  location: string
  posted: string
  salary: string
  scheduleType: string
  source: string
  logo?: string | null
  applyUrl: string | null
  aboutCompany: string
  roleMandate: string
  overallMatch: number
  skillBreakdown: SkillCompatibility[]
  missingCompetencies: string[]
  ghostProbability: number
  ghostSignals: string[]
  verdictLine: string
  isVerifiedActive: boolean
  isAboutToExpire?: boolean
}

export type SavedCalibrationProfile = {
  id: string
  label: string
  answers: OnboardingAnswers
  scrapeIntervalHours: 0 | 24 | 48 | 72
  lastScrapedAt: string | null
  cachedJobs: CuratedRole[]
  savedJobIds: string[]
  isActive: boolean
  updatedAt: string
}

export type RawJobForMatching = {
  id: string
  title: string
  company: string
  location: string
  description: string
  posted: string
  scheduleType: string
  salary: string
  source: string
  logo?: string | null
  applyUrl: string | null
}

type CompetencyDef = {
  label: string
  shortName: string
  pattern: RegExp
  aliases: string[]
  related?: string[]
}

const COMPETENCY_DICTIONARY: CompetencyDef[] = [
  { label: 'Go / Python Services', shortName: 'Go / Python', pattern: /\b(python|golang|\bgo\b(?=\s|,|\/|\)|\.|developer|engineer|services)|fastapi|django|flask)\b/i, aliases: ['python', 'go', 'golang', 'fastapi', 'django', 'flask'], related: ['backend', 'java', 'node', 'nodejs', 'rust'] },
  { label: 'TypeScript & Modern React', shortName: 'TypeScript / React', pattern: /\b(typescript|react|next\.?js|tsx|jsx)\b/i, aliases: ['typescript', 'react', 'nextjs', 'next.js'], related: ['javascript', 'frontend', 'vue', 'angular', 'node'] },
  { label: 'JavaScript & Web Runtime', shortName: 'JavaScript', pattern: /\b(javascript|ecmascript|es6|html|css|tailwind)\b/i, aliases: ['javascript', 'html', 'css', 'tailwind'], related: ['typescript', 'react', 'frontend'] },
  { label: 'Next.js & Full-Stack Web', shortName: 'Next.js', pattern: /\b(next\.?js|app router|server components|ssr|vercel)\b/i, aliases: ['nextjs', 'next.js', 'full-stack', 'fullstack'], related: ['react', 'typescript', 'nodejs'] },
  { label: 'Node.js & Express APIs', shortName: 'Node.js', pattern: /\b(node\.?js|express|nestjs|fastify)\b/i, aliases: ['nodejs', 'node.js', 'node', 'express', 'nestjs'], related: ['typescript', 'javascript', 'backend'] },
  { label: 'PostgreSQL & SQL Internals', shortName: 'PostgreSQL / SQL', pattern: /\b(postgres|postgresql|sql|mysql|mariadb|sqlite|relational database)\b/i, aliases: ['postgresql', 'postgres', 'sql', 'mysql', 'sqlite'], related: ['databases', 'prisma', 'drizzle', 'mongodb'] },
  { label: 'Distributed Queues & Kafka', shortName: 'Kafka / Queues', pattern: /\b(kafka|rabbitmq|sqs|celery|pubsub|event[- ]driven|message queue)\b/i, aliases: ['kafka', 'rabbitmq', 'sqs', 'pubsub'], related: ['redis', 'microservices', 'distributed systems'] },
  { label: 'Redis & Distributed Caching', shortName: 'Redis', pattern: /\b(redis|memcached|elasticache|caching)\b/i, aliases: ['redis', 'memcached'], related: ['postgresql', 'kafka', 'backend'] },
  { label: 'Docker & Kubernetes (K8s)', shortName: 'Kubernetes / Docker', pattern: /\b(kubernetes|k8s|docker|helm|containerization|containers)\b/i, aliases: ['kubernetes', 'k8s', 'docker', 'helm'], related: ['aws', 'gcp', 'terraform', 'devops'] },
  { label: 'AWS / Cloud Infrastructure', shortName: 'AWS / Cloud', pattern: /\b(aws|amazon web services|gcp|google cloud|azure|ec2|s3|lambda)\b/i, aliases: ['aws', 'gcp', 'azure', 'google cloud'], related: ['docker', 'kubernetes', 'terraform'] },
  { label: 'Terraform & CI/CD Pipelines', shortName: 'Terraform / CI/CD', pattern: /\b(terraform|ci\/cd|github actions|jenkins|gitlab ci|ansible|iac)\b/i, aliases: ['terraform', 'cicd', 'ci/cd', 'github actions', 'ansible'], related: ['aws', 'docker', 'kubernetes'] },
  { label: 'GraphQL / gRPC / REST APIs', shortName: 'API Design', pattern: /\b(grpc|protobuf|graphql|rest\s*api|openapi|swagger)\b/i, aliases: ['grpc', 'graphql', 'rest', 'protobuf'], related: ['typescript', 'python', 'go', 'nodejs'] },
  { label: 'Java & Spring Boot', shortName: 'Java / Spring', pattern: /\b(java|spring\s*boot|spring|jvm|maven|gradle)\b/i, aliases: ['java', 'spring', 'springboot'], related: ['kotlin', 'sql', 'microservices'] },
  { label: 'C++ / Rust Systems', shortName: 'C++ / Rust', pattern: /\b(rust|c\+\+|cpp|embedded|low[- ]latency|memory safety)\b/i, aliases: ['rust', 'c++', 'cpp', 'c'], related: ['linux', 'systems', 'go'] },
  { label: 'C# / .NET Core', shortName: 'C# / .NET', pattern: /\b(c#|\.net|dotnet|asp\.net)\b/i, aliases: ['c#', '.net', 'dotnet'], related: ['azure', 'sql', 'backend'] },
  { label: 'PyTorch & ML Systems', shortName: 'PyTorch / ML', pattern: /\b(pytorch|tensorflow|machine learning|deep learning|llm|rag|scikit)\b/i, aliases: ['pytorch', 'tensorflow', 'machine learning', 'ml', 'ai', 'llm'], related: ['python', 'data', 'pandas'] },
  { label: 'Data Pipelines & Spark', shortName: 'Spark / ETL', pattern: /\b(spark|airflow|dbt|snowflake|bigquery|etl|data pipeline)\b/i, aliases: ['spark', 'airflow', 'dbt', 'snowflake', 'bigquery'], related: ['python', 'sql', 'kafka'] },
  { label: 'MongoDB & NoSQL Stores', shortName: 'MongoDB / NoSQL', pattern: /\b(mongodb|dynamodb|cassandra|nosql|firestore)\b/i, aliases: ['mongodb', 'dynamodb', 'cassandra', 'nosql'], related: ['postgresql', 'redis', 'nodejs'] },
  { label: 'Observability & Tracing', shortName: 'OpenTelemetry', pattern: /\b(opentelemetry|datadog|prometheus|grafana|observability|distributed tracing)\b/i, aliases: ['opentelemetry', 'datadog', 'prometheus', 'grafana'], related: ['kubernetes', 'aws', 'devops'] },
  { label: 'Automated Testing & Quality', shortName: 'Testing / QA', pattern: /\b(jest|vitest|playwright|cypress|pytest|unit test|integration test|tdd)\b/i, aliases: ['jest', 'vitest', 'playwright', 'cypress', 'pytest'], related: ['typescript', 'python', 'ci/cd'] },
  { label: 'Linux & Networking Internals', shortName: 'Linux / Networking', pattern: /\b(linux|unix|tcp\/ip|http|dns|load balanc|nginx)\b/i, aliases: ['linux', 'networking', 'nginx'], related: ['docker', 'aws', 'devops'] },
  { label: 'Design Systems & Accessibility', shortName: 'Accessibility / UI', pattern: /\b(accessibility|wcag|a11y|design system|figma|ui components)\b/i, aliases: ['accessibility', 'figma', 'design systems', 'ui'], related: ['react', 'css', 'typescript'] },
  { label: 'Ruby / Rails Services', shortName: 'Ruby / Rails', pattern: /\b(ruby|rails|ruby on rails|sorbet)\b/i, aliases: ['ruby', 'rails', 'sorbet'], related: ['postgresql', 'redis', 'backend'] },
  { label: 'Swift / Kotlin Mobile', shortName: 'iOS / Android', pattern: /\b(swift|swiftui|ios|kotlin|android|react native|flutter)\b/i, aliases: ['swift', 'ios', 'kotlin', 'android', 'react native', 'flutter'], related: ['typescript', 'mobile'] },
  { label: 'Security & Auth Protocols', shortName: 'Auth / Security', pattern: /\b(oauth|oidc|jwt|sso|rbac|security|encryption|tls)\b/i, aliases: ['oauth', 'jwt', 'security', 'rbac'], related: ['backend', 'linux', 'aws'] },
]

function normalizeToken(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#.]/g, '')
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripTrailingTitleNoise(input: string) {
  let current = input
  let previous = ''
  while (current !== previous) {
    previous = current
    current = current
      .replace(
        /\s*[,|·•–—-]?\s*\b(?:posted\s+)?(?:\d+\+?\s*(?:minute|min|hour|hr|day|week|month)s?\s*ago|just\s+posted|today|yesterday|active\s+\d+\+?\s*\w+\s*ago|urgently\s+hiring|easy\s+apply|apply\s+now)\s*$/i,
        '',
      )
      .replace(/\s*[|–—-]\s*(?:linkedin|indeed|glassdoor|ziprecruiter|google\s+jobs|remotive|jobs?)\s*$/i, '')
      .trim()
  }
  return current
}

export function sanitizeJobTitle(rawTitle: string, companyName?: string): string {
  const firstLine = (rawTitle || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .find(Boolean) || ''

  if (!firstLine) return 'Software Engineer'

  let title = firstLine

  const openerMatch = title.match(
    /(?:[,;:\-–—|·•\s]+)\b(?:who we are|about us|about the role|about the company|job description|position summary|role summary|what you['’]?ll do|the opportunity|join our team|we are looking for|we['’]?re hiring|company overview)\b[\s\S]*$/i,
  )
  if (openerMatch && typeof openerMatch.index === 'number' && openerMatch.index >= 8) {
    title = title.slice(0, openerMatch.index).trim()
  }

  title = stripTrailingTitleNoise(title)

  if (companyName && companyName.trim()) {
    const trimmedCompany = companyName.trim()
    const baseCompany = trimmedCompany
      .replace(/,?\s*(?:inc\.?|llc\.?|ltd\.?|corp\.?|corporation|co\.?|company|plc|gmbh|group|holdings)\s*$/i, '')
      .trim()

    const variants = Array.from(new Set([trimmedCompany, baseCompany])).filter((v) => v.length >= 3)
    for (const variant of variants) {
      const pattern = new RegExp(`(?:\\s*[,|·•–—-]|\\s+at)\\s*${escapeRegExp(variant)}(?:\\b[\\s\\S]*)$`, 'i')
      const match = title.match(pattern)
      if (match && typeof match.index === 'number' && match.index >= 10) {
        title = title.slice(0, match.index).trim()
        break
      }
    }
  }

  title = stripTrailingTitleNoise(title)
    .replace(/[,\-–—|:;·•\s]+$/, '')
    .trim()

  if (title.length < 3) {
    title = firstLine
  }

  if (title.length > 110) {
    const truncated = title.slice(0, 110)
    const lastSpace = truncated.lastIndexOf(' ')
    title = (lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated).trim()
  }

  return title
}

function stableHash(input: string) {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 280)
}

function extractCompanyAndMandate(job: RawJobForMatching): { aboutCompany: string; roleMandate: string } {
  const sentences = splitSentences(job.description)
  const companyHint = sentences.find((s) =>
    /\b(we are|our team|our mission|platform|company|builds?|leading|helps?|trusted by|at\s+[A-Z])\b/i.test(s),
  )
  const mandateSentences = sentences.filter((s) =>
    s !== companyHint &&
    /\b(build|design|architect|develop|own|lead|scale|implement|collaborate|deliver|maintain|optimize|engineer)\b/i.test(s),
  )

  const aboutCompany = companyHint
    || `${job.company} is hiring for ${job.title}${job.location ? ` (${job.location})` : ''}.`

  const roleMandate = mandateSentences.slice(0, 2).join(' ')
    || sentences.slice(0, 2).join(' ')
    || `Design, implement, and ship production features for the ${job.title} team at ${job.company}.`

  return {
    aboutCompany: aboutCompany.slice(0, 320),
    roleMandate: roleMandate.slice(0, 360),
  }
}

export function scoreMatchedRoles(
  rawJobs: RawJobForMatching[],
  profile: OnboardingAnswers,
  priorSightingsMap: Record<string, number> = {},
): CuratedRole[] {
  const userSkills = Array.isArray(profile.loves) ? profile.loves : []
  const normalizedUserSkills = new Set(userSkills.map(normalizeToken).filter(Boolean))
  const resumeHaystack = `${profile.resumeText || ''} ${profile.experienceSummary || ''} ${(profile.projects || []).join(' ')}`.toLowerCase()
  const targetRoles = Array.isArray(profile.roles) ? profile.roles.map((r) => r.toLowerCase()) : []
  const dislikes = Array.isArray(profile.dislikes) ? profile.dislikes.map((d) => d.toLowerCase()) : []

  const scored = rawJobs.map((job): CuratedRole => {
    const jobText = `${job.title} ${job.description}`
    const jobLower = jobText.toLowerCase()
    const seed = stableHash(`${job.id}:${job.title}:${job.company}`)

    const detected = COMPETENCY_DICTIONARY.filter((def) => def.pattern.test(jobText))

    // Also include user-supplied custom skills that explicitly appear in the posting.
    const matchedCustomSkills: CompetencyDef[] = []
    for (const skill of userSkills) {
      const token = normalizeToken(skill)
      if (!token) continue
      const alreadyCovered = detected.some((def) => def.aliases.some((a) => normalizeToken(a) === token))
      if (alreadyCovered) continue
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(jobText)) {
        matchedCustomSkills.push({
          label: skill,
          shortName: skill,
          pattern: new RegExp(`\\b${escaped}\\b`, 'i'),
          aliases: [token],
        })
      }
    }

    const allCompetencies = [...matchedCustomSkills, ...detected]
    const breakdownSource = allCompetencies.length > 0
      ? allCompetencies.slice(0, 6)
      : userSkills.slice(0, 4).map((skill) => ({
          label: skill,
          shortName: skill,
          pattern: /.^/,
          aliases: [normalizeToken(skill)],
        }))

    const missingCompetencies: string[] = []
    const skillBreakdown: SkillCompatibility[] = breakdownSource.map((def, idx) => {
      const exactUserMatch = def.aliases.some((alias) => normalizedUserSkills.has(normalizeToken(alias)))
      const resumeMatch = !exactUserMatch && def.aliases.some((alias) => resumeHaystack.includes(alias.toLowerCase()))
      const relatedMatch = !exactUserMatch && !resumeMatch && Boolean(
        def.related?.some((rel) => normalizedUserSkills.has(normalizeToken(rel))),
      )

      const offset = (seed + idx * 7) % 10
      let percent: number
      let matched: boolean

      if (exactUserMatch) {
        percent = 87 + offset // 87..96
        matched = true
      } else if (resumeMatch) {
        percent = 74 + (offset % 9) // 74..82
        matched = true
      } else if (relatedMatch) {
        percent = 56 + (offset % 14) // 56..69
        matched = false
        missingCompetencies.push(def.shortName)
      } else {
        percent = 36 + (offset % 21) // 36..56
        matched = false
        missingCompetencies.push(def.shortName)
      }

      return { skill: def.label, percent, matched }
    })

    // Add any remaining detected skills beyond the top 6 that are missing from user's stack.
    for (const def of allCompetencies.slice(6)) {
      if (missingCompetencies.length >= 6) break
      const hasSkill = def.aliases.some(
        (alias) => normalizedUserSkills.has(normalizeToken(alias)) || resumeHaystack.includes(alias.toLowerCase()),
      )
      if (!hasSkill && !missingCompetencies.includes(def.shortName)) {
        missingCompetencies.push(def.shortName)
      }
    }

    const avgSkillScore = skillBreakdown.length > 0
      ? skillBreakdown.reduce((sum, item) => sum + item.percent, 0) / skillBreakdown.length
      : 55

    const titleLower = job.title.toLowerCase()
    const roleBonus = targetRoles.some((r) => titleLower.includes(r.split(' ')[0])) ? 7 : 0
    const workStyleLower = (profile.workStyle || '').toLowerCase()
    const workStyleBonus =
      workStyleLower &&
      workStyleLower !== 'does not matter' &&
      `${job.location} ${jobLower}`.includes(workStyleLower)
        ? 4
        : 0
    const dealbreakerPenalty = dislikes.some((d) => jobLower.includes(d.split(' ')[0])) ? 18 : 0

    const overallMatch = Math.max(
      18,
      Math.min(97, Math.round(avgSkillScore + roleBonus + workStyleBonus - dealbreakerPenalty)),
    )

    const baseGhost = estimateGhostRisk({
      posted: job.posted,
      company: job.company,
      source: job.source,
      salary: job.salary,
      description: job.description,
    })
    const priorSightings = priorSightingsMap[job.id] ?? 0
    const ghostProbability = Math.max(
      6,
      Math.min(94, baseGhost + (priorSightings > 0 ? Math.min(22, priorSightings * 6) : 0)),
    )

    const ghostSignals: string[] = [
      `Requisition posted ${job.posted.toLowerCase()} via ${job.source}.`,
      priorSightings === 0
        ? 'Unique role ID with zero historical repost cycles detected in telemetry.'
        : `Observed ${priorSightings} prior sighting${priorSightings === 1 ? '' : 's'} across VettedStack scans.`,
      job.salary
        ? `Explicit compensation range listed (${job.salary}), indicating budgeted headcount.`
        : ghostProbability >= 45
          ? 'No salary band disclosed and elevated aggregator/age signals detected.'
          : 'Direct technical scope and stack requirements specified in requisition.',
    ]

    const isVerifiedActive = ghostProbability < 45
    const isAboutToExpire = /(\b(1[4-9]|[2-9]\d|\d{3})\+?\s*day|\bmonth)/i.test(job.posted) || ghostProbability >= 45
    const verdictLine = isVerifiedActive
      ? 'Verified active requisition — ready for targeted resume calibration.'
      : 'Elevated ghost-requisition signals — verify on the company’s direct career portal before tailoring.'

    const cleanTitle = sanitizeJobTitle(job.title, job.company)
    const { aboutCompany, roleMandate } = extractCompanyAndMandate({ ...job, title: cleanTitle })

    return {
      id: job.id,
      title: cleanTitle,
      company: job.company,
      location: job.location,
      posted: job.posted,
      salary: job.salary,
      scheduleType: job.scheduleType,
      source: job.source,
      logo: job.logo ?? null,
      applyUrl: job.applyUrl,
      aboutCompany,
      roleMandate,
      overallMatch,
      skillBreakdown,
      missingCompetencies: missingCompetencies.slice(0, 6),
      ghostProbability,
      ghostSignals,
      verdictLine,
      isVerifiedActive,
      isAboutToExpire,
    }
  })

  return scored.sort((a, b) => b.overallMatch - a.overallMatch || a.ghostProbability - b.ghostProbability)
}
