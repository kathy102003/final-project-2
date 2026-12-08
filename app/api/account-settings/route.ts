import 'server-only'

import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import { getAccountSettings, saveAccountSettings } from '@/lib/account-settings'

export const runtime = 'nodejs'

export async function GET() {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to view account settings.' }, { status: 401 })
  const settings = await getAccountSettings(account.id)
  return Response.json({ settings }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to update account settings.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  try {
    const settings = await saveAccountSettings(account.id, {
      ...(typeof obj.linkedinUrl === 'string' ? { linkedinUrl: obj.linkedinUrl } : {}),
      ...(typeof obj.githubHandle === 'string' ? { githubHandle: obj.githubHandle } : {}),
      ...(typeof obj.location === 'string' ? { location: obj.location } : {}),
      ...(typeof obj.headline === 'string' ? { headline: obj.headline } : {}),
    })
    return Response.json({ settings }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not update account settings.' },
      { status: 400 },
    )
  }
}
