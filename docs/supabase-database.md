# VettedStack database: inventory and integration notes

## What was checked

Reviewed the source and schema declared on branch `sohaila`. This is a repository-level check, not a live query against the configured Supabase project: the repository does not provide database credentials, and no secret was requested or accessed. Therefore live table existence cannot be confirmed from GitHub alone. The migration is idempotent (`CREATE TABLE/INDEX IF NOT EXISTS`, category seed `ON CONFLICT DO NOTHING`) and preserves existing rows.

The app connects to PostgreSQL/Supabase through server-only `DATABASE_URL` using `pg` and Drizzle (`lib/db/index.ts`). Its declared/runtime-created tables are:

- `auth_accounts`: `id`, `email`, `name`, `password_hash`, `created_at` (runtime-created by the app).
- `auth_sessions`: `token_hash`, `account_id`, `expires_at` (runtime-created by the app).
- `onboarding_profiles`: `user_id`, JSONB `answers`, `updated_at` (declared in `lib/db/schema.ts`). Existing answers include `roles`, but they do not have a dedicated job-category/subcategory or custom desired-title structure.
- `job_sightings`: `job_id`, `seen_count`, `first_seen_at`, `last_seen_at` (created at runtime by the AI workflow).

No job-listing, job-category assignment, dedicated job-preference, improvement-plan, or plan-progress tables are declared in the inspected branch. There is also no n8n integration/configuration in the inspected source. This inventory cannot establish whether similarly named tables already exist in the live Supabase database.

## Required schema in the migration

`supabase/migrations/202612070001_vettedstack_jobs_preferences_plans.sql` adds the missing database structures without modifying or dropping existing tables:

- `job_categories`: a parent-child taxonomy, seeded with the two top-level rows `Business` and `Technology`; subcategories can be added as children.
- `jobs`: normalized listing details, unique by `(source, external_id)` to make ingestion repeatable.
- `job_category_assignments`: links each job to one or more categories/subcategories.
- `user_job_preferences`: one row per existing app account, including an array of user-entered `desired_titles` and update timestamp.
- `user_preferred_categories`: one row per selected category/subcategory, supporting multiple selections.
- `improvement_plans`: per-user personalized plans, optionally linked to a job, with JSONB plan content and lifecycle status.
- `improvement_plan_progress`: per-step progress, notes, status, and percent complete.

Existing tables/columns that remain in use: `auth_accounts.id` is the account foreign-key target; `onboarding_profiles.answers` continues to preserve existing onboarding data; `job_sightings` remains separate and unchanged. The migration expects `public.auth_accounts` to have been initialized by the existing app before execution and fails with an explicit instruction if it is absent. It does not inspect the live database or claim any tables are absent there.

## How the website should use it

The website should continue authenticating through its current server-side session and account ID. On preference save, upsert `user_job_preferences` and replace that user's selected rows in `user_preferred_categories` within a transaction. Store user-created subcategories under the appropriate main category in `job_categories`; category IDs, rather than user-provided strings, should be saved for selections. Ingest job results into `jobs` with an upsert on `(source, external_id)`, then upsert category links. To retrieve relevant jobs, join the user's selected category IDs to `job_category_assignments` (and optionally match `desired_titles` against `jobs.title`), returning only listings that meet the user's preference criteria. Save or update plans scoped to the signed-in user's account ID and write step updates to `improvement_plan_progress`.

The migration creates database structures only. The existing job search currently returns live SerpApi results and does not persist them, while the existing onboarding save currently stores its JSON answers; website handlers still need to be updated separately to read/write these new tables.

## How n8n should use it

An n8n workflow can use a PostgreSQL node connected to the Supabase Postgres endpoint to ingest/refresh `jobs`, upsert category assignments, and run preference-based retrieval for personalized recommendations. Use parameterized SQL and conflict keys, not ad-hoc table creation. For safety, provide n8n a dedicated least-privilege database role limited to the required job ingestion/read operations; keep user preference and plan writes behind authenticated website/server routes unless n8n has a separately authorized user-scoped workflow. Store connection credentials in n8n's encrypted credentials, never in workflow JSON, Git, browser code, or `NEXT_PUBLIC_*` environment variables. The website's current auth is a custom `auth_accounts`/session system, not Supabase Auth, so do not assume `auth.uid()` is available for those users.

## Applying and checking

First verify the Supabase project/branch environment and inspect its existing tables/columns in the Supabase SQL editor or through a trusted Postgres connection, comparing with the inventory above. Review backups and permissions, then apply the migration with a migration-owner role. Do not paste or commit any database URL, password, anon key, or service-role key. Confirm the new tables and indexes after applying. This SQL migration does not enable RLS or add application authorization; direct Postgres access must remain server-side and narrowly permissioned.
