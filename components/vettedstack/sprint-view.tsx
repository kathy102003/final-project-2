'use client'

import { FormEvent, useEffect, useState } from 'react'
import { ArrowUpRight, FolderGit2, LoaderCircle } from 'lucide-react'

type RepoItem = {
  name: string
  full_name: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  pushed_at: string | null
  fork: boolean
  archived: boolean
}

type RankedRepo = {
  fullName: string
  score: number
  roleFit: string
  reason: string
  topUpgrade: string
}

type AuditResult = {
  auditId?: string | null
  targetLabel?: string
  targetUrl?: string
  targetRole: string
  estimatedLoc?: number
  profile: { login: string; name: string | null; html_url: string; bio: string | null; followers: number }
  repositoryCount: number
  repositories: RepoItem[]
  codeEvidenceRepositories: string[]
  languages: Array<{ name: string; count: number }>
  report: {
    surfaceSignal: string
    architecturalDepth: number
    keywordMatch: number
    language: string
    whatDemonstrates: string[]
    seniorityGap: string
    portfolioSummary: string
    projectPotential?: null | {
      topRepository: string | null
      score: number
      reasoning: string
      roleFit: string
      roadmap: Array<{ title: string; detail: string }>
      rankedRepositories?: RankedRepo[]
    }
    recommendations: Array<{ title: string; detail: string }>
  }
  generatedAt?: string
}

type SavedAudit = {
  id: string
  targetLabel: string
  targetUrl: string
  targetRole: string
  createdAt: string
  result: AuditResult
}

export function SprintView({
  initialHandle = '',
  initialTargetRole = '',
}: {
  initialHandle?: string
  initialTargetRole?: string
}) {
  const [profile, setProfile] = useState(initialHandle)
  const [targetRole, setTargetRole] = useState(initialTargetRole)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AuditResult | null>(null)
  const [savedAudits, setSavedAudits] = useState<SavedAudit[]>([])

  async function loadSavedAudits() {
    try {
      const response = await fetch('/api/github-audit', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as { audits?: SavedAudit[] }
      const list = Array.isArray(payload.audits) ? payload.audits : []
      setSavedAudits(list)
      if (list.length > 0) {
        setResult((current) => current ?? list[0].result)
      }
    } catch {
      // Keep interactive form usable even if history cannot be loaded.
    }
  }

  useEffect(() => {
    void loadSavedAudits()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/github-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: profile.trim(),
          targetRole: targetRole.trim(),
        }),
      })
      const payload = (await response.json()) as AuditResult & { error?: string }
      if (!response.ok) throw new Error(payload.error || 'The GitHub profile audit failed.')
      setResult(payload)
      void loadSavedAudits()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The GitHub profile audit failed.')
    } finally {
      setLoading(false)
    }
  }

  const report = result?.report
  const displayTitle = result?.profile?.name || result?.profile?.login || result?.targetLabel || ''
  const profileUrl = result?.profile?.html_url || result?.targetUrl || ''
  const displayLink = profileUrl.replace(/^https?:\/\//, '')

  const potential = report?.projectPotential ?? null
  const rankedRepos = potential?.rankedRepositories ?? []
  const topRepoName = potential?.topRepository || rankedRepos[0]?.fullName || null
  const repoLookup = new Map((result?.repositories ?? []).map((repo) => [repo.full_name, repo]))
  const sampledSet = new Set(result?.codeEvidenceRepositories ?? [])

  return (
    <main className="mx-auto max-w-6xl pb-12">
      <header className="mb-6">
        <p className="eyebrow">SECTION II · CODE DEPTH VERIFICATION</p>
        <h1 className="mt-2 font-serif text-3xl text-[#181715] sm:text-4xl">GitHub Depth Audit</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#5C554C]">
          Crawl every public repository on a GitHub profile, sample source code for architectural depth, and rank the strongest centerpiece projects for your target role.
        </p>
      </header>

      <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
              GITHUB PROFILE
            </span>
            <input
              id="github-profile"
              value={profile}
              onChange={(event) => setProfile(event.target.value)}
              placeholder="github.com/username or username"
              required
              className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none placeholder:text-[#9E9486] focus:border-[#181715]"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
              TARGET ROLE
            </span>
            <input
              id="github-target-role"
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              placeholder="e.g. Backend & Distributed Systems"
              maxLength={120}
              className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none placeholder:text-[#9E9486] focus:border-[#181715]"
            />
          </label>

          <button
            type="submit"
            disabled={loading || !profile.trim()}
            className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 border border-[#181715] bg-[#181715] px-5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] transition hover:bg-[#2E2B26] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <LoaderCircle size={13} className="animate-spin" />}
            {loading ? 'AUDITING…' : 'RUN PROFILE AUDIT'}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
            {error}
          </p>
        )}
      </section>

      {savedAudits.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
            SAVED AUDITS
          </span>
          {savedAudits.map((item) => {
            const isSelected = result?.profile?.html_url === item.targetUrl && result?.generatedAt === item.result?.generatedAt
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setResult(item.result)}
                className={`border px-3 py-1.5 text-xs transition ${
                  isSelected
                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                    : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
                }`}
              >
                @{item.targetLabel} · {item.result?.report?.architecturalDepth ?? 0}/100
              </button>
            )
          })}
        </div>
      )}

      {!result && !loading && (
        <div className="mt-6 border border-dashed border-[#C8BC9F] bg-[#FCFBF8] px-6 py-12 text-center">
          <FolderGit2 size={22} className="mx-auto text-[#8C7245]" />
          <p className="mt-3 font-serif text-2xl text-[#181715]">Ready to audit a GitHub profile</p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-6 text-[#5C554C]">
            Enter a GitHub username or profile URL above to crawl all public repositories, evaluate real architectural depth, and rank your highest-potential projects for your target role.
          </p>
        </div>
      )}

      {result && report && (
        <article className="mt-6 border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5DEC9] pb-6">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                {report.language.toUpperCase()} · {result.repositoryCount} PUBLIC REPOS
                {result.estimatedLoc ? ` · ${Number(result.estimatedLoc).toLocaleString()} LOC SAMPLED` : ''}
              </p>
              <h2 className="mt-1.5 font-serif text-4xl font-normal text-[#181715]">{displayTitle}</h2>
              <a
                href={profileUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs text-[#6B6358] hover:text-[#181715]"
              >
                {displayLink} <ArrowUpRight size={12} />
              </a>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="border border-[#DCD4C3] bg-[#F7F4EC] px-5 py-3.5 text-right">
                <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">SURFACE SIGNAL</p>
                <p className="mt-1 font-serif text-xl uppercase tracking-[0.04em] text-[#181715]">
                  {report.keywordMatch}% KEYWORD MATCH
                </p>
              </div>
              <div className="border border-[#BFA97E] bg-[#FCFBF8] px-5 py-3.5 text-right">
                <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">ARCHITECTURAL DEPTH</p>
                <p className="mt-1 font-serif text-xl uppercase tracking-[0.04em] text-[#181715]">
                  {report.architecturalDepth} / 100 DEPTH
                </p>
              </div>
            </div>
          </div>

          {/* Middle 2-Column Assessment */}
          <div className="grid gap-8 border-b border-[#E5DEC9] py-7 lg:grid-cols-2">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                WHAT YOUR PORTFOLIO DEMONSTRATES
              </p>
              {report.portfolioSummary && (
                <p className="mt-3 text-sm leading-7 text-[#4A443C]">{report.portfolioSummary}</p>
              )}
              {report.whatDemonstrates.length > 0 && (
                <ul className="mt-3 space-y-2 text-sm leading-7 text-[#181715]">
                  {report.whatDemonstrates.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-l-2 border-[#8B4A2B] bg-[#F4F0E7] px-6 py-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8B4A2B]">
                SENIORITY &amp; ROLE CREDIBILITY GAP
              </p>
              <p className="mt-3 text-sm leading-7 text-[#4A443C]">{report.seniorityGap}</p>
            </div>
          </div>

          {/* Project Potential Ranking Section */}
          {(topRepoName || rankedRepos.length > 0) && (
            <section className="border-b border-[#E5DEC9] py-7">
              <div className="mb-5">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  PORTFOLIO PROJECT RANKING · CENTERPIECE POTENTIAL
                </p>
                <h3 className="mt-1.5 font-serif text-2xl text-[#181715]">
                  Highest-Potential Repositories for {result.targetRole || 'Your Target Role'}
                </h3>
              </div>

              {/* #01 Centerpiece Spotlight Card */}
              {topRepoName && potential && (
                <div className="border border-[#BFA97E] bg-[#F7F4EC] p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                          #01 CENTERPIECE CANDIDATE
                        </span>
                        <span className="border border-[#C8BC9F] bg-[#FCFBF8] px-2.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#5C554C]">
                          {potential.roleFit}
                        </span>
                      </div>
                      <a
                        href={`https://github.com/${topRepoName}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 font-serif text-3xl text-[#181715] hover:underline"
                      >
                        {topRepoName} <ArrowUpRight size={17} />
                      </a>
                    </div>

                    <div className="border border-[#BFA97E] bg-[#FCFBF8] px-4 py-2.5 text-right">
                      <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                        CENTERPIECE SCORE
                      </p>
                      <p className="mt-0.5 font-serif text-xl text-[#181715]">
                        {potential.score} / 100 POTENTIAL
                      </p>
                    </div>
                  </div>

                  {/* 3px hairline score bar */}
                  <div className="mt-4 h-[3px] w-full bg-[#E6DFD1]">
                    <div
                      className="h-full bg-[#181715]"
                      style={{ width: `${Math.max(4, Math.min(100, potential.score))}%` }}
                    />
                  </div>

                  <p className="mt-4 max-w-4xl text-xs leading-6 text-[#4A443C]">
                    {potential.reasoning}
                  </p>

                  {potential.roadmap.length > 0 && (
                    <div className="mt-5 border-t border-[#DCD4C3] pt-4">
                      <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                        CENTERPIECE UPGRADE ROADMAP
                      </p>
                      <div className="grid gap-3 md:grid-cols-3">
                        {potential.roadmap.map((step, index) => (
                          <div key={index} className="border border-[#DCD4C3] bg-[#FCFBF8] p-4">
                            <span className="font-serif text-sm text-[#8C7245]">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#181715]">
                              {step.title}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-[#5C554C]">{step.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ranked Project Leaderboard */}
              {rankedRepos.length > 0 && (
                <div className="mt-5 divide-y divide-[#E5DEC9] border border-[#DCD4C3] bg-[#FCFBF8]">
                  {rankedRepos.map((item, index) => {
                    const meta = repoLookup.get(item.fullName)
                    const isStrong = item.score >= 75
                    return (
                      <div key={item.fullName} className="p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex min-w-0 items-baseline gap-3">
                            <span className="font-serif text-xl text-[#8C7245]">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <a
                                  href={meta?.html_url || `https://github.com/${item.fullName}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-serif text-xl text-[#181715] hover:underline"
                                >
                                  {meta?.name || item.fullName} <ArrowUpRight size={13} />
                                </a>
                                {sampledSet.has(item.fullName) && (
                                  <span className="border border-[#C8BC9F] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                                    CODE SAMPLED
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#6B6358]">
                                {item.fullName}
                                {meta?.language ? ` · ${meta.language}` : ''}
                                {typeof meta?.stargazers_count === 'number' ? ` · ★ ${meta.stargazers_count}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-right">
                            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                              {item.roleFit}
                            </span>
                            <span className="font-serif text-xl text-[#181715]">
                              {item.score} / 100
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 h-[3px] w-full bg-[#E6DFD1]">
                          <div
                            className={`h-full ${isStrong ? 'bg-[#181715]' : 'bg-[#8C7245]'}`}
                            style={{ width: `${Math.max(4, Math.min(100, item.score))}%` }}
                          />
                        </div>

                        <p className="mt-3 text-xs leading-6 text-[#4A443C]">{item.reason}</p>
                        <p className="mt-1.5 text-xs text-[#5C554C]">
                          <span className="mr-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                            TOP UPGRADE:
                          </span>
                          {item.topUpgrade}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3-Column Recommended Upgrades */}
          <div className="border-b border-[#E5DEC9] py-7">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              RECOMMENDED ARCHITECTURAL UPGRADES TO CLOSE GAP
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {report.recommendations.map((item, index) => (
                <div key={index} className="border border-[#DCD4C3] bg-[#F8F5EE] p-5">
                  <span className="font-serif text-sm text-[#8C7245]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-2 text-xs font-medium uppercase tracking-[0.1em] text-[#181715]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-6 text-[#5C554C]">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Public Repository Inventory */}
          {result.repositories.length > 0 && (
            <div className="pt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    PUBLIC REPOSITORY INVENTORY
                  </p>
                  <h3 className="mt-1 font-serif text-2xl text-[#181715]">
                    {result.repositoryCount} public repositories
                  </h3>
                </div>
                <p className="text-xs text-[#6B6358]">
                  Deep code evidence sampled from {result.codeEvidenceRepositories.length} repositories
                </p>
              </div>

              {result.languages.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {result.languages.map((language) => (
                    <span
                      key={language.name}
                      className="border border-[#DCD4C3] bg-[#F7F4EC] px-3 py-1 text-xs text-[#4A443C]"
                    >
                      {language.name} · {language.count}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 divide-y divide-[#E5DEC9] border border-[#DCD4C3]">
                {result.repositories.map((repo) => (
                  <div
                    key={repo.full_name}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#F7F4EC]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-medium text-[#181715] hover:underline"
                        >
                          {repo.name} <ArrowUpRight size={12} />
                        </a>
                        {topRepoName === repo.full_name && (
                          <span className="border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                            #1 POTENTIAL
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#5C554C]">
                        {repo.description || repo.language || 'No description'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs text-[#6B6358]">
                      <span>{repo.language || '—'}</span>
                      <span>★ {repo.stargazers_count}</span>
                      {repo.fork && <span className="text-[10px] uppercase tracking-wider">Fork</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      )}
    </main>
  )
}
