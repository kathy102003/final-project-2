'use client'

import { FormEvent, useState } from 'react'
import { ArrowRight, BadgeCheck, Check, ChevronRight, Code2, GitBranch, GitFork, LoaderCircle, LockKeyhole, Search, ShieldCheck, Star, X } from 'lucide-react'

type CheckState = 'idle' | 'running' | 'passed' | 'failed'
type AuditItem = { label: string; detail: string; points: number; max: number }
type RepositoryMetadata = {
  name: string
  full_name: string
  html_url: string
  description: string | null
  homepage: string | null
  default_branch: string
  stargazers_count: number
  forks_count: number
  open_issues_count: number
  pushed_at: string
  license: { spdx_id?: string } | null
  language: string | null
}

const initialItems: AuditItem[] = [
  { label: 'README', detail: 'Waiting for repository analysis', points: 0, max: 15 },
  { label: 'Documentation', detail: 'Waiting for repository analysis', points: 0, max: 10 },
  { label: 'Tests', detail: 'Waiting for repository analysis', points: 0, max: 15 },
  { label: 'CI automation', detail: 'Waiting for repository analysis', points: 0, max: 10 },
  { label: 'Dependency setup', detail: 'Waiting for repository analysis', points: 0, max: 10 },
  { label: 'Project structure', detail: 'Waiting for repository analysis', points: 0, max: 15 },
  { label: 'Recent maintenance', detail: 'Waiting for repository analysis', points: 0, max: 10 },
  { label: 'Repository metadata', detail: 'Waiting for repository analysis', points: 0, max: 15 },
]

export function SprintView() {
  const [repo, setRepo] = useState('')
  const [states, setStates] = useState<CheckState[]>(['idle', 'idle', 'idle'])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const [metadata, setMetadata] = useState<RepositoryMetadata | null>(null)
  const [languages, setLanguages] = useState<string[]>([])
  const [items, setItems] = useState<AuditItem[]>(initialItems)

  async function auditRepository(event: FormEvent<HTMLFormElement>) {
    event.preventEvent?.()
  }

  async function runAudit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMetadata(null)
    setLanguages([])
    setScore(null)
    setItems(initialItems)

    const match = repo.trim().match(/^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/?(?:\.git)?$/i)
    if (!match) {
      setError('Enter a public repository URL, like https://github.com/vercel/next.js')
      return
    }

    const [, owner, rawRepository] = match
    const repository = rawRepository.replace(/\.git$/i, '')
    setLoading(true)
    setStates(['running', 'idle', 'idle'])

    try {
      const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'VettedStack-Audit' }
      const metadataResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}`, { headers, signal: AbortSignal.timeout(12000) })
      if (!metadataResponse.ok) throw new Error(metadataResponse.status === 404 ? 'Repository not found or not public.' : `GitHub returned ${metadataResponse.status}. Try again shortly.`)
      const repoMetadata = await metadataResponse.json() as RepositoryMetadata
      setMetadata(repoMetadata)

      const [treeResponse, languageResponse] = await Promise.all([
        fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/git/trees/${encodeURIComponent(repoMetadata.default_branch)}?recursive=1`, { headers, signal: AbortSignal.timeout(12000) }),
        fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/languages`, { headers, signal: AbortSignal.timeout(12000) }),
      ])
      if (!treeResponse.ok) throw new Error(`Couldn’t inspect this repository’s file tree (GitHub ${treeResponse.status}).`)

      const tree = await treeResponse.json() as { tree: Array<{ path: string; type: string }> }
      const languageData = languageResponse.ok ? await languageResponse.json() as Record<string, number> : {}
      const paths = tree.tree.filter((item) => item.type === 'blob').map((item) => item.path.toLowerCase())
      const topLanguages = Object.entries(languageData).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name)
      setLanguages(topLanguages)
      setStates(['passed', 'running', 'idle'])

      const has = (pattern: RegExp) => paths.some((path) => pattern.test(path))
      const readme = has(/(^|\/)(readme)(\.[^/]*)?$/)
      const docs = has(/(^|\/)(docs?|documentation)(\/|$)|(^|\/)(changelog|contributing)(\.[^/]*)?$/)
      const tests = has(/(^|\/)(__tests__|test|tests|spec)(\/|$)|\.(test|spec)\.[^.]+$/)
      const ci = has(/(^|\/)(\.github\/workflows|\.gitlab-ci\.yml|jenkinsfile|azure-pipelines\.yml)(\/|$)/)
      const dependencies = has(/(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|pyproject\.toml|requirements[^/]*\.txt|go\.mod|cargo\.toml|gemfile)$/)
      const sourceStructure = has(/(^|\/)(src|app|lib|components|server|client|api)(\/|$)/)
      const hasDescription = Boolean(repoMetadata.description?.trim())
      const hasHomepage = Boolean(repoMetadata.homepage?.trim())
      const hasLicense = Boolean(repoMetadata.license)

      const auditItems: AuditItem[] = [
        { label: 'README', detail: readme ? 'README found at the repository root or in a project directory' : 'No README file detected', points: readme ? 15 : 0, max: 15 },
        { label: 'Documentation', detail: docs ? 'Documentation or changelog conventions found' : 'Limited documentation structure found', points: docs ? 10 : 3, max: 10 },
        { label: 'Tests', detail: tests ? 'Test or spec files were detected' : 'No test directories or test files detected', points: tests ? 15 : 0, max: 15 },
        { label: 'CI automation', detail: ci ? 'Continuous-integration configuration found' : 'No CI workflow configuration detected', points: ci ? 10 : 0, max: 10 },
        { label: 'Dependency setup', detail: dependencies ? 'Dependency manifest or lockfile found' : 'No recognized dependency setup detected', points: dependencies ? 10 : 3, max: 10 },
        { label: 'Project structure', detail: sourceStructure ? 'Organized source directories detected' : 'No conventional source layout detected', points: sourceStructure ? 15 : 5, max: 15 },
        { label: 'Recent maintenance', detail: repoMetadata.pushed_at ? `Last push: ${new Date(repoMetadata.pushed_at).toLocaleDateString()}` : 'Push date unavailable', points: repoMetadata.pushed_at && Date.now() - new Date(repoMetadata.pushed_at).getTime() < 180 * 24 * 60 * 60 * 1000 ? 10 : 5, max: 10 },
        { label: 'Repository metadata', detail: `${hasDescription ? 'Description, ' : ''}${hasHomepage ? 'homepage, ' : ''}${hasLicense ? 'license' : 'no license'} detected`, points: (hasDescription ? 5 : 0) + (hasHomepage ? 5 : 0) + (hasLicense ? 5 : 0), max: 15 },
      ]

      setItems(auditItems)
      setStates(['passed', 'passed', 'running'])
      await new Promise((resolve) => window.setTimeout(resolve, 350))
      setStates(['passed', 'passed', 'passed'])
      setScore(auditItems.reduce((total, item) => total + item.points, 0))
      setRepo(repoMetadata.html_url)
    } catch (caught) {
      setStates((current) => current.map((state) => state === 'running' ? 'failed' : state))
      setError(caught instanceof Error ? caught.message : 'The repository audit failed. Please retry.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-7">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#897B70]">Portfolio evidence</span>
        <a href="https://github.com" target="_blank" rel="noreferrer" className="text-xs text-[#6E6258] underline underline-offset-4">GitHub</a>
      </div>

      <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <article className="rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-6 sm:p-8">
          <div className="grid size-11 place-items-center rounded-xl border border-[#D5DFD1] bg-[#E8EFE7] text-[#4A5D4E]"><ShieldCheck size={20} /></div>
          <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">GitHub Audit</p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Turn your repository into evidence.</h1>
          <p className="mt-4 text-sm leading-7 text-[#786B61]">VettedStack reads public repository metadata and file structure to show how clearly your work demonstrates engineering practice.</p>
          <div className="mt-6 rounded-xl border border-[#E2D9C8] bg-[#FAF7F0] p-4 text-xs leading-5 text-[#786B61]"><LockKeyhole size={14} className="mr-2 inline" /> Read-only analysis of public metadata and file names. Repositories are never executed or cloned.</div>
        </article>

        <article className="rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-6 sm:p-8">
          <div className="flex items-start justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">Repository analyzer</p><h2 className="mt-2 font-serif text-2xl">Audit a public repository</h2></div><Code2 size={20} className="text-[#8E9A88]" /></div>
          <form onSubmit={runAudit} className="mt-6">
            <label htmlFor="repo-url" className="mb-2 block text-xs font-bold text-[#51443E]">GitHub repository URL</label>
            <div className="flex items-center gap-2 rounded-xl border border-[#DDD3C4] bg-[#FCFAF5] p-1.5 pl-3 focus-within:border-[#8E9A88]">
              <Search size={15} className="shrink-0 text-[#9A8F83]" />
              <input id="repo-url" value={repo} onChange={(event) => setRepo(event.target.value)} placeholder="https://github.com/you/project" className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#51443E] outline-none placeholder:text-[#B5AA9C]" />
              <button type="submit" disabled={loading} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#4A5D4E] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60">{loading ? <LoaderCircle size={13} className="animate-spin" /> : null}{loading ? 'Auditing' : 'Run audit'}<ChevronRight size={13} /></button>
            </div>
          </form>
          <button type="button" onClick={() => setRepo('https://github.com/vercel/next.js')} className="mt-3 text-xs font-bold text-[#6E7F6B] underline underline-offset-4">Try a sample repository</button>
          {error && <p role="alert" className="mt-4 rounded-lg border border-[#E8C9AD] bg-[#FFF7ED] px-4 py-3 text-xs text-[#A34F20]">{error}</p>}

          <div className="mt-6 space-y-2">
            {items.map((item, index) => {
              const state = score === null ? states[index < 3 ? index : 0] : 'passed'
              return <div key={item.label} className="flex items-start gap-3 rounded-xl border border-[#EEE5D8] px-3 py-3"><span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${state === 'passed' || score !== null ? 'bg-[#E8EFE7] text-[#4A5D4E]' : state === 'running' ? 'bg-[#EEE6DA] text-[#7A6D60]' : state === 'failed' ? 'bg-[#FFF0E7] text-[#A34F20]' : 'border border-[#DDD3C4] text-[#B5AA9C]'}`}>{state === 'passed' || score !== null ? <Check size={11} /> : state === 'running' ? <LoaderCircle size={11} className="animate-spin" /> : state === 'failed' ? <X size={11} /> : <span className="text-[9px]">{index + 1}</span>}</span><div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><span className="text-xs font-bold text-[#51443E]">{item.label}</span><span className="text-[10px] text-[#897B70]">{score === null ? `${item.max} pts` : `${item.points}/${item.max}`}</span></div><p className="mt-1 text-[11px] leading-5 text-[#897B70]">{item.detail}</p></div></div>
            })}
          </div>

          {metadata && score !== null && (
            <div className="mt-5 rounded-xl border border-[#D5DFD1] bg-[#F5F8F3] p-4">
              <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#897B70]">Audit result</p><h3 className="mt-1 font-serif text-xl">{metadata.full_name}</h3></div><div className="text-right"><span className="font-serif text-3xl text-[#4A5D4E]">{score}</span><span className="text-xs text-[#897B70]">/100</span></div></div>
              <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-[#786B61]"><span className="inline-flex items-center gap-1"><Star size={12} /> {metadata.stargazers_count} stars</span><span className="inline-flex items-center gap-1"><GitFork size={12} /> {metadata.forks_count} forks</span><span className="inline-flex items-center gap-1"><GitBranch size={12} /> {metadata.default_branch}</span></div>
              {languages.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{languages.map((language) => <span key={language} className="rounded-full border border-[#DED5C8] bg-[#FFFDF9] px-2 py-1 text-[10px] text-[#786B61]">{language}</span>)}</div>}
              <a href={metadata.html_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#4A5D4E]">View on GitHub <ArrowRight size={13} /></a>
            </div>
          )}
        </article>
      </section>
    </main>
  )
}
