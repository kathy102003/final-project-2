import 'server-only'

import crypto from 'node:crypto'
import { NextRequest } from 'next/server'
import { getAuthSession } from '@/lib/auth-session'
import {
  listUserBlueprints,
  saveUserBlueprintSet,
  type ProjectBlueprint,
} from '@/lib/github-blueprints'

export const runtime = 'nodejs'
export const maxDuration = 60

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'
const model = process.env.OPENAI_MODEL || 'gpt-4o-mini'

const BLUEPRINT_SYSTEM_PROMPT = `You are a Principal Engineering Hiring Manager advising candidates whose GitHub profiles currently lack depth or finished projects.
Recommend 3 distinct, high-signal, buildable portfolio projects tailored to the candidate's target role, stack, and experience level.
Avoid toy clones (no TODO apps, basic weather widgets, or CRUD calculators). Favor practical engineering proof (tests, clear architecture, observability, realistic data models, and deployable setup).

Return ONLY valid JSON matching:
{
  "blueprints": [
    {
      "repoName": "kebab-case-repo-name",
      "title": "Human-readable project title",
      "tagline": "Concise 1-sentence value proposition",
      "difficulty": "Foundational" | "Intermediate" | "Stretch",
      "estimatedHours": "12-16 hrs",
      "whyItStandsOut": "Why hiring managers for this target role care about this project",
      "techStack": ["TypeScript", "PostgreSQL", "Docker"],
      "architectureHighlights": ["Concise architectural bullet 1", "Concise architectural bullet 2", "Concise architectural bullet 3"],
      "milestones": ["Phase 1 deliverable", "Phase 2 deliverable", "Phase 3 deliverable"],
      "readmeMarkdown": "# Project Title\\n\\nComplete, publication-ready GitHub README.md covering Overview, Problem Statement, Tech Stack table/list, Architecture & Key Engineering Decisions, Local Setup, Testing Plan, and Build Roadmap."
    }
  ]
}
Keep each readmeMarkdown well-formatted with clean Markdown headings and bullet lists.`

function sanitizeRepoName(raw: unknown, fallbackIndex: number): string {
  const base = typeof raw === 'string' ? raw.toLowerCase() : ''
  const slug = base
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug.length >= 3 ? slug : `portfolio-blueprint-${fallbackIndex + 1}`
}

function cleanText(raw: unknown, fallback: string, max: number): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  return trimmed ? trimmed.slice(0, max) : fallback
}

function cleanList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems)
}

export async function GET() {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to view saved blueprints.' }, { status: 401 })
  const blueprintSets = await listUserBlueprints(account.id)
  return Response.json({ blueprintSets }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  const account = await getAuthSession()
  if (!account) return Response.json({ error: 'Sign in to generate project blueprints.' }, { status: 401 })

  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    return Response.json(
      { error: 'Blueprint generation requires OPENAI_API_KEY in server environment variables.' },
      { status: 503 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const targetRole = cleanText(obj.targetRole, 'Software Engineer', 120)
  const experienceLevel = cleanText(obj.experienceLevel, 'Junior / New Grad', 80)
  const focusArea = cleanText(obj.focusArea, '', 140)
  const skills = Array.isArray(obj.skills)
    ? cleanList(obj.skills, 15, 50)
    : typeof obj.skills === 'string'
      ? obj.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 15)
      : []

  try {
    const aiResponse = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: BLUEPRINT_SYSTEM_PROMPT },
          {
            role: 'user',
            content: JSON.stringify({
              targetRole,
              experienceLevel,
              skills: skills.length > 0 ? skills : ['TypeScript', 'Python', 'SQL'],
              focusArea: focusArea || 'Practical production engineering',
            }),
          },
        ],
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(45_000),
    })

    const payload = (await aiResponse.json()) as {
      choices?: Array<{ message?: { content?: string } }>
      error?: { message?: string }
    }
    if (!aiResponse.ok) {
      throw new Error(payload.error?.message || `OpenAI returned ${aiResponse.status}`)
    }
    const content = payload.choices?.[0]?.message?.content
    if (!content) {
      throw new Error('Blueprint generator returned an empty response.')
    }

    const parsed = JSON.parse(content) as { blueprints?: Array<Record<string, unknown>> }
    const rawList = Array.isArray(parsed.blueprints) ? parsed.blueprints.slice(0, 3) : []
    if (rawList.length === 0) {
      throw new Error('Could not generate valid project blueprints. Please try again.')
    }

    const blueprints: ProjectBlueprint[] = rawList.map((item, idx) => {
      const title = cleanText(item.title, `Blueprint Project ${idx + 1}`, 120)
      const tagline = cleanText(item.tagline, 'Production-oriented portfolio build.', 240)
      const techStack = cleanList(item.techStack, 10, 40)
      const architectureHighlights = cleanList(item.architectureHighlights, 5, 220)
      const milestones = cleanList(item.milestones, 5, 220)
      const defaultReadme = `# ${title}\n\n${tagline}\n\n## Tech Stack\n${(techStack.length > 0 ? techStack : skills).map((s) => `- ${s}`).join('\n')}\n\n## Architecture & Milestones\n${milestones.map((m, mi) => `${mi + 1}. ${m}`).join('\n')}\n`

      return {
        id: crypto.randomUUID(),
        repoName: sanitizeRepoName(item.repoName, idx),
        title,
        tagline,
        difficulty: cleanText(item.difficulty, 'Intermediate', 40),
        estimatedHours: cleanText(item.estimatedHours, '12-18 hrs', 40),
        whyItStandsOut: cleanText(
          item.whyItStandsOut,
          `Demonstrates real engineering depth relevant to ${targetRole}.`,
          400,
        ),
        techStack: techStack.length > 0 ? techStack : skills.slice(0, 6),
        architectureHighlights,
        milestones,
        readmeMarkdown:
          typeof item.readmeMarkdown === 'string' && item.readmeMarkdown.trim()
            ? item.readmeMarkdown.trim().slice(0, 12_000)
            : defaultReadme,
        publishedUrl: null,
      }
    })

    const savedSet = await saveUserBlueprintSet(account.id, {
      targetRole,
      experienceLevel,
      focusArea,
      skills,
      blueprints,
    })

    return Response.json({ set: savedSet }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('GitHub blueprint generation failed', error)
    return Response.json(
      { error: error instanceof Error ? error.message : 'Could not generate project blueprints.' },
      { status: 502 },
    )
  }
}
