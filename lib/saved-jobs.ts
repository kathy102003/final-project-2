import 'server-only'

import crypto from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import type { CuratedRole } from '@/lib/role-ledger'

async function ensureSavedJobsTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS saved_jobs (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    profile_id text,
    job_id text NOT NULL,
    job_payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`ALTER TABLE saved_jobs ADD COLUMN IF NOT EXISTS profile_id text`)
  await db.execute(sql`ALTER TABLE saved_jobs DROP CONSTRAINT IF EXISTS saved_jobs_user_id_job_id_key`)
  return db
}

export async function adoptLegacySavedJobsForProfile(userId: string, profileId: string) {
  if (!process.env.DATABASE_URL || !profileId) return
  try {
    const db = await ensureSavedJobsTable()
    await db.execute(sql`UPDATE saved_jobs
      SET profile_id = ${profileId}
      WHERE user_id = ${userId} AND profile_id IS NULL`)
  } catch (error) {
    console.warn('Could not assign legacy saved jobs to profile', error)
  }
}

export async function listUserSavedJobs(
  userId: string,
  profileId?: string | null,
): Promise<CuratedRole[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    const db = await ensureSavedJobsTable()
    const result = profileId
      ? await db.execute(sql`SELECT job_payload
          FROM saved_jobs
          WHERE user_id = ${userId} AND profile_id = ${profileId}
          ORDER BY created_at DESC`)
      : await db.execute(sql`SELECT job_payload
          FROM saved_jobs
          WHERE user_id = ${userId}
          ORDER BY created_at DESC`)
    return (result.rows as Array<{ job_payload?: CuratedRole }>)
      .map((row) => row.job_payload)
      .filter((job): job is CuratedRole => Boolean(job && job.id && job.title))
  } catch (error) {
    console.warn('Could not list user saved jobs', error)
    return []
  }
}

export async function toggleUserSavedJob(
  userId: string,
  job: CuratedRole,
  profileId?: string | null,
): Promise<{ saved: boolean; savedJobs: CuratedRole[] }> {
  const db = await ensureSavedJobsTable()
  const existing = profileId
    ? await db.execute(
        sql`SELECT id FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id} AND profile_id = ${profileId} LIMIT 1`,
      )
    : await db.execute(
        sql`SELECT id FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id} AND profile_id IS NULL LIMIT 1`,
      )

  let saved: boolean
  if (existing.rows.length > 0) {
    if (profileId) {
      await db.execute(
        sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id} AND profile_id = ${profileId}`,
      )
    } else {
      await db.execute(
        sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id} AND profile_id IS NULL`,
      )
    }
    saved = false
  } else {
    const id = crypto.randomUUID()
    const payloadJson = JSON.stringify(job)
    await db.execute(sql`INSERT INTO saved_jobs (id, user_id, profile_id, job_id, job_payload)
      VALUES (${id}, ${userId}, ${profileId ?? null}, ${job.id}, ${payloadJson}::jsonb)`)
    saved = true
  }

  const savedJobs = await listUserSavedJobs(userId, profileId)
  return { saved, savedJobs }
}

export async function deleteUserSavedJob(
  userId: string,
  jobId: string,
  profileId?: string | null,
): Promise<CuratedRole[]> {
  if (!process.env.DATABASE_URL) return []
  const db = await ensureSavedJobsTable()
  if (profileId) {
    await db.execute(
      sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${jobId} AND profile_id = ${profileId}`,
    )
  } else {
    await db.execute(
      sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${jobId}`,
    )
  }
  return listUserSavedJobs(userId, profileId)
}
