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
    job_id text NOT NULL,
    job_payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, job_id)
  )`)
  return db
}

export async function listUserSavedJobs(userId: string): Promise<CuratedRole[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    const db = await ensureSavedJobsTable()
    const result = await db.execute(sql`SELECT job_payload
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
): Promise<{ saved: boolean; savedJobs: CuratedRole[] }> {
  const db = await ensureSavedJobsTable()
  const existing = await db.execute(
    sql`SELECT id FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id} LIMIT 1`,
  )

  let saved: boolean
  if (existing.rows.length > 0) {
    await db.execute(
      sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${job.id}`,
    )
    saved = false
  } else {
    const id = crypto.randomUUID()
    const payloadJson = JSON.stringify(job)
    await db.execute(sql`INSERT INTO saved_jobs (id, user_id, job_id, job_payload)
      VALUES (${id}, ${userId}, ${job.id}, ${payloadJson}::jsonb)
      ON CONFLICT (user_id, job_id) DO UPDATE SET job_payload = EXCLUDED.job_payload`)
    saved = true
  }

  const savedJobs = await listUserSavedJobs(userId)
  return { saved, savedJobs }
}

export async function deleteUserSavedJob(userId: string, jobId: string): Promise<CuratedRole[]> {
  if (!process.env.DATABASE_URL) return []
  const db = await ensureSavedJobsTable()
  await db.execute(sql`DELETE FROM saved_jobs WHERE user_id = ${userId} AND job_id = ${jobId}`)
  return listUserSavedJobs(userId)
}
