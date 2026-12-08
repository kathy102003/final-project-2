'use client'

import { FormEvent, useState } from 'react'
import { ArrowRight, LoaderCircle, Search, ShieldCheck } from 'lucide-react'

type AuditResult = {
  profile: { login: string; name: string | null; html_url: string; bio: string | null; followers: number }
  repositoryCount: number
  repositories: Array<{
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
  }>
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
    recommendations: Array<{ title: string; detail: string }>
  }
}

export function SprintView() {
  const [profile, setProfile] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AuditResult | null>(null)

  async function runAudit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch('/api/github-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'The GitHub Audit failed.')
      setResult(payload as AuditResult)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The GitHub Audit failed.')
    } finally {
      setLoading(false)
    }
  }

  const report = result?.report

  return (
    <main className="mx-auto max-w-5xl pb-10">
      <section className="rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">GitHub Portfolio Audit</p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Turn public code into evidence.</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#786B61]">Review a developer’s complete public repository inventory, with deeper code samples from selected repositories.</p>
          </div>
          <div className="hidden size-11 shrink-0 place-items-center rounded-xl border border-[#D5DFD1] bg-[#E8EFE7] text-[#4A5D4E] sm:grid"><ShieldCheck size={20} /></div>
        </div>

        <form onSubmit={runAudit} className="mt-6">
          <label htmlFor="github-profile" className="mb-2 block text-xs font-bold text-[#51443E]">GitHub username or profile URL</label>
          <div className="flex items-center gap-2 rounded-xl border border-[#DDD3C4] bg-[#FCFAF5] p-1.5 pl-3 focus-within:border-[#8E9A88]">
            <Search size={15} className="shrink-0 text-[#9A8F83]" />
            <input id="github-profile" value={profile} onChange={(event) => setProfile(event.target.value)} placeholder="github.com/username" required className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#51443E] outline-none placeholder:text-[#B5AA9C]" />
            <button type="submit" disabled={loading} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#4A5D4E] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60">
              {loading && <LoaderCircle size={13} className="animate-spin" />}{loading ? 'Analyzing' : 'Run audit'}
            </button>
          </div>
        </form>
        {error && <p role="alert" className="mt-4 rounded-lg border border-[#E8C9AD] bg-[#FFF7ED] px-4 py-3 text-xs text-[#A34F20]">{error}</p>}

        {result && report && (
          <article className="mt-8 border-t border-[#E7DED1] pt-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">Portfolio evidence</p>
                <h2 className="mt-1 font-serif text-2xl">{result.profile.name || result.profile.login}</h2>
                {result.profile.bio && <p className="mt-1 max-w-2xl text-sm text-[#786B61]">{result.profile.bio}</p>}
              </div>
              <a href={result.profile.html_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A5D4E]">@{result.profile.login} <ArrowRight size={13} /></a>
            </div>

            <p className="mt-5 text-sm leading-6 text-[#51443E]">{report.portfolioSummary}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E6DED2] bg-[#FAF7F0] p-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">Public repositories</p><p className="mt-2 font-serif text-3xl text-[#4A5D4E]">{result.repositoryCount}</p></div>
              <div className="rounded-xl border border-[#E6DED2] bg-[#FAF7F0] p-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">Architectural depth</p><p className="mt-2 font-serif text-3xl text-[#4A5D4E]">{report.architecturalDepth}<span className="text-sm text-[#897B70]"> / 100</span></p></div>
              <div className="rounded-xl border border-[#E6DED2] bg-[#FAF7F0] p-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">Portfolio signal</p><p className="mt-2 text-sm font-bold text-[#51443E]">{report.surfaceSignal}</p></div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">{result.languages.map((language) => <span key={language.name} className="rounded-full border border-[#E6DED2] bg-[#FAF7F0] px-3 py-1.5 text-xs text-[#51443E]">{language.name} · {language.count} {language.count === 1 ? 'repo' : 'repos'}</span>)}</div>

            <div className="mt-6"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">What the portfolio demonstrates</p><ul className="mt-3 space-y-2">{report.whatDemonstrates.map((item, index) => <li key={index} className="border-l-2 border-[#9BAA95] pl-3 text-sm leading-6 text-[#786B61]">{item}</li>)}</ul></div>
            <div className="mt-7 rounded-xl border border-[#E8C9AD] bg-[#FFF9F2] p-5"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A34F20]">Seniority & role credibility gap</p><p className="mt-2 text-sm leading-7 text-[#51443E]">{report.seniorityGap}</p></div>

            {report.recommendations.length > 0 && <div className="mt-7"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">Recommended next steps</p><div className="mt-3 space-y-2">{report.recommendations.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border border-[#E6DED2] px-4 py-4 sm:grid-cols-[44px_1fr]"><span className="font-serif text-xl text-[#9A8F83]">{String(index + 1).padStart(2, '0')}</span><div><h3 className="text-sm font-bold text-[#51443E]">{item.title}</h3><p className="mt-1 text-sm leading-6 text-[#786B61]">{item.detail}</p></div></div>)}</div></div>}

            <div className="mt-8"><div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-serif text-xl">All public repositories</h3><p className="text-xs text-[#897B70]">Code samples deeply inspected in {result.codeEvidenceRepositories.length} repositories</p></div><div className="mt-3 divide-y divide-[#E7DED1] rounded-xl border border-[#E6DED2]">{result.repositories.map((repository) => <div key={repository.full_name} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><a href={repository.html_url} target="_blank" rel="noreferrer" className="text-sm font-bold text-[#4A5D4E] hover:underline">{repository.name}</a><p className="mt-0.5 truncate text-xs text-[#786B61]">{repository.description || repository.language || 'No description'}</p></div><div className="flex shrink-0 items-center gap-3 text-xs text-[#897B70]"><span>{repository.language || '—'}</span><span>★ {repository.stargazers_count}</span>{repository.fork && <span>Fork</span>}</div></div>)}</div></div>
          </article>
        )}
      </section>
    </main>
  )
}
