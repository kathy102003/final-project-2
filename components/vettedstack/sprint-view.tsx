'use client'

import { FormEvent, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Compass,
  FolderGit2,
  GitBranch,
  LoaderCircle,
  X,
} from 'lucide-react'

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

type RepoDossier = {
  fullName: string
  name: string
  htmlUrl: string
  language: string
  estimatedLoc: number
  keywordMatch: number
  architecturalDepth: number
  whatDemonstrates: string
  seniorityGap: string
  upgrades: string[]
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

type ProjectBlueprint = {
  id: string
  repoName: string
  title: string
  tagline: string
  difficulty: string
  estimatedHours: string
  whyItStandsOut: string
  techStack: string[]
  architectureHighlights: string[]
  milestones: string[]
  readmeMarkdown: string
  publishedUrl?: string | null
}

type SavedBlueprintSet = {
  id: string
  targetRole: string
  experienceLevel: string
  focusArea: string
  skills: string[]
  blueprints: ProjectBlueprint[]
  createdAt: string
}

const EXPERIENCE_LEVELS = ['Student / Entry', 'Junior / New Grad', 'Mid-Level', 'Senior']

function RepoDossierCard({ dossier }: { dossier: RepoDossier }) {
  const cleanUrl = dossier.htmlUrl.replace(/^https?:\/\//, '')

  return (
    <div className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5DEC9] pb-6">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            {dossier.language.toUpperCase()} · {Number(dossier.estimatedLoc || 0).toLocaleString()} LOC
          </p>
          <h4 className="mt-1.5 font-serif text-3xl font-normal text-[#181715] sm:text-4xl">
            {dossier.name}
          </h4>
          <a
            href={dossier.htmlUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-[#6B6358] hover:text-[#181715]"
          >
            {cleanUrl} <ArrowUpRight size={12} />
          </a>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="border border-[#DCD4C3] bg-[#F7F4EC] px-5 py-3.5 text-right">
            <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">SURFACE SIGNAL</p>
            <p className="mt-1 font-serif text-xl uppercase tracking-[0.04em] text-[#181715]">
              {dossier.keywordMatch}% KEYWORD MATCH
            </p>
          </div>
          <div className="border border-[#BFA97E] bg-[#FCFBF8] px-5 py-3.5 text-right">
            <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">ARCHITECTURAL DEPTH</p>
            <p className="mt-1 font-serif text-xl uppercase tracking-[0.04em] text-[#181715]">
              {dossier.architecturalDepth} / 100 DEPTH
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-8 border-b border-[#E5DEC9] py-7 lg:grid-cols-2">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            WHAT YOUR CODE DEMONSTRATES
          </p>
          <p className="mt-3 text-sm leading-7 text-[#181715]">{dossier.whatDemonstrates}</p>
        </div>

        <div className="border-l-2 border-[#8B4A2B] bg-[#F4F0E7] px-6 py-5">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8B4A2B]">
            SENIORITY &amp; ROLE CREDIBILITY GAP
          </p>
          <p className="mt-3 text-sm leading-7 text-[#4A443C]">{dossier.seniorityGap}</p>
        </div>
      </div>

      <div className="pt-7">
        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
          RECOMMENDED ARCHITECTURAL UPGRADES TO CLOSE GAP
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {dossier.upgrades.slice(0, 3).map((upgrade, index) => (
            <div key={index} className="border border-[#DCD4C3] bg-[#F8F5EE] p-5">
              <span className="font-serif text-sm text-[#8C7245]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <p className="mt-2 text-xs leading-6 text-[#4A443C]">{upgrade}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function SprintView({
  initialHandle = '',
  initialTargetRole = '',
  initialSkills = [],
}: {
  initialHandle?: string
  initialTargetRole?: string
  initialSkills?: string[]
}) {
  const [mode, setMode] = useState<'audit' | 'blueprint'>('audit')

  // Audit mode state
  const [profile, setProfile] = useState(initialHandle)
  const [targetRole, setTargetRole] = useState(initialTargetRole)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AuditResult | null>(null)
  const [savedAudits, setSavedAudits] = useState<SavedAudit[]>([])
  const [selectedRepoKey, setSelectedRepoKey] = useState<string | null>(null)
  const [dossierCache, setDossierCache] = useState<Record<string, RepoDossier>>({})
  const [loadingRepo, setLoadingRepo] = useState<string | null>(null)
  const [repoError, setRepoError] = useState('')

  // Blueprint mode state
  const [blueprintTargetRole, setBlueprintTargetRole] = useState(
    initialTargetRole || 'Full-Stack Software Engineer',
  )
  const [blueprintSkills, setBlueprintSkills] = useState(initialSkills.join(', '))
  const [experienceLevel, setExperienceLevel] = useState('Student / Entry')
  const [focusArea, setFocusArea] = useState('')
  const [blueprintSets, setBlueprintSets] = useState<SavedBlueprintSet[]>([])
  const [activeBlueprintSet, setActiveBlueprintSet] = useState<SavedBlueprintSet | null>(null)
  const [generatingBlueprints, setGeneratingBlueprints] = useState(false)
  const [blueprintError, setBlueprintError] = useState('')
  const [expandedReadmeId, setExpandedReadmeId] = useState<string | null>(null)
  const [copiedBlueprintId, setCopiedBlueprintId] = useState<string | null>(null)

  // Publish to GitHub modal state
  const [publishTarget, setPublishTarget] = useState<{
    setId: string
    blueprint: ProjectBlueprint
  } | null>(null)
  const [publishRepoName, setPublishRepoName] = useState('')
  const [publishDescription, setPublishDescription] = useState('')
  const [publishPrivate, setPublishPrivate] = useState(false)
  const [publishReadme, setPublishReadme] = useState('')
  const [publishToken, setPublishToken] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [publishedRepoUrl, setPublishedRepoUrl] = useState('')
  const [copiedFallbackId, setCopiedFallbackId] = useState(false)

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

  async function loadSavedBlueprints() {
    try {
      const response = await fetch('/api/github-blueprint', { cache: 'no-store' })
      if (!response.ok) return
      const payload = (await response.json()) as { blueprintSets?: SavedBlueprintSet[] }
      const list = Array.isArray(payload.blueprintSets) ? payload.blueprintSets : []
      setBlueprintSets(list)
      if (list.length > 0) {
        setActiveBlueprintSet((current) => current ?? list[0])
      }
    } catch {
      // Keep interactive form usable even if history cannot be loaded.
    }
  }

  useEffect(() => {
    void loadSavedAudits()
    void loadSavedBlueprints()
  }, [])

  async function handleGenerateBlueprints(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setGeneratingBlueprints(true)
    setBlueprintError('')
    try {
      const response = await fetch('/api/github-blueprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: blueprintTargetRole.trim() || 'Software Engineer',
          skills: blueprintSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          experienceLevel,
          focusArea: focusArea.trim(),
        }),
      })
      const payload = (await response.json()) as { set?: SavedBlueprintSet; error?: string }
      if (!response.ok || !payload.set) {
        throw new Error(payload.error || 'Could not generate project blueprints.')
      }
      const createdSet = payload.set
      setActiveBlueprintSet(createdSet)
      setBlueprintSets((prev) => [createdSet, ...prev.filter((s) => s.id !== createdSet.id)])
      setExpandedReadmeId(createdSet.blueprints[0]?.id ?? null)
    } catch (caught) {
      setBlueprintError(
        caught instanceof Error ? caught.message : 'Could not generate project blueprints.',
      )
    } finally {
      setGeneratingBlueprints(false)
    }
  }

  function openPublishModal(setId: string, blueprint: ProjectBlueprint) {
    setPublishTarget({ setId, blueprint })
    setPublishRepoName(blueprint.repoName)
    setPublishDescription(blueprint.tagline.slice(0, 240))
    setPublishPrivate(false)
    setPublishReadme(blueprint.readmeMarkdown)
    setPublishToken('')
    setPublishError('')
    setPublishedRepoUrl(blueprint.publishedUrl || '')
    setCopiedFallbackId(false)
  }

  async function handlePublishToGitHub(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!publishTarget) return
    setPublishing(true)
    setPublishError('')
    try {
      const response = await fetch('/api/github-blueprint/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: publishToken.trim(),
          repoName: publishRepoName.trim(),
          description: publishDescription.trim(),
          isPrivate: publishPrivate,
          readmeMarkdown: publishReadme,
          setId: publishTarget.setId,
          blueprintId: publishTarget.blueprint.id,
        }),
      })
      const payload = (await response.json()) as { repoUrl?: string; error?: string }
      if (!response.ok || !payload.repoUrl) {
        throw new Error(payload.error || 'Could not create GitHub repository.')
      }
      const createdUrl = payload.repoUrl
      setPublishedRepoUrl(createdUrl)
      setPublishToken('')

      const updateBpList = (list: ProjectBlueprint[]) =>
        list.map((bp) =>
          bp.id === publishTarget.blueprint.id
            ? { ...bp, publishedUrl: createdUrl, repoName: publishRepoName.trim() }
            : bp,
        )

      setActiveBlueprintSet((curr) =>
        curr && curr.id === publishTarget.setId
          ? { ...curr, blueprints: updateBpList(curr.blueprints) }
          : curr,
      )
      setBlueprintSets((prev) =>
        prev.map((set) =>
          set.id === publishTarget.setId
            ? { ...set, blueprints: updateBpList(set.blueprints) }
            : set,
        ),
      )
    } catch (caught) {
      setPublishError(
        caught instanceof Error ? caught.message : 'Could not publish repository to GitHub.',
      )
    } finally {
      setPublishing(false)
    }
  }

  async function copyReadmeText(blueprintId: string, markdown: string) {
    try {
      await navigator.clipboard.writeText(markdown)
      setCopiedBlueprintId(blueprintId)
      window.setTimeout(() => {
        setCopiedBlueprintId((curr) => (curr === blueprintId ? null : curr))
      }, 1800)
    } catch {
      // Ignore clipboard failures.
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setSelectedRepoKey(null)
    setRepoError('')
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

  async function inspectRepo(rowKey: string, fullName: string) {
    if (selectedRepoKey === rowKey) {
      setSelectedRepoKey(null)
      setRepoError('')
      return
    }
    setSelectedRepoKey(rowKey)
    setRepoError('')

    if (dossierCache[fullName]) return

    setLoadingRepo(fullName)
    try {
      const response = await fetch('/api/github-audit/repo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          targetRole: result?.targetRole || targetRole.trim(),
        }),
      })
      const payload = (await response.json()) as RepoDossier & { error?: string }
      if (!response.ok) throw new Error(payload.error || 'Could not audit this repository.')
      setDossierCache((current) => ({ ...current, [fullName]: payload }))
    } catch (caught) {
      setRepoError(caught instanceof Error ? caught.message : 'Could not audit this repository.')
    } finally {
      setLoadingRepo((current) => (current === fullName ? null : current))
    }
  }

  const report = result?.report
  const displayTitle = result?.profile?.name || result?.profile?.login || result?.targetLabel || ''
  const profileUrl = result?.profile?.html_url || result?.targetUrl || ''
  const displayLink = profileUrl.replace(/^https?:\/\//, '')

  const potential = report?.projectPotential ?? null
  const rankedRepos = (potential?.rankedRepositories ?? []).slice(0, 5)
  const topRepoName = potential?.topRepository || rankedRepos[0]?.fullName || null
  const repoLookup = new Map((result?.repositories ?? []).map((repo) => [repo.full_name, repo]))
  const sampledSet = new Set(result?.codeEvidenceRepositories ?? [])

  function renderExpandedDossier(rowKey: string, fullName: string, repoShortName: string) {
    if (selectedRepoKey !== rowKey) return null
    const dossier = dossierCache[fullName]
    const isLoadingThis = loadingRepo === fullName

    return (
      <div className="border-t border-[#DCD4C3] bg-[#F2EDE3] p-4 sm:p-6">
        {isLoadingThis && (
          <div className="flex items-center gap-2.5 border border-[#C8BC9F] bg-[#FCFBF8] px-5 py-4 text-xs text-[#5C554C]">
            <LoaderCircle size={14} className="animate-spin text-[#8C7245]" />
            Auditing <strong className="font-medium text-[#181715]">{repoShortName}</strong> code depth…
          </div>
        )}
        {repoError && !isLoadingThis && !dossier && (
          <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
            {repoError}
          </p>
        )}
        {dossier && <RepoDossierCard dossier={dossier} />}
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-6xl pb-12">
      <header className="mb-6">
        <p className="eyebrow">SECTION II · CODE DEPTH &amp; PORTFOLIO BUILDER</p>
        <h1 className="mt-2 font-serif text-3xl text-[#181715] sm:text-4xl">GitHub Studio</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#5C554C]">
          Audit existing public repositories for architectural depth, or generate build-ready project blueprints and initialize them on GitHub.
        </p>

        {/* Dual Mode Switcher */}
        <div
          role="tablist"
          aria-label="GitHub Studio mode"
          className="mt-5 flex flex-wrap gap-2 border-b border-[#DCD4C3] pb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'audit'}
            onClick={() => setMode('audit')}
            className={`inline-flex items-center gap-2 border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              mode === 'audit'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            <FolderGit2 size={13} /> AUDIT MODE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'blueprint'}
            onClick={() => setMode('blueprint')}
            className={`inline-flex items-center gap-2 border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              mode === 'blueprint'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            <Compass size={13} /> BLUEPRINT MODE
          </button>
        </div>
      </header>

      {mode === 'audit' ? (
        <>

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
                onClick={() => {
                  setResult(item.result)
                  setSelectedRepoKey(null)
                  setRepoError('')
                }}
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
            Enter a GitHub username or profile URL above to crawl all public repositories, rank the top 5 highest-potential projects, and inspect any repository in depth.
          </p>
        </div>
      )}

      {result && report && (result.repositoryCount <= 2 || report.architecturalDepth < 55) && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-[#BFA97E] bg-[#F7F4EC] px-5 py-3.5">
          <p className="text-xs text-[#181715]">
            <strong className="font-medium">Early-stage or light GitHub profile detected:</strong>{' '}
            Switch to Blueprint Mode to generate role-aligned portfolio project plans and commit starter READMEs straight to GitHub.
          </p>
          <button
            type="button"
            onClick={() => setMode('blueprint')}
            className="shrink-0 border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
          >
            SWITCH TO BLUEPRINT MODE →
          </button>
        </div>
      )}

      {result && report && (
        <article className="mt-6 border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
          {/* Profile Summary Header */}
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

          {/* Top 5 Potential Repositories Ranking */}
          {(topRepoName || rankedRepos.length > 0) && (
            <section className="border-b border-[#E5DEC9] py-7">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    TOP 5 POTENTIAL REPOSITORIES · CLICK ANY REPO FOR FULL DEPTH AUDIT
                  </p>
                  <h3 className="mt-1.5 font-serif text-2xl text-[#181715]">
                    Highest-Potential Repositories for {result.targetRole || 'Your Target Role'}
                  </h3>
                </div>
              </div>

              {rankedRepos.length > 0 && (
                <div className="divide-y divide-[#E5DEC9] border border-[#DCD4C3] bg-[#FCFBF8]">
                  {rankedRepos.map((item, index) => {
                    const meta = repoLookup.get(item.fullName)
                    const rowKey = `top:${item.fullName}`
                    const isExpanded = selectedRepoKey === rowKey
                    const isStrong = item.score >= 75
                    const shortName = meta?.name || item.fullName.split('/')[1] || item.fullName

                    return (
                      <div key={item.fullName}>
                        <div className="p-5 transition hover:bg-[#FAF7F0]">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex min-w-0 items-baseline gap-3">
                              <span className="font-serif text-xl text-[#8C7245]">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void inspectRepo(rowKey, item.fullName)}
                                    className="text-left font-serif text-xl text-[#181715] hover:underline"
                                  >
                                    {shortName}
                                  </button>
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

                            <div className="flex flex-wrap items-center gap-3 text-right">
                              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                                {item.roleFit}
                              </span>
                              <span className="font-serif text-xl text-[#181715]">
                                {item.score} / 100
                              </span>
                              <button
                                type="button"
                                onClick={() => void inspectRepo(rowKey, item.fullName)}
                                aria-expanded={isExpanded}
                                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                                  isExpanded
                                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                                    : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                                }`}
                              >
                                {isExpanded ? 'CLOSE' : 'VIEW DEPTH AUDIT'}
                                {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 h-[3px] w-full bg-[#E6DFD1]">
                            <div
                              className={`h-full ${isStrong ? 'bg-[#181715]' : 'bg-[#8C7245]'}`}
                              style={{ width: `${Math.max(4, Math.min(100, item.score))}%` }}
                            />
                          </div>

                          <p className="mt-3 text-xs leading-6 text-[#4A443C]">
                            <span className="mr-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                              REASON FOR POTENTIAL:
                            </span>
                            {item.reason}
                          </p>
                        </div>

                        {renderExpandedDossier(rowKey, item.fullName, shortName)}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3-Column Recommended Portfolio Upgrades */}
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

          {/* Public Repository Inventory (also clickable for full repo dossier) */}
          {result.repositories.length > 0 && (
            <div className="pt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    PUBLIC REPOSITORY INVENTORY · CLICK ANY REPO TO AUDIT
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
                {result.repositories.map((repo) => {
                  const rowKey = `inv:${repo.full_name}`
                  const isExpanded = selectedRepoKey === rowKey

                  return (
                    <div key={repo.full_name}>
                      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#F7F4EC]">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void inspectRepo(rowKey, repo.full_name)}
                              className="text-left text-sm font-medium text-[#181715] hover:underline"
                            >
                              {repo.name}
                            </button>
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
                          <button
                            type="button"
                            onClick={() => void inspectRepo(rowKey, repo.full_name)}
                            aria-expanded={isExpanded}
                            className={`inline-flex items-center gap-1 border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] transition ${
                              isExpanded
                                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                                : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                            }`}
                          >
                            {isExpanded ? 'CLOSE' : 'VIEW DEPTH AUDIT'}
                          </button>
                        </div>
                      </div>

                      {renderExpandedDossier(rowKey, repo.full_name, repo.name)}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </article>
      )}
        </>
      ) : (
        <div className="space-y-6">
          {/* Blueprint Generator Form */}
          <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-5 sm:p-6">
            <form onSubmit={handleGenerateBlueprints} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    TARGET ROLE
                  </span>
                  <input
                    value={blueprintTargetRole}
                    onChange={(event) => setBlueprintTargetRole(event.target.value)}
                    placeholder="e.g. Backend Engineer, Full-Stack Developer"
                    required
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none placeholder:text-[#9E9486] focus:border-[#181715]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    EXPERIENCE LEVEL
                  </span>
                  <select
                    value={experienceLevel}
                    onChange={(event) => setExperienceLevel(event.target.value)}
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none focus:border-[#181715]"
                  >
                    {EXPERIENCE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    TECH STACK / SKILLS
                  </span>
                  <input
                    value={blueprintSkills}
                    onChange={(event) => setBlueprintSkills(event.target.value)}
                    placeholder="TypeScript, Next.js, PostgreSQL, Python"
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none placeholder:text-[#9E9486] focus:border-[#181715]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    FOCUS DOMAIN (OPTIONAL)
                  </span>
                  <input
                    value={focusArea}
                    onChange={(event) => setFocusArea(event.target.value)}
                    placeholder="e.g. Fintech, Developer Tools, AI Agents, Healthcare"
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none placeholder:text-[#9E9486] focus:border-[#181715]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#5C554C]">
                  Generates 3 tailored architecture blueprints with complete README.md starters you can publish directly to GitHub.
                </p>
                <button
                  type="submit"
                  disabled={generatingBlueprints || !blueprintTargetRole.trim()}
                  className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 border border-[#181715] bg-[#181715] px-5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] transition hover:bg-[#2E2B26] disabled:opacity-60"
                >
                  {generatingBlueprints && <LoaderCircle size={13} className="animate-spin" />}
                  {generatingBlueprints ? 'GENERATING…' : 'GENERATE BLUEPRINTS'}
                </button>
              </div>
            </form>

            {blueprintError && (
              <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
                {blueprintError}
              </p>
            )}
          </section>

          {/* Saved Blueprint Sets History */}
          {blueprintSets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                SAVED BLUEPRINT SETS
              </span>
              {blueprintSets.map((set) => {
                const isSelected = activeBlueprintSet?.id === set.id
                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => {
                      setActiveBlueprintSet(set)
                      setExpandedReadmeId(null)
                    }}
                    className={`border px-3 py-1.5 text-xs transition ${
                      isSelected
                        ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                        : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
                    }`}
                  >
                    {set.targetRole} · {set.experienceLevel}
                  </button>
                )
              })}
            </div>
          )}

          {!activeBlueprintSet && !generatingBlueprints && (
            <div className="border border-dashed border-[#C8BC9F] bg-[#FCFBF8] px-6 py-12 text-center">
              <Compass size={22} className="mx-auto text-[#8C7245]" />
              <p className="mt-3 font-serif text-2xl text-[#181715]">
                Build your engineering proof from scratch
              </p>
              <p className="mx-auto mt-1.5 max-w-lg text-xs leading-6 text-[#5C554C]">
                Tell us your target role and tech stack above to generate 3 realistic project blueprints with full README specs you can publish straight to your GitHub account.
              </p>
            </div>
          )}

          {activeBlueprintSet && (
            <div className="space-y-4">
              {activeBlueprintSet.blueprints.map((bp, index) => {
                const showReadme = expandedReadmeId === bp.id
                return (
                  <article key={bp.id} className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                          <span>{String(index + 1).padStart(2, '0')}</span>
                          <span>·</span>
                          <span>{bp.difficulty}</span>
                          <span>·</span>
                          <span>{bp.estimatedHours}</span>
                          {bp.publishedUrl && (
                            <a
                              href={bp.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] text-[#181715] hover:border-[#181715]"
                            >
                              PUBLISHED ON GITHUB <ArrowUpRight size={10} />
                            </a>
                          )}
                        </div>

                        <h2 className="mt-1.5 font-serif text-2xl text-[#181715] sm:text-3xl">
                          {bp.title}
                        </h2>
                        <p className="mt-0.5 font-mono text-xs text-[#6B6358]">{bp.repoName}</p>
                        <p className="mt-2 text-xs leading-6 text-[#4A443C]">{bp.tagline}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPublishModal(activeBlueprintSet.id, bp)}
                          className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                        >
                          <GitBranch size={12} /> ADD TO GITHUB
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReadmeId((curr) => (curr === bp.id ? null : bp.id))
                          }
                          className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                        >
                          {showReadme ? 'HIDE README.MD' : 'PREVIEW README.MD'}
                          {showReadme ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => void copyReadmeText(bp.id, bp.readmeMarkdown)}
                          className="inline-flex items-center gap-1.5 border border-[#DCD4C3] bg-[#F7F4EC] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                        >
                          {copiedBlueprintId === bp.id ? (
                            <Check size={12} className="text-[#8C7245]" />
                          ) : (
                            <Clipboard size={12} />
                          )}
                          {copiedBlueprintId === bp.id ? 'COPIED' : 'COPY README'}
                        </button>
                      </div>
                    </div>

                    <div className="mt-5 space-y-5">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                          WHY IT STANDS OUT
                        </p>
                        <p className="mt-1.5 text-xs leading-6 text-[#181715]">{bp.whyItStandsOut}</p>
                      </div>

                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                          TECH STACK
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {bp.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="border border-[#C8BC9F] bg-[#F2EDE3] px-2.5 py-1 text-[11px] text-[#181715]"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-5 border-t border-[#E5DEC9] pt-5 sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                            ARCHITECTURE HIGHLIGHTS
                          </p>
                          <ul className="mt-2 space-y-1.5 text-xs leading-6 text-[#181715]">
                            {bp.architectureHighlights.map((item, hi) => (
                              <li key={hi} className="flex gap-2">
                                <span className="text-[#8C7245]">—</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                            BUILD MILESTONES
                          </p>
                          <ol className="mt-2 space-y-1.5 text-xs leading-6 text-[#181715]">
                            {bp.milestones.map((item, mi) => (
                              <li key={mi} className="flex gap-2">
                                <span className="font-serif text-[#8C7245]">
                                  {String(mi + 1).padStart(2, '0')}
                                </span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>

                      {showReadme && (
                        <div className="border-t border-[#E5DEC9] pt-5">
                          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                            README.MD PREVIEW
                          </p>
                          <div className="mt-2 border border-[#DCD4C3] bg-[#F7F4EC] p-4">
                            <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-[#181715]">
                              {bp.readmeMarkdown}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Publish Blueprint to GitHub Modal */}
      {publishTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-github-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/40 p-4 backdrop-blur-[1px]"
          onClick={() => !publishing && setPublishTarget(null)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[#BFA97E] bg-[#FCFBF8] p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  GITHUB REPOSITORY INITIALIZER
                </p>
                <h2 id="publish-github-title" className="mt-1 font-serif text-2xl text-[#181715]">
                  Commit Blueprint README to GitHub
                </h2>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPublishTarget(null)}
                aria-label="Close publish modal"
                className="border border-[#DCD4C3] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
              >
                <X size={15} />
              </button>
            </div>

            {publishedRepoUrl ? (
              <div className="mt-5 space-y-4">
                <div className="border border-[#BFA97E] bg-[#F2EDE3] p-5">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    <Check size={13} /> REPOSITORY CREATED &amp; README COMMITTED
                  </p>
                  <p className="mt-2 text-xs text-[#181715]">
                    Your starter repository and project README.md are now live on GitHub.
                  </p>
                  <a
                    href={publishedRepoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                  >
                    OPEN REPO ON GITHUB <ArrowUpRight size={12} />
                  </a>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPublishTarget(null)}
                    className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                  >
                    DONE
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(event) => void handlePublishToGitHub(event)} className="mt-4 space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="publish-repo-name"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      REPOSITORY NAME
                    </label>
                    <input
                      id="publish-repo-name"
                      type="text"
                      required
                      value={publishRepoName}
                      onChange={(event) => setPublishRepoName(event.target.value)}
                      className="mt-1 w-full border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-2 font-mono text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      VISIBILITY
                    </p>
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPublishPrivate(false)}
                        className={`flex-1 border py-2 text-[10px] font-medium uppercase tracking-[0.13em] ${
                          !publishPrivate
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C]'
                        }`}
                      >
                        PUBLIC REPO
                      </button>
                      <button
                        type="button"
                        onClick={() => setPublishPrivate(true)}
                        className={`flex-1 border py-2 text-[10px] font-medium uppercase tracking-[0.13em] ${
                          publishPrivate
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C]'
                        }`}
                      >
                        PRIVATE REPO
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="publish-description"
                    className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                  >
                    REPOSITORY DESCRIPTION
                  </label>
                  <input
                    id="publish-description"
                    type="text"
                    value={publishDescription}
                    onChange={(event) => setPublishDescription(event.target.value)}
                    className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="publish-readme"
                    className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                  >
                    README.MD CONTENT
                  </label>
                  <textarea
                    id="publish-readme"
                    rows={8}
                    required
                    value={publishReadme}
                    onChange={(event) => setPublishReadme(event.target.value)}
                    className="mt-1 w-full border border-[#DCD4C3] bg-[#F7F4EC] p-3 font-mono text-xs leading-5 text-[#181715] outline-none focus:border-[#181715]"
                  />
                </div>

                <div className="border border-[#E5DEC9] bg-[#F7F4EC] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="publish-token"
                      className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      GITHUB PERSONAL ACCESS TOKEN
                    </label>
                    <a
                      href="https://github.com/settings/tokens/new?scopes=repo&description=VettedStack+Blueprint"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#181715] underline decoration-[#C8BC9F] underline-offset-4 hover:decoration-[#181715]"
                    >
                      GENERATE TOKEN ON GITHUB <ArrowUpRight size={10} />
                    </a>
                  </div>
                  <input
                    id="publish-token"
                    type="password"
                    required
                    value={publishToken}
                    onChange={(event) => setPublishToken(event.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    className="mt-1.5 w-full border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#5C554C]">
                    Used once to create your repository and commit README.md — never stored on VettedStack.
                  </p>
                </div>

                {publishError && (
                  <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-3.5 py-2.5 text-xs text-[#8B4A2B]">
                    {publishError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DEC9] pt-4">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(publishReadme)
                        setCopiedFallbackId(true)
                      } catch {
                        // Ignore clipboard failures.
                      }
                      window.open(
                        `https://github.com/new?name=${encodeURIComponent(publishRepoName)}&description=${encodeURIComponent(publishDescription)}`,
                        '_blank',
                        'noopener,noreferrer',
                      )
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.13em] text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                  >
                    {copiedFallbackId ? 'COPIED README · OPENING' : 'COPY README & OPEN GITHUB.COM/NEW'}{' '}
                    <ArrowUpRight size={11} />
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => setPublishTarget(null)}
                      className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                    >
                      CANCEL
                    </button>
                    <button
                      type="submit"
                      disabled={publishing || !publishToken.trim()}
                      className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                    >
                      {publishing && <LoaderCircle size={12} className="animate-spin" />}
                      {publishing ? 'PUBLISHING…' : 'CREATE REPO & COMMIT README'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
