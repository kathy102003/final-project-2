import 'server-only'

import { NextRequest } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'
import {
  buildMarketTelemetry,
  fetchSerpApiTechJobs,
  type MarketTelemetryPayload,
} from '@/lib/market-telemetry'

export const runtime = 'nodejs'
export const maxDuration = 60

const CACHE_TTL_MS = 24 * 60 * 60 * 1000

const GLOBAL_TECH_QUERIES = [
  { query: 'backend software engineer', categoryKey: 'backend' },
  { query: 'full stack software engineer', categoryKey: 'fullstack' },
  { query: 'frontend software engineer', categoryKey: 'frontend' },
  { query: 'machine learning AI data engineer', categoryKey: 'aiml' },
  { query: 'devops cloud platform engineer', categoryKey: 'devops' },
]

function mapRoleToQuery(role: string): { query: string; categoryKey: string } {
  const cleanRole = role.trim()
  const lower = cleanRole.toLowerCase()
  const hasRoleNoun = /\b(engineer|developer|architect|scientist|analyst|designer)\b/.test(lower)
  if (lower.includes('front')) {
    return { query: hasRoleNoun ? cleanRole : `${cleanRole} software engineer`, categoryKey: 'frontend' }
  }
  if (lower.includes('full')) {
    return { query: hasRoleNoun ? cleanRole : `${cleanRole} software engineer`, categoryKey: 'fullstack' }
  }
  if (lower.includes('data') || lower.includes('ml') || lower.includes('ai')) {
    return { query: hasRoleNoun ? cleanRole : `${cleanRole} engineer`, categoryKey: 'aiml' }
  }
  if (lower.includes('devops') || lower.includes('cloud') || lower.includes('infra')) {
    return { query: hasRoleNoun ? cleanRole : `${cleanRole} engineer`, categoryKey: 'devops' }
  }
  return { query: hasRoleNoun ? cleanRole : `${cleanRole} engineer`, categoryKey: 'backend' }
}

async function ensureTelemetryTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS market_telemetry_snapshots (
    cache_key text PRIMARY KEY,
    mode text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  return db
}

async function readCachedSnapshot(cacheKey: string): Promise<MarketTelemetryPayload | null> {
  if (!process.env.DATABASE_URL) return null
  try {
    const db = await ensureTelemetryTable()
    const rows = await db.execute(sql`SELECT payload, created_at
      FROM market_telemetry_snapshots
      WHERE cache_key = ${cacheKey}
      LIMIT 1`)
    const row = rows.rows[0] as { payload?: MarketTelemetryPayload; created_at?: string | Date } | undefined
    if (!row?.payload || !row.created_at) return null
    const ageMs = Date.now() - new Date(row.created_at).getTime()
    if (ageMs > CACHE_TTL_MS) return null
    return { ...row.payload, cached: true }
  } catch (error) {
    console.warn('Could not read market telemetry cache', error)
    return null
  }
}

async function writeCachedSnapshot(cacheKey: string, mode: 'market' | 'personalized', payload: MarketTelemetryPayload) {
  if (!process.env.DATABASE_URL) return
  try {
    const db = await ensureTelemetryTable()
    const serialized = JSON.stringify(payload)
    await db.execute(sql`INSERT INTO market_telemetry_snapshots (cache_key, mode, payload, created_at)
      VALUES (${cacheKey}, ${mode}, ${serialized}::jsonb, now())
      ON CONFLICT (cache_key) DO UPDATE SET
        mode = EXCLUDED.mode,
        payload = EXCLUDED.payload,
        created_at = now()`)
  } catch (error) {
    console.warn('Could not persist market telemetry cache', error)
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const modeParam = searchParams.get('mode')
  const mode: 'market' | 'personalized' = modeParam === 'personalized' ? 'personalized' : 'market'
  const forceRefresh = searchParams.get('refresh') === 'true'

  if (mode === 'personalized') {
    const account = await getAuthSession()
    if (!account) {
      return Response.json(
        { error: 'Sign in to unlock Personalized Market Telemetry.' },
        { status: 401 },
      )
    }

    let userSkills: string[] = []
    let targetRoles: string[] = []
    let location = 'United States'
    let activeProfileId = 'default'

    if (process.env.DATABASE_URL) {
      try {
        const profiles = await listUserProfiles(account.id)
        const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
        if (activeProfile) activeProfileId = activeProfile.id
        let answers = activeProfile?.answers ?? null

        if (!answers) {
          const [legacy] = await getDb()
            .select({ answers: onboardingProfiles.answers })
            .from(onboardingProfiles)
            .where(eq(onboardingProfiles.userId, account.id))
            .limit(1)
          answers = legacy?.answers ?? null
        }

        if (answers) {
          userSkills = Array.isArray(answers.loves) ? answers.loves : []
          targetRoles = Array.isArray(answers.roles) ? answers.roles : []
          if (answers.location?.trim()) {
            location = answers.location.trim()
          }
        }
      } catch (error) {
        console.warn('Could not load calibration profile for personalized telemetry', error)
      }
    }

    const cacheKey = `personalized:${account.id}:${activeProfileId}`
    if (!forceRefresh) {
      const cached = await readCachedSnapshot(cacheKey)
      if (cached) {
        return Response.json(cached, { headers: { 'Cache-Control': 'no-store' } })
      }
    }

    if (!process.env.SERPAPI_KEY) {
      return Response.json(
        { error: 'Live Market Telemetry requires SERPAPI_KEY in server environment variables.' },
        { status: 503 },
      )
    }

    const queries = targetRoles.length > 0
      ? targetRoles.slice(0, 3).map(mapRoleToQuery)
      : [
          { query: 'software engineer', categoryKey: 'backend' },
          { query: 'full stack software engineer', categoryKey: 'fullstack' },
          { query: 'backend software engineer', categoryKey: 'backend' },
        ]

    try {
      const jobs = await fetchSerpApiTechJobs(queries, location)
      const telemetry = buildMarketTelemetry(jobs, {
        mode: 'personalized',
        userSkills,
        targetRoles,
        windowLabel: 'LAST 24H',
        cached: false,
      })
      await writeCachedSnapshot(cacheKey, 'personalized', telemetry)
      return Response.json(telemetry, { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
      console.error('Personalized market telemetry failed', error)
      return Response.json(
        { error: error instanceof Error ? error.message : 'Could not compute personalized telemetry.' },
        { status: 502 },
      )
    }
  }

  const cacheKey = 'market:global'
  if (!forceRefresh) {
    const cached = await readCachedSnapshot(cacheKey)
    if (cached) {
      return Response.json(cached, { headers: { 'Cache-Control': 'no-store' } })
    }
  }

  if (!process.env.SERPAPI_KEY) {
    return Response.json(
      { error: 'Live Market Telemetry requires SERPAPI_KEY in server environment variables.' },
      { status: 503 },
    )
  }

  try {
    const jobs = await fetchSerpApiTechJobs(GLOBAL_TECH_QUERIES, 'United States')
    const telemetry = buildMarketTelemetry(jobs, {
      mode: 'market',
      windowLabel: 'LAST 24H',
      cached: false,
    })
    await writeCachedSnapshot(cacheKey, 'market', telemetry)
    return Response.json(telemetry, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Global market telemetry failed', error)
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not compute market telemetry.' },
      { status: 502 },
    )
  }
}
