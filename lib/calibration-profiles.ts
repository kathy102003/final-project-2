import 'server-only'

import crypto from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { onboardingProfiles } from '@/lib/db/schema'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { CuratedRole, SavedCalibrationProfile } from '@/lib/role-ledger'

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export async function ensureCalibrationProfilesTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS calibration_profiles (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    label text NOT NULL,
    answers jsonb NOT NULL,
    scrape_interval_hours integer NOT NULL DEFAULT 24,
    last_scraped_at timestamptz,
    cached_jobs jsonb NOT NULL DEFAULT '[]'::jsonb,
    saved_job_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
    is_active boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  return db
}

type ProfileRow = {
  id: string
  user_id: string
  label: string
  answers: OnboardingAnswers
  scrape_interval_hours: number
  last_scraped_at: string | Date | null
  cached_jobs: CuratedRole[]
  saved_job_ids: string[]
  is_active: boolean
  updated_at: string | Date
}

function mapRow(row: ProfileRow): SavedCalibrationProfile {
  const interval = [0, 24, 48, 72].includes(Number(row.scrape_interval_hours))
    ? (Number(row.scrape_interval_hours) as 0 | 24 | 48 | 72)
    : 24

  return {
    id: row.id,
    label: row.label,
    answers: row.answers,
    scrapeIntervalHours: interval,
    lastScrapedAt: row.last_scraped_at
      ? (row.last_scraped_at instanceof Date ? row.last_scraped_at.toISOString() : String(row.last_scraped_at))
      : null,
    cachedJobs: Array.isArray(row.cached_jobs) ? row.cached_jobs : [],
    savedJobIds: Array.isArray(row.saved_job_ids) ? row.saved_job_ids : [],
    isActive: Boolean(row.is_active),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  }
}

export function buildDefaultProfileLabel(answers: OnboardingAnswers, index = 0) {
  const roman = ROMAN_NUMERALS[index] || String(index + 1)
  const roles = Array.isArray(answers.roles) && answers.roles.length > 0
    ? answers.roles.slice(0, 2).join(' & ')
    : (answers.resumeFilename ? answers.resumeFilename.replace(/\.[^.]+$/, '') : 'Software Engineering')
  return `Profile ${roman}: ${roles}`.slice(0, 80)
}

async function selectUserProfilesRaw(userId: string): Promise<SavedCalibrationProfile[]> {
  const db = await ensureCalibrationProfilesTable()
  const result = await db.execute(sql`SELECT id, user_id, label, answers, scrape_interval_hours, last_scraped_at, cached_jobs, saved_job_ids, is_active, updated_at
      FROM calibration_profiles
      WHERE user_id = ${userId}
      ORDER BY is_active DESC, updated_at DESC`)
  return (result.rows as ProfileRow[]).map(mapRow)
}

export async function listUserProfiles(userId: string): Promise<SavedCalibrationProfile[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    const db = await ensureCalibrationProfilesTable()
    const rows = await selectUserProfilesRaw(userId)
    if (rows.length > 0) return rows

    // Seamless one-time migration from legacy single-row onboarding_profiles table.
    const [legacy] = await db
      .select({ answers: onboardingProfiles.answers })
      .from(onboardingProfiles)
      .where(eq(onboardingProfiles.userId, userId))
      .limit(1)

    if (!legacy?.answers) return []
    const migrated = await createOrUpdateUserProfile(userId, {
      answers: legacy.answers,
      label: buildDefaultProfileLabel(legacy.answers, 0),
    })
    return [migrated]
  } catch (error) {
    console.warn('Could not list user calibration profiles', error)
    return []
  }
}

export async function createOrUpdateUserProfile(
  userId: string,
  params: {
    id?: string
    label?: string
    answers: OnboardingAnswers
    scrapeIntervalHours?: 0 | 24 | 48 | 72
  },
): Promise<SavedCalibrationProfile> {
  const db = await ensureCalibrationProfilesTable()
  const existingRows = await db.execute(sql`SELECT id FROM calibration_profiles WHERE user_id = ${userId}`)
  const existingCount = existingRows.rows.length

  const id = params.id && existingRows.rows.some((r) => (r as { id: string }).id === params.id)
    ? params.id
    : crypto.randomUUID()
  const isNew = !params.id || id !== params.id

  const label = (params.label?.trim() || buildDefaultProfileLabel(params.answers, isNew ? existingCount : 0)).slice(0, 80)
  const interval = [0, 24, 48, 72].includes(Number(params.scrapeIntervalHours))
    ? Number(params.scrapeIntervalHours)
    : 24

  await db.execute(sql`UPDATE calibration_profiles SET is_active = false WHERE user_id = ${userId}`)

  const answersJson = JSON.stringify(params.answers)
  const inserted = await db.execute(sql`INSERT INTO calibration_profiles (id, user_id, label, answers, scrape_interval_hours, is_active, updated_at)
    VALUES (${id}, ${userId}, ${label}, ${answersJson}::jsonb, ${interval}, true, now())
    ON CONFLICT (id) DO UPDATE SET
      label = EXCLUDED.label,
      answers = EXCLUDED.answers,
      scrape_interval_hours = EXCLUDED.scrape_interval_hours,
      is_active = true,
      updated_at = now()
    RETURNING id, user_id, label, answers, scrape_interval_hours, last_scraped_at, cached_jobs, saved_job_ids, is_active, updated_at`)

  // Keep legacy onboarding_profiles synchronized so GitHub Audit and Market Telemetry stay up to date.
  await db
    .insert(onboardingProfiles)
    .values({ userId, answers: params.answers })
    .onConflictDoUpdate({
      target: onboardingProfiles.userId,
      set: { answers: params.answers, updatedAt: new Date() },
    })

  return mapRow(inserted.rows[0] as ProfileRow)
}

export async function updateProfileSettings(
  userId: string,
  profileId: string,
  updates: {
    isActive?: boolean
    scrapeIntervalHours?: 0 | 24 | 48 | 72
    savedJobIds?: string[]
    label?: string
    answers?: OnboardingAnswers
    cachedJobs?: CuratedRole[]
    lastScrapedAt?: string
  },
) {
  const db = await ensureCalibrationProfilesTable()
  if (updates.isActive) {
    await db.execute(sql`UPDATE calibration_profiles SET is_active = false WHERE user_id = ${userId}`)
    await db.execute(sql`UPDATE calibration_profiles SET is_active = true, updated_at = now() WHERE id = ${profileId} AND user_id = ${userId}`)
  }
  if (updates.scrapeIntervalHours !== undefined) {
    await db.execute(sql`UPDATE calibration_profiles SET scrape_interval_hours = ${updates.scrapeIntervalHours}, updated_at = now() WHERE id = ${profileId} AND user_id = ${userId}`)
  }
  if (updates.savedJobIds !== undefined) {
    const savedJson = JSON.stringify(updates.savedJobIds)
    await db.execute(sql`UPDATE calibration_profiles SET saved_job_ids = ${savedJson}::jsonb, updated_at = now() WHERE id = ${profileId} AND user_id = ${userId}`)
  }
  if (updates.label !== undefined) {
    const cleanLabel = updates.label.trim().slice(0, 80)
    if (cleanLabel) {
      await db.execute(sql`UPDATE calibration_profiles SET label = ${cleanLabel}, updated_at = now() WHERE id = ${profileId} AND user_id = ${userId}`)
    }
  }
  if (updates.answers !== undefined) {
    const answersJson = JSON.stringify(updates.answers)
    await db.execute(sql`UPDATE calibration_profiles SET answers = ${answersJson}::jsonb, updated_at = now() WHERE id = ${profileId} AND user_id = ${userId}`)
  }
  if (updates.cachedJobs !== undefined) {
    const jobsJson = JSON.stringify(updates.cachedJobs)
    const ts = updates.lastScrapedAt || new Date().toISOString()
    await db.execute(sql`UPDATE calibration_profiles SET cached_jobs = ${jobsJson}::jsonb, last_scraped_at = ${ts}::timestamptz WHERE id = ${profileId} AND user_id = ${userId}`)
  }

  // Sync active profile's answers into onboarding_profiles when switching active profile or editing the active profile.
  if (updates.isActive || updates.answers !== undefined) {
    const activeRows = await db.execute(sql`SELECT is_active, answers FROM calibration_profiles WHERE id = ${profileId} AND user_id = ${userId} LIMIT 1`)
    const row = activeRows.rows[0] as { is_active?: boolean; answers?: OnboardingAnswers } | undefined
    if (row?.answers && (updates.isActive || row.is_active)) {
      await db
        .insert(onboardingProfiles)
        .values({ userId, answers: row.answers })
        .onConflictDoUpdate({
          target: onboardingProfiles.userId,
          set: { answers: row.answers, updatedAt: new Date() },
        })
    }
  }
}

export async function deleteUserProfile(userId: string, profileId: string) {
  const db = await ensureCalibrationProfilesTable()
  await db.execute(sql`DELETE FROM calibration_profiles WHERE id = ${profileId} AND user_id = ${userId}`)
  const remaining = await selectUserProfilesRaw(userId)

  if (remaining.length === 0) {
    // Remove legacy single-profile row so deleting the last saved profile does not auto-resurrect it.
    await db.delete(onboardingProfiles).where(eq(onboardingProfiles.userId, userId))
    return []
  }

  if (!remaining.some((p) => p.isActive)) {
    await updateProfileSettings(userId, remaining[0].id, { isActive: true })
    return selectUserProfilesRaw(userId)
  }

  return remaining
}
