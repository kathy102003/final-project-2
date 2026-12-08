'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GitBranch,
  Info,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import type { ProjectActionCard, SavedApplication, TailoredPacket } from '@/lib/application-studio'
import { buildCompanyLogoCandidates } from '@/lib/company-logo'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { sanitizeJobTitle, type CuratedRole } from '@/lib/role-ledger'

type TailorTarget = {
  job: CuratedRole
  profile: OnboardingAnswers
  profileId?: string | null
}

function EvidenceBadge({ source }: { source: 'Resume' | 'Profile' | 'GitHub' }) {
  return (
    <span className="evidence-badge">
      <BadgeCheck size={11} /> Verified via {source}
    </span>
  )
}

function CompanyLogoBadge({ company, applyUrl }: { company: string; applyUrl?: string | null }) {
  const candidates = useMemo(
    () => buildCompanyLogoCandidates({ company, applyUrls: [applyUrl] }),
    [company, applyUrl],
  )
  const [candidateIndex, setCandidateIndex] = useState(0)

  useEffect(() => {
    setCandidateIndex(0)
  }, [company, applyUrl])

  const src = candidateIndex < candidates.length ? candidates[candidateIndex] : null
  const initial = (company || 'C').trim().slice(0, 1).toUpperCase()

  if (src) {
    return (
      <img
        src={src}
        alt={`${company} logo`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setCandidateIndex((idx) => idx + 1)}
        onLoad={(event) => {
          if (
            src.includes('google.com/s2/favicons') &&
            event.currentTarget.naturalWidth <= 16 &&
            event.currentTarget.naturalHeight <= 16
          ) {
            setCandidateIndex((idx) => idx + 1)
          }
        }}
        className="size-10 shrink-0 border border-[#DCD4C3] bg-white object-contain p-1"
      />
    )
  }

  return (
    <div
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] font-serif text-base text-[#181715]"
    >
      {initial}
    </div>
  )
}

export function ApplyView({
  isSignedIn,
  initialJobId,
  initialApplications,
  initialSavedJobs = [],
  activeProfileAnswers = null,
  activeProfileId = null,
  activeProfileLabel = null,
}: {
  isSignedIn: boolean
  initialJobId?: string
  initialApplications: SavedApplication[]
  initialSavedJobs?: CuratedRole[]
  activeProfileAnswers?: OnboardingAnswers | null
  activeProfileId?: string | null
  activeProfileLabel?: string | null
}) {
  const [applications, setApplications] = useState<SavedApplication[]>(initialApplications)
  const [savedJobs, setSavedJobs] = useState<CuratedRole[]>(initialSavedJobs)
  const [studioTab, setStudioTab] = useState<'applications' | 'saved'>('applications')
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (initialJobId) {
      const match = initialApplications.find((app) => app.jobId === initialJobId || app.id === initialJobId)
      if (match) return match.id
    }
    return null
  })
  const [tailorTarget, setTailorTarget] = useState<TailorTarget | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState('')
  const [activeDocument, setActiveDocument] = useState<'resume' | 'letter' | 'projects'>('resume')
  const [editingResume, setEditingResume] = useState(false)
  const [skillsDraft, setSkillsDraft] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [copyError, setCopyError] = useState('')
  const [savingEdits, setSavingEdits] = useState(false)
  const [gridNotice, setGridNotice] = useState('')
  const [expandedReadmeIdx, setExpandedReadmeIdx] = useState<number | null>(null)
  const [publishCardIdx, setPublishCardIdx] = useState<number | null>(null)
  const [publishRepoName, setPublishRepoName] = useState('')
  const [publishDescription, setPublishDescription] = useState('')
  const [publishToken, setPublishToken] = useState('')
  const [publishPrivate, setPublishPrivate] = useState(false)
  const [publishingRepo, setPublishingRepo] = useState(false)
  const [publishError, setPublishError] = useState('')

  const active = activeId ? (applications.find((app) => app.id === activeId) ?? null) : null

  async function generateForTarget(target: TailorTarget, regenerate = false) {
    setGenerating(true)
    setGenerateError('')
    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job: target.job,
          profile: target.profile,
          profileId: target.profileId ?? activeProfileId ?? undefined,
          regenerate,
        }),
      })
      const payload = (await response.json()) as {
        application?: SavedApplication
        applications?: SavedApplication[]
        error?: string
      }
      if (!response.ok || !payload.application) {
        throw new Error(payload.error || 'Could not tailor this application.')
      }

      if (Array.isArray(payload.applications)) {
        setApplications(payload.applications)
      } else {
        setApplications((current) => {
          const filtered = current.filter((a) => a.jobId !== payload.application!.jobId)
          return [payload.application!, ...filtered]
        })
      }
      setActiveId(payload.application.id)
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('vettedstack_tailor_target')
      }
    } catch (caught) {
      setGenerateError(caught instanceof Error ? caught.message : 'Could not tailor this application.')
    } finally {
      setGenerating(false)
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const raw = window.sessionStorage.getItem('vettedstack_tailor_target')
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as TailorTarget
      if (!parsed?.job?.id || !parsed?.profile) return
      setTailorTarget(parsed)

      const existing = initialApplications.find((app) => app.jobId === parsed.job.id)
      if (existing) {
        setActiveId(existing.id)
        window.sessionStorage.removeItem('vettedstack_tailor_target')
        return
      }
      void generateForTarget(parsed, false)
    } catch {
      // Ignore malformed session target.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function closeToSavedGrid(tab: 'applications' | 'saved' = 'applications') {
    setStudioTab(tab)
    setActiveId(null)
    setEditingResume(false)
    setExpandedReadmeIdx(null)
    setPublishCardIdx(null)
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState(null, '', '/apply')
    }
  }

  function openPublishModal(idx: number, card: ProjectActionCard) {
    setPublishCardIdx(idx)
    setPublishRepoName(card.repoName || 'portfolio-project')
    setPublishDescription(card.whyItHelpsThisJob.slice(0, 260))
    setPublishError('')
  }

  async function handlePublishBlueprintToGitHub(event: React.FormEvent) {
    event.preventDefault()
    if (!active || publishCardIdx === null) return
    const recs = active.packet.projectRecommendations || []
    const card = recs[publishCardIdx]
    if (!card || !card.readmeMarkdown) {
      setPublishError('This project card does not have README content to publish.')
      return
    }

    setPublishingRepo(true)
    setPublishError('')
    try {
      const response = await fetch('/api/github-blueprint/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: publishToken,
          repoName: publishRepoName,
          description: publishDescription,
          isPrivate: publishPrivate,
          readmeMarkdown: card.readmeMarkdown,
        }),
      })
      const payload = (await response.json()) as {
        repoUrl?: string
        repoName?: string
        error?: string
      }
      if (!response.ok || !payload.repoUrl) {
        throw new Error(payload.error || 'Could not create GitHub repository.')
      }

      const publishedUrl = payload.repoUrl
      const nextRepoName = payload.repoName || publishRepoName
      const nextPacket: TailoredPacket = {
        ...active.packet,
        projectRecommendations: recs.map((item, idx) =>
          idx === publishCardIdx ? { ...item, repoUrl: publishedUrl, repoName: nextRepoName } : item,
        ),
      }

      setApplications((current) =>
        current.map((app) => (app.id === active.id ? { ...app, packet: nextPacket } : app)),
      )

      if (isSignedIn) {
        await fetch('/api/applications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: active.id,
            profileId: activeProfileId ?? undefined,
            packet: nextPacket,
          }),
        }).catch(() => {})
      }

      setPublishToken('')
      setPublishCardIdx(null)
    } catch (caught) {
      setPublishError(caught instanceof Error ? caught.message : 'Could not publish repository.')
    } finally {
      setPublishingRepo(false)
    }
  }

  async function handleGenerateProjectPlan() {
    if (!active) return
    if (!activeProfileAnswers && !tailorTarget?.profile) {
      setGenerateError('Calibrate a profile first to generate tailored project recommendations.')
      return
    }
    const matchingSavedJob = savedJobs.find((j) => j.id === active.jobId)
    const fallbackJob: CuratedRole =
      tailorTarget && tailorTarget.job.id === active.jobId
        ? tailorTarget.job
        : matchingSavedJob || {
            id: active.jobId,
            title: sanitizeJobTitle(active.jobTitle, active.company),
            company: active.company,
            location: active.location || 'Remote',
            posted: 'Active',
            salary: '',
            scheduleType: 'Full-time',
            source: 'Application Studio',
            applyUrl: active.applyUrl,
            aboutCompany: `${active.company} engineering team.`,
            roleMandate: active.packet.headline || sanitizeJobTitle(active.jobTitle, active.company),
            overallMatch: active.matchScore ?? 75,
            skillBreakdown: (active.packet.skills || []).slice(0, 6).map((skill) => ({
              skill,
              percent: 80,
              matched: true,
            })),
            missingCompetencies: [],
            ghostProbability: 0,
            ghostSignals: [],
            verdictLine: '',
            isVerifiedActive: true,
          }

    const profileToUse = tailorTarget?.profile || activeProfileAnswers!
    const target: TailorTarget = { job: fallbackJob, profile: profileToUse }
    setTailorTarget(target)
    await generateForTarget(target, true)
  }

  function updateActivePacket(updater: (packet: TailoredPacket) => TailoredPacket) {
    if (!active) return
    setGridNotice('')
    setApplications((current) =>
      current.map((app) =>
        app.id === active.id ? { ...app, packet: updater(app.packet) } : app,
      ),
    )
  }

  async function handleSaveEdits() {
    if (!active || !isSignedIn) return
    setSavingEdits(true)
    setGenerateError('')
    const savedTitle = sanitizeJobTitle(active.jobTitle, active.company)
    const savedCompany = active.company
    try {
      const response = await fetch('/api/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: active.id,
          profileId: activeProfileId ?? undefined,
          packet: active.packet,
        }),
      })
      const payload = (await response.json()) as { applications?: SavedApplication[]; error?: string }
      if (!response.ok) throw new Error(payload.error || 'Could not save edits.')
      if (Array.isArray(payload.applications)) setApplications(payload.applications)
      setGridNotice(`Saved ${savedTitle} at ${savedCompany} to Saved Applications.`)
      closeToSavedGrid()
    } catch (caught) {
      setGenerateError(caught instanceof Error ? caught.message : 'Could not save edits.')
    } finally {
      setSavingEdits(false)
    }
  }

  async function handleDelete(id: string) {
    if (!isSignedIn) return
    try {
      const params = new URLSearchParams({ id })
      if (activeProfileId) params.set('profileId', activeProfileId)
      const response = await fetch(`/api/applications?${params.toString()}`, {
        method: 'DELETE',
      })
      const payload = (await response.json()) as { applications?: SavedApplication[] }
      if (response.ok && Array.isArray(payload.applications)) {
        setApplications(payload.applications)
        if (activeId === id) {
          closeToSavedGrid()
        }
      }
    } catch {
      // Ignore transient delete failures.
    }
  }

  async function handleDeleteSavedJob(jobId: string) {
    if (!isSignedIn) return
    try {
      const params = new URLSearchParams({ jobId })
      if (activeProfileId) params.set('profileId', activeProfileId)
      const response = await fetch(`/api/saved-jobs?${params.toString()}`, {
        method: 'DELETE',
      })
      const payload = (await response.json()) as { savedJobs?: CuratedRole[] }
      if (response.ok && Array.isArray(payload.savedJobs)) {
        setSavedJobs(payload.savedJobs)
      }
    } catch {
      // Ignore transient delete failures.
    }
  }

  async function handleTailorSavedJob(job: CuratedRole) {
    const existing = applications.find((app) => app.jobId === job.id)
    if (existing) {
      setActiveDocument('resume')
      setActiveId(existing.id)
      return
    }
    if (!activeProfileAnswers) {
      setGenerateError('Calibrate a profile or upload a resume first to tailor this role.')
      return
    }
    const target: TailorTarget = { job, profile: activeProfileAnswers }
    setTailorTarget(target)
    await generateForTarget(target, false)
  }

  async function copyAnswer(id: string, answer: string) {
    setCopyError('')
    try {
      await navigator.clipboard.writeText(answer)
      setCopied(id)
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1800)
    } catch {
      setCopyError('Clipboard access is unavailable in this browser. Select and copy the text instead.')
    }
  }

  if (generating && !active) {
    return (
      <main className="mx-auto max-w-4xl py-12">
        <div className="border border-[#C8BC9F] bg-[#FCFBF8] px-6 py-16 text-center">
          <LoaderCircle size={24} className="mx-auto animate-spin text-[#8C7245]" />
          <p className="mt-4 font-serif text-3xl text-[#181715]">
            Tailoring evidence-locked resume &amp; cover letter…
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#5C554C]">
            {tailorTarget
              ? `Crafting documents for ${tailorTarget.job.title} at ${tailorTarget.job.company} grounded strictly in your profile and resume.`
              : 'Preparing your tailored application packet.'}
          </p>
        </div>
      </main>
    )
  }

  if (!active) {
    if (!isSignedIn) {
      return (
        <main className="mx-auto max-w-2xl py-8">
          <section className="border border-[#BFA97E] bg-[#FCFBF8] p-8 text-center sm:p-12">
            <div className="mx-auto grid size-12 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
              <LockKeyhole size={20} />
            </div>
            <p className="mt-5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              ACCOUNT FEATURE · APPLICATION STUDIO
            </p>
            <h1 className="mt-2 font-serif text-4xl text-[#181715]">
              Save tailored resumes for every role.
            </h1>
            <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-[#5C554C]">
              Create a free account to keep every role-specific resume, cover letter, and screening answer organized per job—or run Calibration first to tailor a one-visit packet as a guest.
            </p>
            {generateError && (
              <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
                {generateError}
              </p>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/login?next=%2Fapply"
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
              <Link
                href="/"
                className="border border-transparent px-4 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#8C7245] hover:text-[#181715]"
              >
                CALIBRATE &amp; TAILOR AS GUEST →
              </Link>
            </div>
          </section>
        </main>
      )
    }

    return (
      <main className="mx-auto max-w-6xl space-y-6 pb-14">
        <header className="flex flex-col justify-between gap-4 border-b border-[#DCD4C3] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">APPLICATION STUDIO</p>
            <h1 className="mt-2 font-serif text-3xl text-[#181715] sm:text-4xl">
              Application Studio
            </h1>
            {activeProfileLabel && (
              <p className="mt-1.5 text-xs text-[#5C554C]">
                Showing saved applications &amp; jobs for{' '}
                <span className="font-medium text-[#181715]">{activeProfileLabel}</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-end">
            <Link
              href="/"
              className="border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26]"
            >
              ROLE LEDGER →
            </Link>
          </div>
        </header>

        {/* Studio 2-Tab Switcher: Applications vs Saved Jobs */}
        <div role="tablist" aria-label="Application Studio views" className="flex flex-wrap gap-2 border-b border-[#DCD4C3] pb-4">
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'applications'}
            onClick={() => setStudioTab('applications')}
            className={`border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              studioTab === 'applications'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            APPLICATIONS ({applications.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'saved'}
            onClick={() => setStudioTab('saved')}
            className={`border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              studioTab === 'saved'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            SAVED JOBS ({savedJobs.length})
          </button>
        </div>

        {gridNotice && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 border border-[#BFA97E] bg-[#F2EDE3] px-4 py-3 text-xs text-[#181715]"
          >
            <span className="inline-flex items-center gap-2">
              <Check size={14} className="text-[#8C7245]" />
              {gridNotice}
            </span>
            <button
              type="button"
              onClick={() => setGridNotice('')}
              aria-label="Dismiss save notice"
              className="text-[#6B6358] hover:text-[#181715]"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {generateError && (
          <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
            {generateError}
          </p>
        )}

        {studioTab === 'applications' ? (
          applications.length > 0 ? (
            <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
              {applications.map((item) => {
                const cleanTitle = sanitizeJobTitle(item.jobTitle, item.company)
                const updatedLabel = item.updatedAt
                  ? new Date(item.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                  : ''
                return (
                  <article
                    key={item.id}
                    className="flex h-full flex-col border border-[#BFA97E] bg-[#FCFBF8] transition hover:border-[#181715]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDocument('resume')
                        setActiveId(item.id)
                      }}
                      className="flex flex-1 flex-col p-5 text-left"
                    >
                      <div className="flex w-full items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <CompanyLogoBadge company={item.company} applyUrl={item.applyUrl} />
                          <div className="min-w-0 flex-1">
                            <h2 className="line-clamp-2 min-h-[2.75rem] font-serif text-lg leading-snug text-[#181715]">
                              {cleanTitle}
                            </h2>
                            <p className="mt-0.5 truncate text-[11px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                              {item.company}
                            </p>
                          </div>
                        </div>
                        {item.matchScore !== null && (
                          <div className="shrink-0 border border-[#BFA97E] bg-[#F7F4EC] px-2.5 py-1 text-right">
                            <p className="text-[8px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                              MATCH
                            </p>
                            <p className="font-serif text-sm text-[#181715]">{item.matchScore}%</p>
                          </div>
                        )}
                      </div>

                      {item.location && (
                        <p className="mt-3 truncate text-[11px] text-[#6B6358]">
                          {item.location}
                          {updatedLabel ? ` · Saved ${updatedLabel}` : ''}
                        </p>
                      )}

                      <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-[#5C554C]">
                        {item.packet.summary || item.packet.coverLetterParagraphs[0] || item.packet.headline}
                      </p>

                      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3.5">
                        <span className="border border-[#C8BC9F] bg-[#F2EDE3] px-2 py-0.5 text-[10px] text-[#181715]">
                          Tailored Resume
                        </span>
                        <span className="border border-[#C8BC9F] bg-[#F2EDE3] px-2 py-0.5 text-[10px] text-[#181715]">
                          Cover Letter
                        </span>
                        <span className="border border-[#DCD4C3] bg-[#FCFBF8] px-2 py-0.5 text-[10px] text-[#5C554C]">
                          {item.packet.screeningAnswers.length} Q&amp;A
                        </span>
                      </div>
                    </button>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E5DEC9] bg-[#FAF7F0] px-5 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDocument('resume')
                          setActiveId(item.id)
                        }}
                        className="border border-[#181715] bg-[#181715] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                      >
                        OPEN →
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        {item.applyUrl && (
                          <a
                            href={item.applyUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open job posting for ${cleanTitle}`}
                            className="border border-[#DCD4C3] bg-[#FCFBF8] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                          >
                            <ArrowUpRight size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          aria-label={`Delete saved application for ${cleanTitle}`}
                          className="border border-[#D6BEA0] bg-[#FBF5EC] p-1.5 text-[#8B4A2B] hover:border-[#8B4A2B]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <section className="mx-auto max-w-2xl border border-[#C8BC9F] bg-[#FCFBF8] p-8 text-center sm:p-12">
              <div className="mx-auto grid size-12 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
                <FileText size={20} />
              </div>
              <h2 className="mt-5 font-serif text-3xl text-[#181715]">No tailored applications yet</h2>
              <p className="mx-auto mt-2.5 max-w-md text-xs leading-6 text-[#5C554C]">
                {savedJobs.length > 0
                  ? 'Switch to Saved Jobs to tailor one of your bookmarked roles, or pick any role from your Role Ledger.'
                  : 'Open your Role Ledger and click TAILOR RESUME on any role to craft and save a tailored resume and cover letter here.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                {savedJobs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStudioTab('saved')}
                    className="border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                  >
                    VIEW SAVED JOBS ({savedJobs.length})
                  </button>
                )}
                <Link
                  href="/"
                  className="border border-[#C8BC9F] bg-[#FCFBF8] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] hover:border-[#181715]"
                >
                  ROLE LEDGER →
                </Link>
              </div>
            </section>
          )
        ) : savedJobs.length > 0 ? (
          <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
            {savedJobs.map((job) => {
              const cleanTitle = sanitizeJobTitle(job.title, job.company)
              const alreadyTailored = applications.some((app) => app.jobId === job.id)

              return (
                <article
                  key={job.id}
                  className="flex h-full flex-col border border-[#BFA97E] bg-[#FCFBF8] transition hover:border-[#181715]"
                >
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <CompanyLogoBadge company={job.company} applyUrl={job.applyUrl} />
                        <div className="min-w-0 flex-1">
                          <h2 className="line-clamp-2 min-h-[2.75rem] font-serif text-lg leading-snug text-[#181715]">
                            {cleanTitle}
                          </h2>
                          <p className="mt-0.5 truncate text-[11px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                            {job.company}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 border border-[#BFA97E] bg-[#F7F4EC] px-2.5 py-1 text-right">
                        <p className="text-[8px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          MATCH
                        </p>
                        <p className="font-serif text-sm text-[#181715]">{job.overallMatch}%</p>
                      </div>
                    </div>

                    <p className="mt-3 truncate text-[11px] text-[#6B6358]">
                      {job.location} · {job.posted}
                      {job.salary ? ` · ${job.salary}` : ''}
                    </p>

                    <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-[#5C554C]">
                      {job.roleMandate || job.aboutCompany}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3.5">
                      {job.skillBreakdown.slice(0, 3).map((item) => (
                        <span
                          key={item.skill}
                          className={`border px-2 py-0.5 text-[10px] ${
                            item.matched
                              ? 'border-[#C8BC9F] bg-[#F2EDE3] text-[#181715]'
                              : 'border-[#E5DEC9] bg-[#FCFBF8] text-[#6B6358]'
                          }`}
                        >
                          {item.skill} · {item.percent}%
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E5DEC9] bg-[#FAF7F0] px-5 py-3">
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => void handleTailorSavedJob(job)}
                      className="border border-[#181715] bg-[#181715] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                    >
                      {alreadyTailored ? 'OPEN APPLICATION →' : 'TAILOR RESUME →'}
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      {job.applyUrl && (
                        <a
                          href={job.applyUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`View job posting for ${cleanTitle}`}
                          className="border border-[#DCD4C3] bg-[#FCFBF8] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                        >
                          <ArrowUpRight size={13} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteSavedJob(job.id)}
                        aria-label={`Remove ${cleanTitle} from Saved Jobs`}
                        className="border border-[#D6BEA0] bg-[#FBF5EC] p-1.5 text-[#8B4A2B] hover:border-[#8B4A2B]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <section className="mx-auto max-w-2xl border border-[#C8BC9F] bg-[#FCFBF8] p-8 text-center sm:p-12">
            <h2 className="font-serif text-3xl text-[#181715]">No saved jobs yet</h2>
            <p className="mx-auto mt-2.5 max-w-md text-xs leading-6 text-[#5C554C]">
              Bookmark roles in your Role Ledger with <strong className="font-medium text-[#181715]">SAVE JOB</strong> to shortlist them here before tailoring.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26]"
              >
                ROLE LEDGER →
              </Link>
            </div>
          </section>
        )}
      </main>
    )
  }

  const packet = active.packet
  const canRegenerate = Boolean(tailorTarget && tailorTarget.job.id === active.jobId)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-14">
      {!isSignedIn && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#BFA97E] bg-[#F7F4EC] px-5 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#181715]">
            <span className="mr-2 inline-block size-1.5 bg-[#A68B5B] align-middle" />
            GUEST SESSION · TAILORED FOR THIS VISIT ONLY (NOT SAVED ON CLOSE)
          </p>
          <Link
            href="/register"
            className="border border-[#181715] bg-[#181715] px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
          >
            CREATE ACCOUNT TO SAVE
          </Link>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          {isSignedIn && applications.length > 0 ? (
            <button
              type="button"
              onClick={() => closeToSavedGrid()}
              className="mb-3 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245] hover:text-[#181715]"
            >
              <ArrowLeft size={12} /> Saved applications ({applications.length})
            </button>
          ) : (
            <Link href="/" className="mb-3 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245] hover:text-[#181715]">
              <ArrowLeft size={12} /> Back to role ledger
            </Link>
          )}
          <div className="eyebrow">APPLICATION STUDIO</div>
          <h1 className="mt-2 font-serif text-4xl text-[#181715]">Application Studio</h1>
          <p className="mt-1.5 text-sm text-[#5C554C]">
            Tailored for <span className="font-medium text-[#181715]">{sanitizeJobTitle(active.jobTitle, active.company)}</span> at {active.company}
            {active.matchScore !== null ? ` · ${active.matchScore}% match` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          {canRegenerate && (
            <button
              type="button"
              disabled={generating}
              onClick={() => tailorTarget && void generateForTarget(tailorTarget, true)}
              className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715] disabled:opacity-50"
            >
              <RefreshCw size={12} className={generating ? 'animate-spin' : ''} />
              {generating ? 'REGENERATING' : 'REGENERATE'}
            </button>
          )}
          {isSignedIn && (
            <button
              type="button"
              disabled={savingEdits}
              onClick={() => void handleSaveEdits()}
              className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715] disabled:opacity-50"
            >
              <Save size={12} />
              {savingEdits ? 'SAVING…' : 'SAVE'}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
          >
            <Download size={13} /> EXPORT PDF
          </button>
        </div>
      </div>

      {generateError && (
        <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
          {generateError}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        {/* Left Document Canvas */}
        <div className="flex flex-col gap-4">
          <div className="document-tabs" role="tablist" aria-label="Application documents">
            <button
              type="button"
              role="tab"
              aria-selected={activeDocument === 'resume'}
              onClick={() => setActiveDocument('resume')}
              className={activeDocument === 'resume' ? 'document-tab active' : 'document-tab'}
            >
              <FileText size={13} /> Tailored resume
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeDocument === 'letter'}
              onClick={() => setActiveDocument('letter')}
              className={activeDocument === 'letter' ? 'document-tab active' : 'document-tab'}
            >
              <Clipboard size={13} /> Cover letter
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeDocument === 'projects'}
              onClick={() => setActiveDocument('projects')}
              className={activeDocument === 'projects' ? 'document-tab active' : 'document-tab'}
            >
              <FolderGit2 size={13} /> Projects for this role
              {(packet.projectRecommendations?.length ?? 0) > 0
                ? ` (${packet.projectRecommendations!.length})`
                : ''}
            </button>
          </div>

          {activeDocument === 'resume' ? (
            <section className="document-card" role="tabpanel">
              <div className="document-toolbar">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">
                    Tailored resume
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6358]">
                    {editingResume ? 'Edit all sections directly, then click DONE EDITING' : 'Click EDIT RESUME or click any line to edit'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingResume) {
                      setSkillsDraft(packet.skills.join(', '))
                      setEditingResume(true)
                    } else {
                      setEditingResume(false)
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                    editingResume
                      ? 'border-[#181715] bg-[#181715] text-[#F6F3EC] hover:bg-[#2E2B26]'
                      : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                  }`}
                >
                  {editingResume ? <Check size={12} /> : <Pencil size={12} />}
                  {editingResume ? 'DONE EDITING' : 'EDIT RESUME'}
                </button>
              </div>

              {editingResume ? (
                <div className="space-y-6 bg-[#FCFBF8] p-6">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                        CANDIDATE NAME
                      </label>
                      <input
                        type="text"
                        value={packet.candidateName}
                        onChange={(event) => {
                          const val = event.target.value
                          updateActivePacket((p) => ({ ...p, candidateName: val }))
                        }}
                        className="mt-1 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                        HEADLINE
                      </label>
                      <input
                        type="text"
                        value={packet.headline}
                        onChange={(event) => {
                          const val = event.target.value
                          updateActivePacket((p) => ({ ...p, headline: val }))
                        }}
                        className="mt-1 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                        CONTACT LINE
                      </label>
                      <input
                        type="text"
                        value={packet.contactLine}
                        onChange={(event) => {
                          const val = event.target.value
                          updateActivePacket((p) => ({ ...p, contactLine: val }))
                        }}
                        className="mt-1 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                      SUMMARY
                    </label>
                    <textarea
                      rows={3}
                      value={packet.summary}
                      onChange={(event) => {
                        const val = event.target.value
                        updateActivePacket((p) => ({ ...p, summary: val }))
                      }}
                      className="mt-1 w-full border border-[#CFC6B4] bg-[#F6F3EC] p-3 text-xs leading-6 text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between border-b border-[#DCD4C3] pb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                        EXPERIENCE
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActivePacket((p) => ({
                            ...p,
                            experience: [
                              ...p.experience,
                              {
                                role: '',
                                organization: '',
                                period: '',
                                bullets: [{ text: '', evidenceSource: 'Profile' }],
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:border-[#181715]"
                      >
                        <Plus size={11} /> ADD EXPERIENCE
                      </button>
                    </div>
                    <div className="mt-3 space-y-4">
                      {packet.experience.map((exp, expIdx) => (
                        <div key={expIdx} className="border border-[#DCD4C3] bg-[#F7F4EC] p-4 space-y-3">
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              placeholder="Role title"
                              value={exp.role}
                              onChange={(event) => {
                                const val = event.target.value
                                updateActivePacket((p) => ({
                                  ...p,
                                  experience: p.experience.map((e, ei) =>
                                    ei === expIdx ? { ...e, role: val } : e,
                                  ),
                                }))
                              }}
                              className="border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                            />
                            <input
                              type="text"
                              placeholder="Company / Organization"
                              value={exp.organization}
                              onChange={(event) => {
                                const val = event.target.value
                                updateActivePacket((p) => ({
                                  ...p,
                                  experience: p.experience.map((e, ei) =>
                                    ei === expIdx ? { ...e, organization: val } : e,
                                  ),
                                }))
                              }}
                              className="border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                            />
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                placeholder="Period (e.g. 2023–Present)"
                                value={exp.period}
                                onChange={(event) => {
                                  const val = event.target.value
                                  updateActivePacket((p) => ({
                                    ...p,
                                    experience: p.experience.map((e, ei) =>
                                      ei === expIdx ? { ...e, period: val } : e,
                                    ),
                                  }))
                                }}
                                className="min-w-0 flex-1 border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                              />
                              <button
                                type="button"
                                aria-label="Remove experience entry"
                                onClick={() =>
                                  updateActivePacket((p) => ({
                                    ...p,
                                    experience: p.experience.filter((_, ei) => ei !== expIdx),
                                  }))
                                }
                                className="border border-[#D6BEA0] bg-[#FBF5EC] p-1.5 text-[#8B4A2B] hover:border-[#8B4A2B]"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2">
                            {exp.bullets.map((bullet, bIdx) => (
                              <div key={bIdx} className="flex items-start gap-2">
                                <textarea
                                  rows={2}
                                  placeholder="Achievement bullet…"
                                  value={bullet.text}
                                  onChange={(event) => {
                                    const val = event.target.value
                                    updateActivePacket((p) => ({
                                      ...p,
                                      experience: p.experience.map((e, ei) =>
                                        ei === expIdx
                                          ? {
                                              ...e,
                                              bullets: e.bullets.map((b, bi) =>
                                                bi === bIdx ? { ...b, text: val } : b,
                                              ),
                                            }
                                          : e,
                                      ),
                                    }))
                                  }}
                                  className="min-w-0 flex-1 border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs leading-5 text-[#181715] outline-none focus:border-[#181715]"
                                />
                                <button
                                  type="button"
                                  aria-label="Remove bullet"
                                  onClick={() =>
                                    updateActivePacket((p) => ({
                                      ...p,
                                      experience: p.experience.map((e, ei) =>
                                        ei === expIdx
                                          ? { ...e, bullets: e.bullets.filter((_, bi) => bi !== bIdx) }
                                          : e,
                                      ),
                                    }))
                                  }
                                  className="border border-[#DCD4C3] bg-[#FCFBF8] p-1.5 text-[#5C554C] hover:border-[#181715]"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePacket((p) => ({
                                  ...p,
                                  experience: p.experience.map((e, ei) =>
                                    ei === expIdx
                                      ? {
                                          ...e,
                                          bullets: [...e.bullets, { text: '', evidenceSource: 'Resume' }],
                                        }
                                      : e,
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#FCFBF8] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                            >
                              <Plus size={10} /> ADD BULLET
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between border-b border-[#DCD4C3] pb-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                        SELECTED PROJECTS
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActivePacket((p) => ({
                            ...p,
                            selectedProjects: [
                              ...p.selectedProjects,
                              {
                                name: '',
                                period: '',
                                bullets: [{ text: '', evidenceSource: 'GitHub' }],
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:border-[#181715]"
                      >
                        <Plus size={11} /> ADD PROJECT
                      </button>
                    </div>
                    <div className="mt-3 space-y-4">
                      {packet.selectedProjects.map((proj, projIdx) => (
                        <div key={projIdx} className="border border-[#DCD4C3] bg-[#F7F4EC] p-4 space-y-3">
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              placeholder="Project name"
                              value={proj.name}
                              onChange={(event) => {
                                const val = event.target.value
                                updateActivePacket((p) => ({
                                  ...p,
                                  selectedProjects: p.selectedProjects.map((pr, pi) =>
                                    pi === projIdx ? { ...pr, name: val } : pr,
                                  ),
                                }))
                              }}
                              className="min-w-0 flex-1 border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                            />
                            <input
                              type="text"
                              placeholder="Stack / Year"
                              value={proj.period}
                              onChange={(event) => {
                                const val = event.target.value
                                updateActivePacket((p) => ({
                                  ...p,
                                  selectedProjects: p.selectedProjects.map((pr, pi) =>
                                    pi === projIdx ? { ...pr, period: val } : pr,
                                  ),
                                }))
                              }}
                              className="w-40 border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                            />
                            <button
                              type="button"
                              aria-label="Remove project entry"
                              onClick={() =>
                                updateActivePacket((p) => ({
                                  ...p,
                                  selectedProjects: p.selectedProjects.filter((_, pi) => pi !== projIdx),
                                }))
                              }
                              className="border border-[#D6BEA0] bg-[#FBF5EC] p-1.5 text-[#8B4A2B] hover:border-[#8B4A2B]"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          <div className="space-y-2">
                            {proj.bullets.map((bullet, bIdx) => (
                              <div key={bIdx} className="flex items-start gap-2">
                                <textarea
                                  rows={2}
                                  placeholder="Project highlight…"
                                  value={bullet.text}
                                  onChange={(event) => {
                                    const val = event.target.value
                                    updateActivePacket((p) => ({
                                      ...p,
                                      selectedProjects: p.selectedProjects.map((pr, pi) =>
                                        pi === projIdx
                                          ? {
                                              ...pr,
                                              bullets: pr.bullets.map((b, bi) =>
                                                bi === bIdx ? { ...b, text: val } : b,
                                              ),
                                            }
                                          : pr,
                                      ),
                                    }))
                                  }}
                                  className="min-w-0 flex-1 border border-[#CFC6B4] bg-[#FCFBF8] px-2.5 py-1.5 text-xs leading-5 text-[#181715] outline-none focus:border-[#181715]"
                                />
                                <button
                                  type="button"
                                  aria-label="Remove project bullet"
                                  onClick={() =>
                                    updateActivePacket((p) => ({
                                      ...p,
                                      selectedProjects: p.selectedProjects.map((pr, pi) =>
                                        pi === projIdx
                                          ? { ...pr, bullets: pr.bullets.filter((_, bi) => bi !== bIdx) }
                                          : pr,
                                      ),
                                    }))
                                  }
                                  className="border border-[#DCD4C3] bg-[#FCFBF8] p-1.5 text-[#5C554C] hover:border-[#181715]"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePacket((p) => ({
                                  ...p,
                                  selectedProjects: p.selectedProjects.map((pr, pi) =>
                                    pi === projIdx
                                      ? {
                                          ...pr,
                                          bullets: [...pr.bullets, { text: '', evidenceSource: 'GitHub' }],
                                        }
                                      : pr,
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#FCFBF8] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                            >
                              <Plus size={10} /> ADD BULLET
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8C7245]">
                      TECHNICAL SKILLS (COMMA-SEPARATED)
                    </label>
                    <input
                      type="text"
                      value={skillsDraft}
                      onChange={(event) => {
                        const raw = event.target.value
                        setSkillsDraft(raw)
                        const parsed = raw
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                        updateActivePacket((p) => ({ ...p, skills: parsed }))
                      }}
                      placeholder="TypeScript, React, Next.js, PostgreSQL, Docker"
                      className="mt-1 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>
                </div>
              ) : (
                <div className="resume-sheet">
                <div className="flex flex-col justify-between gap-2 border-b border-[#DCD4C3] pb-4 sm:flex-row sm:items-start">
                  <div>
                    <h3 className="font-serif text-2xl text-[#181715]">{packet.candidateName}</h3>
                    <p className="mt-0.5 text-xs font-medium text-[#8C7245]">{packet.headline}</p>
                  </div>
                  <div className="text-[11px] leading-5 text-[#5C554C] sm:text-right">
                    {packet.contactLine}
                  </div>
                </div>

                {packet.summary && (
                  <div className="resume-section">
                    <h4>SUMMARY</h4>
                    <p
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(event) => {
                        const text = event.currentTarget.textContent?.trim() || ''
                        updateActivePacket((p) => ({ ...p, summary: text }))
                      }}
                      className="text-xs leading-6 text-[#4A443C] outline-none focus:bg-[#F7F4EC]"
                    >
                      {packet.summary}
                    </p>
                  </div>
                )}

                {packet.experience.length > 0 && (
                  <div className="resume-section">
                    <h4>EXPERIENCE</h4>
                    {packet.experience.map((exp, expIdx) => (
                      <div key={expIdx} className="resume-role">
                        <div className="flex flex-col justify-between gap-1 sm:flex-row">
                          <strong>{exp.role}</strong>
                          <span>{exp.period}</span>
                        </div>
                        {exp.organization && <p className="mt-0.5 text-[#8C7245]">{exp.organization}</p>}
                        <ul>
                          {exp.bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>
                              <span
                                contentEditable
                                suppressContentEditableWarning
                                role="textbox"
                                tabIndex={0}
                                onBlur={(event) => {
                                  const text = event.currentTarget.textContent?.trim() || ''
                                  updateActivePacket((p) => ({
                                    ...p,
                                    experience: p.experience.map((e, ei) =>
                                      ei === expIdx
                                        ? {
                                            ...e,
                                            bullets: e.bullets.map((b, bi) =>
                                              bi === bIdx ? { ...b, text } : b,
                                            ),
                                          }
                                        : e,
                                    ),
                                  }))
                                }}
                              >
                                {bullet.text}
                              </span>
                              <EvidenceBadge source={bullet.evidenceSource} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {packet.selectedProjects.length > 0 && (
                  <div className="resume-section">
                    <h4>SELECTED PROJECTS</h4>
                    {packet.selectedProjects.map((proj, projIdx) => (
                      <div key={projIdx} className="resume-role">
                        <div className="flex flex-col justify-between gap-1 sm:flex-row">
                          <strong>{proj.name}</strong>
                          <span>{proj.period}</span>
                        </div>
                        <ul>
                          {proj.bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>
                              <span
                                contentEditable
                                suppressContentEditableWarning
                                role="textbox"
                                tabIndex={0}
                                onBlur={(event) => {
                                  const text = event.currentTarget.textContent?.trim() || ''
                                  updateActivePacket((p) => ({
                                    ...p,
                                    selectedProjects: p.selectedProjects.map((pr, pi) =>
                                      pi === projIdx
                                        ? {
                                            ...pr,
                                            bullets: pr.bullets.map((b, bi) =>
                                              bi === bIdx ? { ...b, text } : b,
                                            ),
                                          }
                                        : pr,
                                    ),
                                  }))
                                }}
                              >
                                {bullet.text}
                              </span>
                              <EvidenceBadge source={bullet.evidenceSource} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {packet.skills.length > 0 && (
                  <div className="resume-section">
                    <h4>TECHNICAL SKILLS</h4>
                    <p className="text-xs leading-6 text-[#4A443C]">{packet.skills.join(' · ')}</p>
                  </div>
                )}
              </div>
              )}

              <div className="document-footnote">
                <Info size={13} /> Click EDIT RESUME above or edit any bullet inline, then click SAVE.
              </div>
            </section>
          ) : activeDocument === 'letter' ? (
            <section className="document-card" role="tabpanel">
              <div className="document-toolbar">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">
                    Cover letter
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6358]">
                    Click any paragraph to edit
                  </p>
                </div>
                <EvidenceBadge source="Resume" />
              </div>

              <div className="cover-letter">
                {packet.coverLetterParagraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(event) => {
                      const text = event.currentTarget.textContent?.trim() || ''
                      updateActivePacket((p) => ({
                        ...p,
                        coverLetterParagraphs: p.coverLetterParagraphs.map((para, pi) =>
                          pi === index ? text : para,
                        ),
                      }))
                    }}
                    className="whitespace-pre-line outline-none focus:bg-[#F7F4EC]"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ) : (
            <section className="document-card" role="tabpanel">
              <div className="document-toolbar">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">
                    Job-targeted project plan
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6358]">
                    Prioritizes upgrading your existing repos &amp; projects first; uses Blueprint Mode builds when starting fresh.
                  </p>
                </div>
              </div>

              {(packet.projectRecommendations?.length ?? 0) > 0 ? (
                <div className="divide-y divide-[#E5DEC9]">
                  {packet.projectRecommendations!.map((card, idx) => {
                    const isUpgrade = card.mode === 'upgrade_existing'
                    const readmeOpen = expandedReadmeIdx === idx
                    return (
                      <article key={`${card.repoName}-${idx}`} className="p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] ${
                                  isUpgrade
                                    ? 'border-[#BFA97E] bg-[#F2EDE3] text-[#181715]'
                                    : 'border-[#8C7245] bg-[#181715] text-[#F6F3EC]'
                                }`}
                              >
                                {isUpgrade ? <Wrench size={10} /> : <Sparkles size={10} />}
                                {isUpgrade ? `UPGRADE EXISTING · ${card.source}` : `BLUEPRINT MODE · ${card.source}`}
                              </span>
                              <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                                {card.estimatedEffort}
                              </span>
                            </div>
                            <h3 className="mt-2.5 font-serif text-2xl text-[#181715]">{card.title}</h3>
                            <p className="mt-0.5 text-[11px] font-mono text-[#6B6358]">{card.repoName}</p>
                          </div>

                          {card.repoUrl && (
                            <a
                              href={card.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                            >
                              {isUpgrade ? 'VIEW REPO' : 'VIEW ON GITHUB'} <ArrowUpRight size={12} />
                            </a>
                          )}
                        </div>

                        <p className="mt-3 text-xs leading-6 text-[#4A443C]">{card.whyItHelpsThisJob}</p>

                        {card.targetSkills.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {card.targetSkills.map((skill) => (
                              <span
                                key={skill}
                                className="border border-[#C8BC9F] bg-[#F2EDE3] px-2.5 py-0.5 text-[10px] text-[#181715]"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="mt-4 border-t border-[#EAE2D6] pt-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#8C7245]">
                            {isUpgrade ? 'UPGRADE STEPS FOR THIS ROLE' : 'BUILD MILESTONES'}
                          </p>
                          <ol className="mt-2.5 space-y-2">
                            {card.actionSteps.map((step, sIdx) => (
                              <li key={sIdx} className="flex gap-3 text-xs leading-5 text-[#181715]">
                                <span className="font-serif text-[#8C7245]">
                                  {String(sIdx + 1).padStart(2, '0')}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                          {isUpgrade ? (
                            <Link
                              href="/audit"
                              className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                            >
                              OPEN GITHUB AUDIT →
                            </Link>
                          ) : (
                            <>
                              {isSignedIn && !card.repoUrl && card.readmeMarkdown && (
                                <button
                                  type="button"
                                  onClick={() => openPublishModal(idx, card)}
                                  className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                                >
                                  <GitBranch size={12} /> ADD TO GITHUB
                                </button>
                              )}
                              {card.readmeMarkdown && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedReadmeIdx(readmeOpen ? null : idx)}
                                  className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                                >
                                  {readmeOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                  {readmeOpen ? 'HIDE README' : 'PREVIEW README'}
                                </button>
                              )}
                              {card.readmeMarkdown && (
                                <button
                                  type="button"
                                  onClick={() => void copyAnswer(`readme-${idx}`, card.readmeMarkdown!)}
                                  className="inline-flex items-center gap-1.5 border border-[#DCD4C3] bg-[#FCFBF8] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                                >
                                  <Clipboard size={11} />
                                  {copied === `readme-${idx}` ? 'COPIED README' : 'COPY README'}
                                </button>
                              )}
                            </>
                          )}
                        </div>

                        {!isUpgrade && readmeOpen && card.readmeMarkdown && (
                          <pre className="mt-4 max-h-80 overflow-auto border border-[#DCD4C3] bg-[#F7F4EC] p-4 font-mono text-[11px] leading-5 text-[#181715] whitespace-pre-wrap">
                            {card.readmeMarkdown}
                          </pre>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <p className="font-serif text-xl text-[#181715]">No role-specific projects attached yet</p>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#5C554C]">
                    This packet was created before job-targeted project planning was enabled. Generate a plan to inspect existing repo upgrades first or Blueprint Mode starter projects.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => void handleGenerateProjectPlan()}
                      className="inline-flex items-center gap-2 border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={generating ? 'animate-spin' : ''} />
                      {generating ? 'GENERATING…' : 'GENERATE PROJECT PLAN'}
                    </button>
                    <Link
                      href="/audit"
                      className="inline-flex items-center gap-2 border border-[#C8BC9F] bg-[#FCFBF8] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] hover:border-[#181715]"
                    >
                      OPEN GITHUB STUDIO →
                    </Link>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Sticky Packet Sidebar */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[92px]">
          <section className="packet-card">
            <div className="flex items-start justify-between">
              <div>
                <div className="eyebrow">
                  <LockKeyhole size={11} /> APPLICATION PACKET
                </div>
                <h2 className="mt-2 font-serif text-xl text-[#181715]">Ready when you are</h2>
              </div>
              <div className="grid size-9 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
                <Check size={16} />
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {[
                'Tailored resume',
                'Cover letter',
                'Screening answers',
                ...((packet.projectRecommendations?.length ?? 0) > 0 ? ['Project plan'] : []),
                'Evidence-grounded',
              ].map((item) => (
                <div key={item} className="flex items-center justify-between text-xs">
                  <span className="text-[#5C554C]">{item}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#8C7245]">
                    <Check size={11} /> Included
                  </span>
                </div>
              ))}
            </div>

            <div className="my-5 h-px bg-[#DCD4C3]" />

            <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
              SCREENING QUESTIONS
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-[#5C554C]">
              Edit and copy before submitting.
            </p>

            <div className="mt-4 space-y-4">
              {packet.screeningAnswers.map((qa, idx) => (
                <div key={idx}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#181715]" htmlFor={`screening-${idx}`}>
                      {qa.question}
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyAnswer(String(idx), qa.answer)}
                      className="copy-button"
                    >
                      <Clipboard size={11} />
                      {copied === String(idx) ? 'COPIED' : 'COPY'}
                    </button>
                  </div>
                  <textarea
                    id={`screening-${idx}`}
                    rows={4}
                    value={qa.answer}
                    onChange={(event) => {
                      const nextAnswer = event.target.value
                      updateActivePacket((p) => ({
                        ...p,
                        screeningAnswers: p.screeningAnswers.map((item, i) =>
                          i === idx ? { ...item, answer: nextAnswer } : item,
                        ),
                      }))
                    }}
                    className="screening-answer"
                  />
                </div>
              ))}
            </div>

            {copyError && <p role="status" className="mt-2 text-[11px] text-[#8B4A2B]">{copyError}</p>}

            <button
              type="button"
              onClick={() => window.print()}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 border border-[#181715] bg-[#181715] px-4 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
            >
              <Download size={13} /> EXPORT PDF
            </button>

            {active.applyUrl && (
              <a
                href={active.applyUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#181715] hover:border-[#181715]"
              >
                OPEN JOB PORTAL <ExternalLink size={12} />
              </a>
            )}
          </section>

          <Link
            href="/audit"
            className="flex items-center justify-between border border-[#DCD4C3] bg-[#F2EDE3] px-4 py-3 text-xs text-[#181715] hover:border-[#8C7245]"
          >
            <span>Strengthen repo proof first</span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
              GitHub Audit &amp; Blueprints →
            </span>
          </Link>
        </aside>
      </div>

      {publishCardIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add project blueprint to GitHub"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg border border-[#BFA97E] bg-[#FCFBF8] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C7245]">
                  BLUEPRINT MODE · PUBLISH REPOSITORY
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#181715]">Add to GitHub</h2>
              </div>
              <button
                type="button"
                onClick={() => setPublishCardIdx(null)}
                aria-label="Close publish dialog"
                className="border border-[#DCD4C3] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={(e) => void handlePublishBlueprintToGitHub(e)} className="mt-4 space-y-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C554C]">
                  Repository Name
                </label>
                <input
                  type="text"
                  required
                  value={publishRepoName}
                  onChange={(e) => setPublishRepoName(e.target.value)}
                  className="mt-1.5 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C554C]">
                  Description
                </label>
                <input
                  type="text"
                  value={publishDescription}
                  onChange={(e) => setPublishDescription(e.target.value)}
                  className="mt-1.5 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C554C]">
                  GitHub Personal Access Token (one-time, never stored)
                </label>
                <input
                  type="password"
                  required
                  placeholder="ghp_... or github_pat_..."
                  value={publishToken}
                  onChange={(e) => setPublishToken(e.target.value)}
                  className="mt-1.5 w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                />
                <p className="mt-1 text-[11px] text-[#6B6358]">
                  Needs repo creation + contents write permission. Creates the repository and commits the tailored README.md.
                </p>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#181715]">
                <input
                  type="checkbox"
                  checked={publishPrivate}
                  onChange={(e) => setPublishPrivate(e.target.checked)}
                />
                Create as a private repository
              </label>

              {publishError && (
                <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-3 py-2 text-xs text-[#8B4A2B]">
                  {publishError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPublishCardIdx(null)}
                  className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={publishingRepo}
                  className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                >
                  <GitBranch size={12} />
                  {publishingRepo ? 'CREATING REPO…' : 'CREATE REPO & COMMIT README'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
