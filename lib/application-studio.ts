import 'server-only'

import crypto from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'

export type TailoredBullet = {
  text: string
  evidenceSource: 'Resume' | 'Profile' | 'GitHub'
}

export type TailoredRoleEntry = {
  role: string
  organization: string
  period: string
  bullets: TailoredBullet[]
}

export type TailoredProjectEntry = {
  name: string
  period: string
  bullets: TailoredBullet[]
}

export type ScreeningAnswer = {
  question: string
  answer: string
}

export type ProjectActionCard = {
  mode: 'upgrade_existing' | 'blueprint'
  source: 'GitHub Repo' | 'Resume Project' | 'Saved Blueprint' | 'New Blueprint'
  title: string
  repoName: string
  repoUrl?: string | null
  whyItHelpsThisJob: string
  targetSkills: string[]
  actionSteps: string[]
  estimatedEffort: string
  readmeMarkdown?: string | null
}

export type TailoredPacket = {
  candidateName: string
  contactLine: string
  headline: string
  summary: string
  experience: TailoredRoleEntry[]
  selectedProjects: TailoredProjectEntry[]
  skills: string[]
  coverLetterParagraphs: string[]
  screeningAnswers: ScreeningAnswer[]
  projectRecommendations?: ProjectActionCard[]
}

export type SavedApplication = {
  id: string
  profileId: string | null
  jobId: string
  jobTitle: string
  company: string
  location: string
  applyUrl: string | null
  matchScore: number | null
  packet: TailoredPacket
  updatedAt: string
}

type SavedApplicationRow = {
  id: string
  user_id: string
  profile_id: string | null
  job_id: string
  job_title: string
  company: string
  location: string
  apply_url: string | null
  match_score: number | null
  packet: TailoredPacket
  updated_at: string | Date
}

function mapRow(row: SavedApplicationRow): SavedApplication {
  return {
    id: row.id,
    profileId: row.profile_id ?? null,
    jobId: row.job_id,
    jobTitle: row.job_title,
    company: row.company,
    location: row.location,
    applyUrl: row.apply_url,
    matchScore: typeof row.match_score === 'number' ? row.match_score : null,
    packet: row.packet,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  }
}

export async function ensureSavedApplicationsTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS saved_applications (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    profile_id text,
    job_id text NOT NULL,
    job_title text NOT NULL,
    company text NOT NULL,
    location text NOT NULL,
    apply_url text,
    match_score integer,
    packet jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`ALTER TABLE saved_applications ADD COLUMN IF NOT EXISTS profile_id text`)
  return db
}

export async function adoptLegacyApplicationsForProfile(userId: string, profileId: string) {
  if (!process.env.DATABASE_URL || !profileId) return
  try {
    const db = await ensureSavedApplicationsTable()
    await db.execute(sql`UPDATE saved_applications
      SET profile_id = ${profileId}
      WHERE user_id = ${userId} AND profile_id IS NULL`)
  } catch (error) {
    console.warn('Could not assign legacy applications to profile', error)
  }
}

export async function listUserApplications(
  userId: string,
  profileId?: string | null,
): Promise<SavedApplication[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    const db = await ensureSavedApplicationsTable()
    const result = profileId
      ? await db.execute(sql`SELECT id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at
          FROM saved_applications
          WHERE user_id = ${userId} AND profile_id = ${profileId}
          ORDER BY updated_at DESC`)
      : await db.execute(sql`SELECT id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at
          FROM saved_applications
          WHERE user_id = ${userId}
          ORDER BY updated_at DESC`)
    return (result.rows as SavedApplicationRow[]).map(mapRow)
  } catch (error) {
    console.warn('Could not list saved applications', error)
    return []
  }
}

export async function findUserApplicationByJobId(
  userId: string,
  jobId: string,
  profileId?: string | null,
): Promise<SavedApplication | null> {
  if (!process.env.DATABASE_URL) return null
  try {
    const db = await ensureSavedApplicationsTable()
    const result = profileId
      ? await db.execute(sql`SELECT id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at
          FROM saved_applications
          WHERE user_id = ${userId} AND job_id = ${jobId} AND profile_id = ${profileId}
          LIMIT 1`)
      : await db.execute(sql`SELECT id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at
          FROM saved_applications
          WHERE user_id = ${userId} AND job_id = ${jobId}
          LIMIT 1`)
    const row = result.rows[0] as SavedApplicationRow | undefined
    return row ? mapRow(row) : null
  } catch (error) {
    console.warn('Could not look up saved application', error)
    return null
  }
}

export async function upsertUserApplication(
  userId: string,
  params: {
    profileId: string | null
    jobId: string
    jobTitle: string
    company: string
    location: string
    applyUrl: string | null
    matchScore: number | null
    packet: TailoredPacket
  },
): Promise<SavedApplication> {
  const db = await ensureSavedApplicationsTable()
  const existing = await findUserApplicationByJobId(userId, params.jobId, params.profileId)
  const id = existing?.id || crypto.randomUUID()
  const packetJson = JSON.stringify(params.packet)

  const result = await db.execute(sql`INSERT INTO saved_applications (id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at)
    VALUES (${id}, ${userId}, ${params.profileId}, ${params.jobId}, ${params.jobTitle}, ${params.company}, ${params.location}, ${params.applyUrl}, ${params.matchScore}, ${packetJson}::jsonb, now())
    ON CONFLICT (id) DO UPDATE SET
      profile_id = EXCLUDED.profile_id,
      job_title = EXCLUDED.job_title,
      company = EXCLUDED.company,
      location = EXCLUDED.location,
      apply_url = EXCLUDED.apply_url,
      match_score = EXCLUDED.match_score,
      packet = EXCLUDED.packet,
      updated_at = now()
    RETURNING id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at`)

  return mapRow(result.rows[0] as SavedApplicationRow)
}

export async function updateUserApplicationPacket(userId: string, id: string, packet: TailoredPacket): Promise<SavedApplication | null> {
  const db = await ensureSavedApplicationsTable()
  const packetJson = JSON.stringify(packet)
  const result = await db.execute(sql`UPDATE saved_applications
    SET packet = ${packetJson}::jsonb, updated_at = now()
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id, user_id, profile_id, job_id, job_title, company, location, apply_url, match_score, packet, updated_at`)
  const row = result.rows[0] as SavedApplicationRow | undefined
  return row ? mapRow(row) : null
}

export async function deleteUserApplication(
  userId: string,
  id: string,
  profileId?: string | null,
): Promise<SavedApplication[]> {
  const db = await ensureSavedApplicationsTable()
  await db.execute(sql`DELETE FROM saved_applications WHERE id = ${id} AND user_id = ${userId}`)
  return listUserApplications(userId, profileId)
}
