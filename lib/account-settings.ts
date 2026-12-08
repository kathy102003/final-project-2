import 'server-only'

import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'

export type AccountSettingsData = {
  linkedinUrl: string
  githubHandle: string
  location: string
  headline: string
}

const EMPTY_SETTINGS: AccountSettingsData = {
  linkedinUrl: '',
  githubHandle: '',
  location: '',
  headline: '',
}

export async function ensureAccountSettingsTable() {
  const db = getDb()
  await db.execute(sql`CREATE TABLE IF NOT EXISTS account_settings (
    user_id text PRIMARY KEY,
    linkedin_url text NOT NULL DEFAULT '',
    github_handle text NOT NULL DEFAULT '',
    location text NOT NULL DEFAULT '',
    headline text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  return db
}

export async function getAccountSettings(userId: string): Promise<AccountSettingsData> {
  if (!process.env.DATABASE_URL) return EMPTY_SETTINGS
  try {
    const db = await ensureAccountSettingsTable()
    const result = await db.execute(sql`SELECT linkedin_url, github_handle, location, headline
      FROM account_settings
      WHERE user_id = ${userId}
      LIMIT 1`)
    const row = result.rows[0] as {
      linkedin_url?: string
      github_handle?: string
      location?: string
      headline?: string
    } | undefined
    if (!row) return EMPTY_SETTINGS
    return {
      linkedinUrl: row.linkedin_url || '',
      githubHandle: row.github_handle || '',
      location: row.location || '',
      headline: row.headline || '',
    }
  } catch (error) {
    console.warn('Could not load account settings', error)
    return EMPTY_SETTINGS
  }
}

export async function saveAccountSettings(
  userId: string,
  input: Partial<AccountSettingsData>,
): Promise<AccountSettingsData> {
  const current = await getAccountSettings(userId)

  let linkedinUrl = input.linkedinUrl !== undefined ? input.linkedinUrl.trim().slice(0, 260) : current.linkedinUrl
  if (linkedinUrl) {
    if (!/^https?:\/\//i.test(linkedinUrl)) {
      linkedinUrl = `https://${linkedinUrl}`
    }
    if (!/^https:\/\/([a-z0-9-]+\.)?linkedin\.com\/.+/i.test(linkedinUrl)) {
      throw new Error('Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username).')
    }
  }

  let githubHandle = input.githubHandle !== undefined ? input.githubHandle.trim() : current.githubHandle
  if (githubHandle) {
    githubHandle = githubHandle.replace(/^https?:\/\/(?:www\.)?github\.com\//i, '').replace(/^@/, '').split('/')[0].trim()
    if (!/^[a-zA-Z0-9-]{1,39}$/.test(githubHandle)) {
      throw new Error('GitHub handle must be 1–39 letters, numbers, or hyphens.')
    }
  }

  const location = input.location !== undefined ? input.location.trim().slice(0, 120) : current.location
  const headline = input.headline !== undefined ? input.headline.trim().slice(0, 160) : current.headline

  const db = await ensureAccountSettingsTable()
  await db.execute(sql`INSERT INTO account_settings (user_id, linkedin_url, github_handle, location, headline, updated_at)
    VALUES (${userId}, ${linkedinUrl}, ${githubHandle}, ${location}, ${headline}, now())
    ON CONFLICT (user_id) DO UPDATE SET
      linkedin_url = EXCLUDED.linkedin_url,
      github_handle = EXCLUDED.github_handle,
      location = EXCLUDED.location,
      headline = EXCLUDED.headline,
      updated_at = now()`)

  return { linkedinUrl, githubHandle, location, headline }
}
