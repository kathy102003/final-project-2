import 'server-only'

import crypto from 'node:crypto'
import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'

export type ProjectBlueprint = {
  id: string
  repoName: string
  title: string
  tagline: string
  difficulty: string
  estimatedHours: string
  whyItStandsOut: string
  techStack: string[]
  architectureHighlights: string[]
  milestones: string[]
  readmeMarkdown: string
  publishedUrl?: string | null
}

export type SavedBlueprintSet = {
  id: string
  targetRole: string
  experienceLevel: string
  focusArea: string
  skills: string[]
  blueprints: ProjectBlueprint[]
  createdAt: string
}

async function ensureBlueprintsTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS github_blueprints (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    target_role text NOT NULL,
    experience_level text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  return db
}

export async function listUserBlueprints(userId: string): Promise<SavedBlueprintSet[]> {
  if (!process.env.DATABASE_URL) return []
  try {
    const db = await ensureBlueprintsTable()
    const result = await db.execute(sql`SELECT id, payload, created_at
      FROM github_blueprints
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT 6`)
    return (
      result.rows as Array<{
        id: string
        payload: Omit<SavedBlueprintSet, 'id' | 'createdAt'>
        created_at: string | Date
      }>
    ).map((row) => ({
      id: row.id,
      targetRole: row.payload?.targetRole || '',
      experienceLevel: row.payload?.experienceLevel || 'Junior / New Grad',
      focusArea: row.payload?.focusArea || '',
      skills: Array.isArray(row.payload?.skills) ? row.payload.skills : [],
      blueprints: Array.isArray(row.payload?.blueprints) ? row.payload.blueprints : [],
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    }))
  } catch (error) {
    console.warn('Could not list user GitHub blueprints', error)
    return []
  }
}

export async function saveUserBlueprintSet(
  userId: string,
  data: Omit<SavedBlueprintSet, 'id' | 'createdAt'>,
): Promise<SavedBlueprintSet> {
  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  if (process.env.DATABASE_URL) {
    try {
      const db = await ensureBlueprintsTable()
      const payloadJson = JSON.stringify(data)
      await db.execute(sql`INSERT INTO github_blueprints (id, user_id, target_role, experience_level, payload)
        VALUES (${id}, ${userId}, ${data.targetRole}, ${data.experienceLevel}, ${payloadJson}::jsonb)`)
    } catch (error) {
      console.warn('Could not save GitHub blueprint set', error)
    }
  }
  return { id, createdAt, ...data }
}

export async function markBlueprintPublished(
  userId: string,
  setId: string,
  blueprintId: string,
  repoUrl: string,
) {
  if (!process.env.DATABASE_URL) return
  try {
    const db = await ensureBlueprintsTable()
    const rows = await db.execute(
      sql`SELECT payload FROM github_blueprints WHERE id = ${setId} AND user_id = ${userId} LIMIT 1`,
    )
    const row = rows.rows[0] as { payload?: Omit<SavedBlueprintSet, 'id' | 'createdAt'> } | undefined
    if (!row?.payload || !Array.isArray(row.payload.blueprints)) return

    const updatedPayload = {
      ...row.payload,
      blueprints: row.payload.blueprints.map((bp) =>
        bp.id === blueprintId ? { ...bp, publishedUrl: repoUrl } : bp,
      ),
    }
    const payloadJson = JSON.stringify(updatedPayload)
    await db.execute(
      sql`UPDATE github_blueprints SET payload = ${payloadJson}::jsonb WHERE id = ${setId} AND user_id = ${userId}`,
    )
  } catch (error) {
    console.warn('Could not mark blueprint as published', error)
  }
}
