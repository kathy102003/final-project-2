import 'server-only'

import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import { markBlueprintPublished } from '@/lib/github-blueprints'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) {
    return Response.json({ error: 'Sign in to publish a repository to GitHub.' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const token = typeof obj.token === 'string' ? obj.token.trim() : ''
  const rawRepoName = typeof obj.repoName === 'string' ? obj.repoName.trim() : ''
  const description = typeof obj.description === 'string' ? obj.description.trim().slice(0, 300) : ''
  const isPrivate = Boolean(obj.isPrivate)
  const readmeMarkdown =
    typeof obj.readmeMarkdown === 'string' ? obj.readmeMarkdown.trim() : ''
  const setId = typeof obj.setId === 'string' ? obj.setId.trim() : ''
  const blueprintId = typeof obj.blueprintId === 'string' ? obj.blueprintId.trim() : ''

  if (!token) {
    return Response.json(
      { error: 'Enter a GitHub Personal Access Token with repo permission.' },
      { status: 400 },
    )
  }

  const repoName = rawRepoName.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 100)
  if (!repoName || repoName.length < 2) {
    return Response.json(
      { error: 'Repository name must use letters, numbers, hyphens, or underscores.' },
      { status: 400 },
    )
  }
  if (!readmeMarkdown) {
    return Response.json({ error: 'README.md content cannot be empty.' }, { status: 400 })
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'VettedStack-Blueprint-Publisher',
  }

  try {
    const createRes = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: repoName,
        description,
        private: isPrivate,
        auto_init: false,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })

    const createdPayload = (await createRes.json().catch(() => ({}))) as {
      name?: string
      html_url?: string
      full_name?: string
      owner?: { login?: string }
      message?: string
      errors?: Array<{ message?: string }>
    }

    if (!createRes.ok) {
      if (createRes.status === 401 || createRes.status === 403) {
        return Response.json(
          {
            error:
              'GitHub rejected the token. Ensure your Personal Access Token has "repo" (or Contents write) permission.',
          },
          { status: createRes.status },
        )
      }
      if (createRes.status === 422) {
        const detail = createdPayload.errors?.[0]?.message || createdPayload.message
        return Response.json(
          {
            error:
              detail && /already exists/i.test(detail)
                ? `A repository named "${repoName}" already exists on your GitHub account. Try another name.`
                : detail || `GitHub could not create repository "${repoName}".`,
          },
          { status: 422 },
        )
      }
      return Response.json(
        { error: createdPayload.message || `GitHub returned ${createRes.status}.` },
        { status: createRes.status },
      )
    }

    const ownerLogin = createdPayload.owner?.login
    const createdName = createdPayload.name || repoName
    const htmlUrl = createdPayload.html_url || `https://github.com/${ownerLogin}/${createdName}`

    if (!ownerLogin) {
      throw new Error('Repository created, but GitHub did not return owner login.')
    }

    const commitRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(ownerLogin)}/${encodeURIComponent(createdName)}/contents/README.md`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: 'Initialize project blueprint README via VettedStack',
          content: Buffer.from(readmeMarkdown, 'utf8').toString('base64'),
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      },
    )

    if (!commitRes.ok) {
      const commitErr = (await commitRes.json().catch(() => ({}))) as { message?: string }
      return Response.json(
        {
          error: `Repository "${createdName}" was created, but committing README.md failed: ${commitErr.message || commitRes.status}.`,
        },
        { status: commitRes.status },
      )
    }

    if (setId && blueprintId) {
      await markBlueprintPublished(account.id, setId, blueprintId, htmlUrl)
    }

    return Response.json(
      {
        repoUrl: htmlUrl,
        fullName: createdPayload.full_name || `${ownerLogin}/${createdName}`,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.error('GitHub blueprint publish failed', error)
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not publish repository to GitHub.' },
      { status: 502 },
    )
  }
}
