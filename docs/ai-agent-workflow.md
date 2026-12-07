# AI job-analysis workflow

The server-side `/api/agent-workflow` endpoint runs the VettedStack job workflow for an authenticated user and a job returned by the existing SerpApi search route.

## Server environment

- `OPENAI_API_KEY` — secret OpenAI API key
- `OPENAI_MODEL` — optional model override (defaults to `gpt-4o-mini`)
- `SERPAPI_KEY` — already used by the live job search; also powers company research
- `DATABASE_URL` — PostgreSQL/Supabase connection already used by the app

Never expose these as `NEXT_PUBLIC_*` variables. Set them in Vercel server environment variables and redeploy.

## Workflow and branches

1. Ghost-Job Auditor uses the job's age/description and the previous audit count from `job_sightings` in PostgreSQL. The route creates that table automatically and increments it for each workflow run.
2. Risk score `>= 70` flags the job and stops the workflow.
3. Otherwise, Company Researcher searches Google via SerpApi and summarizes the returned evidence with source links.
4. Fit & Benchmarker compares onboarding-selected skills to the posting. Code compares the candidate's deterministic skill-overlap score to 25 fixed sample peers and computes the percentile.
5. Match score `>= 75` OR percentile `>= 80` generates evidence-grounded application talking points. The lower-fit branch returns the missing skills and `nextStep: "bridge-agent-pending"`; the Bridge Project Architect is intentionally a later implementation phase.

The orchestration is custom server-side TypeScript; each named agent has its own role-specific model call, and the route controls the conditional branches. Request JSON must contain a `job` object with `id`, `title`, `company`, `description`, `posted`, and optionally `location`/`applyUrl`. The current endpoint requires sign-in and a saved onboarding profile.
