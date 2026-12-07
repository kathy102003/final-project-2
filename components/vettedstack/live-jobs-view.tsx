'use client'

import { FormEvent, useMemo, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Clock3, MapPin, Search, Sparkles } from 'lucide-react'

type LiveJob = {
  id: string
  title: string
  company: string
  location: string
  description: string
  posted: string
  scheduleType: string
  salary: string
  source: string
  logo: string | null
  applyUrl: string | null
}

type WorkflowResult = {
  status: 'flagged' | 'clear'
  branch: 'ghost-risk' | 'strong-fit' | 'bridge-project'
  priorSightings: number
  audit: { riskScore: number; reasons: string[]; confidence: string }
  companyBrief: null | {
    summary: string
    products: string[]
    stage: string
    recentNews: string[]
    techStack: string[]
    sources: Array<{ title: string; snippet: string; link: string }>
  }
  fit: null | {
    matchScore: number
    requiredSkills: string[]
    missingSkills: string[]
    strengths: string[]
    rationale: string
  }
  percentile: number | null
  talkingPoints: string[]
  nextStep: 'stop' | 'application-talking-points' | 'bridge-agent-pending'
}

type SearchResponse = {
  jobs?: LiveJob[]
  source?: string
  fetchedAt?: string
  error?: string
}

type AnalysisResponse = {
  result?: WorkflowResult
  error?: string
}

function shortDescription(description: string, maxLength = 260) {
  const oneLine = description.replace(/\s+/g, ' ').trim()
  if (oneLine.length <= maxLength) return oneLine
  return `${oneLine.slice(0, maxLength).trim()}…`
}

export function LiveJobsView() {
  const [query, setQuery] = useState('software engineer')
  const [location, setLocation] = useState('United States')
  const [jobs, setJobs] = useState<LiveJob[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState('')
  const [source, setSource] = useState('')
  const [fetchedAt, setFetchedAt] = useState('')
  const [filter, setFilter] = useState('')
  const [analyzingId, setAnalyzingId] = useState<string | null>(null)
  const [analyses, setAnalyses] = useState<Record<string, WorkflowResult>>({})
  const [analysisErrors, setAnalysisErrors] = useState<Record<string, string>>({})

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSearching(true)
    setError('')

    try {
      const response = await fetch('/api/trigger-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, location }),
      })
      const data = await response.json() as SearchResponse
      if (!response.ok) throw new Error(data.error || 'Could not search live jobs.')
      setJobs(data.jobs || [])
      setSource(data.source || 'Live job search')
      setFetchedAt(data.fetchedAt || '')
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Something went wrong.')
      setJobs([])
    } finally {
      setIsSearching(false)
    }
  }

  async function analyzeJob(job: LiveJob) {
    setAnalyzingId(job.id)
    setAnalysisErrors((current) => ({ ...current, [job.id]: '' }))
    try {
      const response = await fetch('/api/agent-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job }),
      })
      const data = await response.json() as AnalysisResponse
      if (!response.ok || !data.result) throw new Error(data.error || 'Could not analyze this job.')
      setAnalyses((current) => ({ ...current, [job.id]: data.result as WorkflowResult }))
    } catch (analysisError) {
      setAnalysisErrors((current) => ({ ...current, [job.id]: analysisError instanceof Error ? analysisError.message : 'Could not analyze this job.' }))
    } finally {
      setAnalyzingId(null)
    }
  }

  const visibleJobs = useMemo(() => {
    const normalized = filter.trim().toLowerCase()
    if (!normalized) return jobs
    return jobs.filter((job) => `${job.title} ${job.company} ${job.location} ${job.description}`.toLowerCase().includes(normalized))
  }, [filter, jobs])

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="eyebrow"><span className="eyebrow-dot" /> LIVE JOB SEARCH</div>
          <h1 className="mt-3 font-serif text-3xl font-normal tracking-[-0.055em] text-zinc-900 sm:text-[40px]">A shortlist with <em className="text-emerald-800">intention.</em></h1>
          <p className="mt-2.5 text-sm leading-6 text-zinc-600">Search current Google Jobs listings and run VettedStack’s evidence-led analysis.</p>
        </div>
        <div className="rounded-xl border border-[#e2d9c8] bg-[#fffdf9] px-4 py-3 text-sm text-[#6b5e57]">
          <span className="font-medium text-[#2c221e]">Source</span> Google Jobs via SerpApi
        </div>
      </section>

      <form onSubmit={handleSearch} className="grid gap-3 rounded-2xl border border-[#e2d9c8] bg-[#fffdf9] p-4 sm:grid-cols-[1fr_1fr_auto] sm:p-5">
        <label className="flex items-center gap-2 rounded-lg border border-[#ded5c8] bg-white px-3 text-sm text-[#786b61]">
          <BriefcaseBusiness size={16} aria-hidden="true" />
          <input aria-label="Job title or keywords" className="min-w-0 flex-1 bg-transparent py-3 text-[#2c221e] outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Job title or keywords" required maxLength={120} />
        </label>
        <label className="flex items-center gap-2 rounded-lg border border-[#ded5c8] bg-white px-3 text-sm text-[#786b61]">
          <MapPin size={16} aria-hidden="true" />
          <input aria-label="Location" className="min-w-0 flex-1 bg-transparent py-3 text-[#2c221e] outline-none" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location, e.g. Remote" maxLength={100} />
        </label>
        <button type="submit" disabled={isSearching || !query.trim()} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#4a5d4e] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3f5343] disabled:cursor-not-allowed disabled:opacity-60">
          <Sparkles size={16} aria-hidden="true" /> {isSearching ? 'Searching…' : 'Find Jobs'}
        </button>
      </form>

      {error && <p role="alert" className="rounded-lg border border-[#e8c9ad] bg-[#fdf0e4] p-4 text-sm text-[#8b3c18]">{error}</p>}

      {jobs.length > 0 && (
        <section>
          <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="eyebrow">LIVE RESULTS</div><h2 className="mt-2 text-xl font-semibold">{visibleJobs.length} jobs found</h2></div>
            <label className="search-wrap"><Search size={15} className="shrink-0" /><input aria-label="Filter live jobs" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter results" maxLength={100} /></label>
          </div>
          <div className="job-grid">
            {visibleJobs.map((job) => {
              const analysis = analyses[job.id]
              const analysisError = analysisErrors[job.id]
              return (
                <article key={job.id} className="job-card">
                  <div className="flex items-start gap-4">
                    {job.logo ? <img src={job.logo} alt="" className="size-11 shrink-0 rounded-xl border border-[#e2d9c8] object-contain" /> : <div className="company-mark shrink-0" aria-hidden="true">{job.company.slice(0, 1).toUpperCase()}</div>}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold text-[#2c221e]">{job.title}</h3>
                      <p className="mt-1 font-medium text-[#4a5d4e]">{job.company}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#786b61]">
                        <span className="inline-flex items-center gap-1"><MapPin size={14} />{job.location}</span>
                        <span className="inline-flex items-center gap-1"><Clock3 size={14} />{job.posted}</span>
                        {job.scheduleType && <span>{job.scheduleType}</span>}
                        {job.salary && <span>{job.salary}</span>}
                      </div>
                      {job.description && <p className="mt-3 text-sm leading-6 text-[#6b5e57]">{shortDescription(job.description)}</p>}

                      {analysis && (
                        <div className="mt-4 rounded-xl border border-[#e1dacd] bg-[#fbfaf6] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <strong className="text-sm text-[#2c221e]">{analysis.status === 'flagged' ? 'Ghost-risk: flagged' : 'Evidence-led analysis'}</strong>
                            {analysis.fit && <span className="rounded-full bg-[#edf4ed] px-3 py-1 text-xs font-semibold text-[#4a654f]">{analysis.fit.matchScore}% match · {analysis.percentile ?? 0}th percentile</span>}
                          </div>
                          {analysis.status === 'flagged' ? (
                            <p className="mt-2 text-sm leading-5 text-[#7a4d3a]">Risk score {analysis.audit.riskScore}. {analysis.audit.reasons[0] || 'Review the posting before applying.'}</p>
                          ) : (
                            <>
                              {analysis.companyBrief?.summary && <p className="mt-2 text-sm leading-5 text-[#6b5e57]">{shortDescription(analysis.companyBrief.summary, 220)}</p>}
                              {analysis.fit && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                  {analysis.fit.strengths.slice(0, 4).map((skill) => <span key={skill} class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800">✓ {skill}</span>)}
                                  {analysis.fit.missingSkills.slice(0, 3).map((skill) => <span key={skill} class="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-800">{skill}</span>)}
                                </div>
                              )}
                              {analysis.talkingPoints.length > 0 && <p class="mt-3 text-xs font-medium text-[#4a5d4e]">Talking points ready in the application flow.</p>}
                            </>
                          )}
                        </div>
                      )}
                      {analysisError && <p role="alert" className="mt-3 text-sm text-red-700">{analysisError}</p>}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8df] pt-3 text-xs text-[#897b70]">
                        <span>Listed via {job.source}</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void analyzeJob(job)} disabled={analyzingId === job.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[#bfcbbf] bg-white px-3 py-2 font-semibold text-[#4a5d4e] transition hover:bg-[#f1f4ef] disabled:opacity-60">
                            <Sparkles size={13} /> {analyzingId === job.id ? 'Analyzing…' : analysis ? 'Analyze again' : 'Analyze fit'}
                          </button>
                          {job.applyUrl && <a className="inline-flex items-center gap-1 font-semibold text-[#3f624d] hover:underline" href={job.applyUrl} target="_blank" rel="noreferrer">View posting <ArrowRight size={12} /></a>}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
            {visibleJobs.length === 0 && <div className="empty-state"><Search size={18} /><p>No live results match that filter.</p></div>}
          </div>
        </section>
      )}

      {!error && jobs.length === 0 && !isSearching && <div className="empty-state"><Search size={18} /><p>Search to load real job postings. Listings and timestamps are returned by the live provider.</p></div>}
      {fetchedAt && <p className="text-center text-xs text-[#897b70]">{source} · Checked {new Date(fetchedAt).toLocaleString()}</p>}
    </div>
  )
}
