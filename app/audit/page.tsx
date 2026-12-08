import Link from 'next/link'
import { LockKeyhole } from 'lucide-react'
import { AppShell } from '@/components/vettedstack/app-shell'
import { SprintView } from '@/components/vettedstack/sprint-view'
import { getAccountSettings } from '@/lib/account-settings'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { extractGitHubHandle } from '@/lib/github-handle'
import { getOnboardingProfile } from '@/lib/onboarding-profile'

export default async function AuditPage() {
  const account = await getAuthSession()

  if (!account) {
    return (
      <AppShell active="/audit">
        <div className="relative mx-auto max-w-6xl py-4">
          {/* Blurred preview matching the real GitHub Depth Audit dossier */}
          <div aria-hidden="true" className="pointer-events-none select-none blur-[6px] opacity-75">
            <div className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5DEC9] pb-6">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    PYTHON · 1,420 LOC
                  </p>
                  <h2 className="mt-1.5 font-serif text-4xl text-[#181715]">mini-search-engine</h2>
                  <p className="mt-1 text-xs text-[#6B6358]">github.com/jvance-dev/mini-search-engine</p>
                </div>
                <div className="flex gap-3">
                  <div className="border border-[#DCD4C3] bg-[#F7F4EC] px-5 py-3.5 text-right">
                    <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">SURFACE SIGNAL</p>
                    <p className="mt-1 font-serif text-xl text-[#181715]">88% KEYWORD MATCH</p>
                  </div>
                  <div className="border border-[#BFA97E] bg-[#FCFBF8] px-5 py-3.5 text-right">
                    <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">ARCHITECTURAL DEPTH</p>
                    <p className="mt-1 font-serif text-xl text-[#181715]">54 / 100 DEPTH</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-8 border-b border-[#E5DEC9] py-7 lg:grid-cols-2">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    WHAT YOUR CODE DEMONSTRATES
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[#181715]">
                    Clean inverted-index construction, BM25 relevance scoring, tokenization pipeline, and solid unit test coverage on static datasets.
                  </p>
                </div>
                <div className="border-l-2 border-[#8B4A2B] bg-[#F4F0E7] px-6 py-5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8B4A2B]">
                    SENIORITY &amp; ROLE CREDIBILITY GAP
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[#4A443C]">
                    Single-threaded indexing and synchronous file I/O demonstrate solid fundamentals, but for Backend Infrastructure roles this signals junior concurrency depth.
                  </p>
                </div>
              </div>

              <div className="pt-7">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  RECOMMENDED ARCHITECTURAL UPGRADES TO CLOSE GAP
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div className="border border-[#DCD4C3] bg-[#F8F5EE] p-5">
                    <span className="font-serif text-sm text-[#8C7245]">01</span>
                    <p className="mt-2 text-xs leading-6 text-[#5C554C]">
                      Replace synchronous disk reads with async chunked I/O and worker-pool shard indexing.
                    </p>
                  </div>
                  <div className="border border-[#DCD4C3] bg-[#F8F5EE] p-5">
                    <span className="font-serif text-sm text-[#8C7245]">02</span>
                    <p className="mt-2 text-xs leading-6 text-[#5C554C]">
                      Add an LRU/Redis query cache layer with TTL invalidation and benchmark p99 query latency.
                    </p>
                  </div>
                  <div className="border border-[#DCD4C3] bg-[#F8F5EE] p-5">
                    <span className="font-serif text-sm text-[#8C7245]">03</span>
                    <p className="mt-2 text-xs leading-6 text-[#5C554C]">
                      Expose a gRPC query endpoint alongside Docker Compose load-testing scripts.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Foreground Unlock Prompt */}
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <section className="mx-auto max-w-lg border border-[#BFA97E] bg-[#FCFBF8]/95 px-8 py-10 text-center">
              <div className="mx-auto grid size-11 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
                <LockKeyhole size={18} />
              </div>
              <p className="mt-5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                ACCOUNT FEATURE · GITHUB DEPTH AUDIT
              </p>
              <h1 className="mt-2 font-serif text-3xl text-[#181715]">
                Unlock architectural code-depth audits.
              </h1>
              <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-[#5C554C]">
                Create a free member account to crawl your public GitHub repositories, inspect code depth beyond surface keywords, and save role-specific upgrade roadmaps.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  href="/login?next=%2Faudit"
                  className="border border-[#181715] bg-[#181715] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                >
                  LOG IN
                </Link>
                <Link
                  href="/register"
                  className="border border-[#C8BC9F] bg-[#FCFBF8] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#181715] hover:border-[#181715]"
                >
                  CREATE ACCOUNT
                </Link>
              </div>
            </section>
          </div>
        </div>
      </AppShell>
    )
  }

  const [profiles, legacyProfile, accountSettings] = await Promise.all([
    listUserProfiles(account.id),
    getOnboardingProfile(),
    getAccountSettings(account.id),
  ])
  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
  const initialHandle = extractGitHubHandle(
    activeProfile?.answers.githubUsername ||
      profiles.find((p) => p.answers.githubUsername)?.answers.githubUsername ||
      legacyProfile?.githubUsername ||
      accountSettings.githubHandle ||
      '',
  )
  const initialTargetRole =
    activeProfile?.answers.roles?.join(', ') || legacyProfile?.roles?.join(', ') || ''
  const initialSkills =
    activeProfile?.answers.loves ?? legacyProfile?.loves ?? []

  return (
    <AppShell active="/audit">
      <SprintView
        key={activeProfile?.id ?? 'none'}
        initialHandle={initialHandle}
        initialTargetRole={initialTargetRole}
        initialSkills={initialSkills}
      />
    </AppShell>
  )
}
