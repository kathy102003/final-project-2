'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  Link2,
  LoaderCircle,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { buildCompanyLogoCandidates } from '@/lib/company-logo'
import { LocationInput } from '@/components/vettedstack/location-input'
import { extractGitHubHandle } from '@/lib/github-handle'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import { sanitizeJobTitle, type CuratedRole, type SavedCalibrationProfile } from '@/lib/role-ledger'
import { dislikeOptions, roleOptions, techOptions } from '@/lib/vettedstack-data'

type FilterMode = 'all' | 'active' | 'expiring'

const workStyleOptions = ['Remote', 'Hybrid', 'On-site', 'Does not matter']
const companySizeOptions = ['Startup', 'Mid-size', 'Enterprise', 'Does not matter']
const employmentTypeOptions = ['Full-time', 'Internship', 'Part-time', 'Does not matter']

type ParsedResumeResponse = {
  parsed?: {
    resumeFilename: string
    fullName: string
    email: string
    phone: string
    location: string
    education: string
    githubUsername: string
    roles: string[]
    loves: string[]
    experienceSummary: string
    projects: string[]
    resumeText: string
  }
  error?: string
}

function isExpiringRole(role: CuratedRole) {
  if (typeof role.isAboutToExpire === 'boolean') return role.isAboutToExpire
  return /(\b(1[4-9]|[2-9]\d|\d{3})\+?\s*day|\bmonth)/i.test(role.posted) || role.ghostProbability >= 45
}

function mergeUniqueOptions(defaults: string[], current: string[]) {
  const seen = new Set<string>()
  const merged: string[] = []
  for (const item of [...defaults, ...current]) {
    const trimmed = item.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(trimmed)
  }
  return merged
}

function buildDraftFromAnswers(answers: OnboardingAnswers): OnboardingAnswers {
  return {
    resumeFilename: answers.resumeFilename ?? '',
    githubUsername: answers.githubUsername ?? '',
    roles: Array.isArray(answers.roles) ? [...answers.roles] : [],
    loves: Array.isArray(answers.loves) ? [...answers.loves] : [],
    dislikes: Array.isArray(answers.dislikes) ? [...answers.dislikes] : [],
    workStyle: answers.workStyle || 'Remote',
    companySize: answers.companySize || 'Mid-size',
    profileMode: answers.profileMode ?? 'manual',
    fullName: answers.fullName ?? '',
    email: answers.email ?? '',
    phone: answers.phone ?? '',
    location: answers.location ?? '',
    education: answers.education ?? '',
    employmentTypes:
      Array.isArray(answers.employmentTypes) && answers.employmentTypes.length > 0
        ? [...answers.employmentTypes]
        : ['Full-time'],
    salaryFloor: typeof answers.salaryFloor === 'number' ? answers.salaryFloor : 70000,
    resumeText: answers.resumeText ?? '',
    experienceSummary: answers.experienceSummary ?? '',
    projects: Array.isArray(answers.projects) ? [...answers.projects] : [],
  }
}

function CompanyLogo({
  company,
  logo,
  applyUrl,
}: {
  company: string
  logo?: string | null
  applyUrl?: string | null
}) {
  const candidates = useMemo(
    () =>
      buildCompanyLogoCandidates({
        company,
        primaryLogo: logo,
        applyUrls: [applyUrl],
      }),
    [company, logo, applyUrl],
  )
  const [candidateIndex, setCandidateIndex] = useState(0)

  useEffect(() => {
    setCandidateIndex(0)
  }, [company, logo, applyUrl])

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

function RoleDossierContent({
  role,
  onTailor,
  hideActions = false,
  singleColumn = false,
  isSignedIn = false,
  isSaved = false,
  isSaving = false,
  onToggleSave,
}: {
  role: CuratedRole
  onTailor: () => void
  hideActions?: boolean
  singleColumn?: boolean
  isSignedIn?: boolean
  isSaved?: boolean
  isSaving?: boolean
  onToggleSave?: () => void
}) {
  return (
    <div className="space-y-5">
      <div className={`grid grid-cols-1 gap-5 ${singleColumn ? '' : 'xl:grid-cols-2'}`}>
        <div className="space-y-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              ABOUT THE COMPANY
            </p>
            <p className="mt-1.5 text-xs leading-6 text-[#181715]">{role.aboutCompany}</p>
          </div>

          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              ROLE MANDATE
            </p>
            <p className="mt-1.5 text-xs leading-6 text-[#181715]">{role.roleMandate}</p>
          </div>

          {role.missingCompetencies.length > 0 && (
            <div className="border-t border-[#E5DEC9] pt-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                MISSING COMPETENCIES
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {role.missingCompetencies.map((comp) => (
                  <span
                    key={comp}
                    className="border border-[#DCD4C3] bg-[#F4F0E8] px-2.5 py-1 text-[11px] text-[#181715]"
                  >
                    {comp}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              SKILL MATCH
            </p>
            <div className="mt-3 space-y-2.5">
              {role.skillBreakdown.map((item) => (
                <div key={item.skill}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-[#181715]">{item.skill}</span>
                    <span className="font-serif text-xs text-[#6B6358]">{item.percent}%</span>
                  </div>
                  <div className="mt-1 h-[3px] w-full bg-[#EFECE3]">
                    <div
                      className={`h-full ${item.percent >= 70 ? 'bg-[#181715]' : 'bg-[#A68B5B]'}`}
                      style={{ width: `${Math.max(4, Math.min(100, item.percent))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E5DEC9] pt-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              AUTHENTICITY ({role.ghostProbability}% GHOST RISK)
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-5 text-[#181715]">
              {role.ghostSignals.map((signal, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-[#8C7245]">—</span>
                  <span>{signal}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] pt-4">
        <p className="text-[11px] text-[#5C554C]">{role.verdictLine}</p>
        {!hideActions && (
          <div className="flex flex-wrap gap-2.5">
            {role.applyUrl && (
              <a
                href={role.applyUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] transition hover:border-[#181715]"
              >
                VIEW POSTING <ArrowUpRight size={12} />
              </a>
            )}
            <button
              type="button"
              onClick={onTailor}
              className="border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] transition hover:bg-[#2E2B26]"
            >
              TAILOR RESUME
            </button>
            {isSignedIn && onToggleSave && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onToggleSave}
                className={`inline-flex items-center gap-1.5 border px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition disabled:opacity-50 ${
                  isSaved
                    ? 'border-[#8C7245] bg-[#F2EDE3] text-[#181715]'
                    : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                }`}
              >
                <Bookmark size={12} className={isSaved ? 'fill-[#8C7245] text-[#8C7245]' : ''} />
                {isSaved ? 'SAVED' : 'SAVE JOB'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function RoleLedgerView({
  isSignedIn,
  profiles,
  activeProfile,
  guestProfile,
  onEditPreferences: _onEditPreferences,
  onGuestProfileUpdated,
  onNewProfile,
  onProfilesUpdated,
}: {
  isSignedIn: boolean
  profiles: SavedCalibrationProfile[]
  activeProfile: SavedCalibrationProfile | null
  guestProfile: OnboardingAnswers | null
  onEditPreferences?: () => void
  onGuestProfileUpdated?: (answers: OnboardingAnswers) => void
  onNewProfile: () => void
  onProfilesUpdated: (profiles: SavedCalibrationProfile[]) => void
}) {
  const router = useRouter()
  const activeAnswers = activeProfile?.answers ?? guestProfile
  const activeProfileId = activeProfile?.id ?? null

  const [roles, setRoles] = useState<CuratedRole[]>(activeProfile?.cachedJobs ?? [])
  const [scrapedAt, setScrapedAt] = useState<string | null>(activeProfile?.lastScrapedAt ?? null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [filterMode, setFilterMode] = useState<FilterMode>('all')
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null)
  const [busyProfileAction, setBusyProfileAction] = useState(false)
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(() => new Set())
  const [savingJobId, setSavingJobId] = useState<string | null>(null)

  // Add Custom Job Modal State
  const [showAddJobModal, setShowAddJobModal] = useState(false)
  const [addJobTab, setAddJobTab] = useState<'link' | 'text' | 'file'>('link')
  const [addJobUrl, setAddJobUrl] = useState('')
  const [addJobTitle, setAddJobTitle] = useState('')
  const [addJobCompany, setAddJobCompany] = useState('')
  const [addJobText, setAddJobText] = useState('')
  const [addJobFile, setAddJobFile] = useState<File | null>(null)
  const [addingJob, setAddingJob] = useState(false)
  const [addJobError, setAddJobError] = useState('')
  const addJobFileRef = useRef<HTMLInputElement>(null)

  // Slide-over Resume & Preferences Drawer State
  const [showPrefsSidebar, setShowPrefsSidebar] = useState(false)
  const [draft, setDraft] = useState<OnboardingAnswers | null>(null)
  const [draftLabel, setDraftLabel] = useState('')
  const [draftInterval, setDraftInterval] = useState<0 | 24 | 48 | 72>(24)
  const [customRoleInput, setCustomRoleInput] = useState('')
  const [customSkillInput, setCustomSkillInput] = useState('')
  const [customDislikeInput, setCustomDislikeInput] = useState('')
  const [parsingResume, setParsingResume] = useState(false)
  const [parsedResumeMsg, setParsedResumeMsg] = useState('')
  const [pendingDrawerParsed, setPendingDrawerParsed] =
    useState<ParsedResumeResponse['parsed'] | null>(null)
  const [drawerError, setDrawerError] = useState('')
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [editingDrawerResume, setEditingDrawerResume] = useState(false)

  const drawerUploadRef = useRef<HTMLInputElement>(null)
  const skipNextEffectRef = useRef(false)

  useEffect(() => {
    if (!isSignedIn) return
    let cancelled = false
    const params = new URLSearchParams()
    if (activeProfileId) params.set('profileId', activeProfileId)
    const qs = params.toString()
    fetch(`/api/saved-jobs${qs ? `?${qs}` : ''}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { savedJobs?: CuratedRole[] } | null) => {
        if (cancelled || !payload || !Array.isArray(payload.savedJobs)) return
        setSavedJobIds(new Set(payload.savedJobs.map((j) => j.id)))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isSignedIn, activeProfileId])

  async function handleToggleSaveJob(role: CuratedRole) {
    if (!isSignedIn) return
    setSavingJobId(role.id)
    try {
      const response = await fetch('/api/saved-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: role, profileId: activeProfileId }),
      })
      const payload = (await response.json()) as { savedJobs?: CuratedRole[] }
      if (response.ok && Array.isArray(payload.savedJobs)) {
        setSavedJobIds(new Set(payload.savedJobs.map((j) => j.id)))
      }
    } finally {
      setSavingJobId((curr) => (curr === role.id ? null : curr))
    }
  }

  async function runMatchFetch(forceRefresh = false, overrideAnswers?: OnboardingAnswers) {
    const profileToUse = overrideAnswers ?? activeAnswers
    if (!profileToUse) return
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/match-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: profileToUse,
          profileId: activeProfileId,
          forceRefresh,
        }),
      })
      const payload = (await response.json()) as {
        roles?: CuratedRole[]
        scrapedAt?: string
        error?: string
      }
      if (!response.ok) {
        throw new Error(payload.error || 'Could not fetch matching roles.')
      }
      const nextRoles = Array.isArray(payload.roles) ? payload.roles : []
      setRoles(nextRoles)
      setScrapedAt(payload.scrapedAt ?? new Date().toISOString())
      setSelectedRoleId(nextRoles[0]?.id ?? null)
      setMobileExpandedId(null)

      if (isSignedIn && activeProfileId) {
        onProfilesUpdated(
          profiles.map((p) =>
            p.id === activeProfileId
              ? {
                  ...p,
                  ...(overrideAnswers ? { answers: overrideAnswers } : {}),
                  cachedJobs: nextRoles,
                  lastScrapedAt: payload.scrapedAt ?? new Date().toISOString(),
                }
              : p,
          ),
        )
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load matching roles.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!activeAnswers) return
    if (skipNextEffectRef.current) {
      skipNextEffectRef.current = false
      return
    }
    const cached = activeProfile?.cachedJobs ?? []
    if (isSignedIn && activeProfile && cached.length > 0) {
      const intervalMs = activeProfile.scrapeIntervalHours * 60 * 60 * 1000
      const lastMs = activeProfile.lastScrapedAt ? new Date(activeProfile.lastScrapedAt).getTime() : 0
      const isFresh =
        activeProfile.scrapeIntervalHours === 0 || (lastMs > 0 && Date.now() - lastMs < intervalMs)
      if (isFresh) {
        setRoles(cached)
        setScrapedAt(activeProfile.lastScrapedAt)
        setSelectedRoleId(cached[0]?.id ?? null)
        setMobileExpandedId(null)
        return
      }
    }
    void runMatchFetch(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfileId, guestProfile])

  useEffect(() => {
    if (!showPrefsSidebar || !activeAnswers) return
    setDraft(buildDraftFromAnswers(activeAnswers))
    setDraftLabel(activeProfile?.label ?? '')
    setDraftInterval(activeProfile?.scrapeIntervalHours ?? 24)
    setCustomRoleInput('')
    setCustomSkillInput('')
    setCustomDislikeInput('')
    setParsedResumeMsg('')
    setPendingDrawerParsed(null)
    setDrawerError('')
  }, [showPrefsSidebar, activeAnswers, activeProfile])

  function openAddJobModal() {
    setAddJobError('')
    setAddJobUrl('')
    setAddJobTitle('')
    setAddJobCompany('')
    setAddJobText('')
    setAddJobFile(null)
    setShowAddJobModal(true)
  }

  async function handleAddCustomJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeAnswers) return
    setAddJobError('')

    if (addJobTab === 'link' && !addJobUrl.trim()) {
      setAddJobError('Paste a job posting URL.')
      return
    }
    if (addJobTab === 'text' && addJobText.trim().length < 20) {
      setAddJobError('Paste at least 20 characters from the job description.')
      return
    }
    if (addJobTab === 'file' && !addJobFile) {
      setAddJobError('Select a .pdf, .docx, .txt, or .md file.')
      return
    }

    setAddingJob(true)
    try {
      let response: Response
      if (addJobTab === 'file' && addJobFile) {
        const formData = new FormData()
        formData.append('file', addJobFile)
        formData.append('profile', JSON.stringify(activeAnswers))
        if (activeProfileId) formData.append('profileId', activeProfileId)
        response = await fetch('/api/analyze-job', {
          method: 'POST',
          body: formData,
        })
      } else {
        response = await fetch('/api/analyze-job', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: addJobTab === 'link' ? addJobUrl.trim() : undefined,
            text: addJobTab === 'text' ? addJobText.trim() : undefined,
            title: addJobTab === 'text' ? addJobTitle.trim() : undefined,
            company: addJobTab === 'text' ? addJobCompany.trim() : undefined,
            profile: activeAnswers,
            profileId: activeProfileId,
          }),
        })
      }

      const payload = (await response.json()) as { role?: CuratedRole; error?: string }
      if (!response.ok || !payload.role) {
        throw new Error(payload.error || 'Could not analyze that job posting.')
      }

      const addedRole = payload.role
      const nextRoles = [addedRole, ...roles.filter((r) => r.id !== addedRole.id)]
      setRoles(nextRoles)
      if (isSignedIn && activeProfileId) {
        onProfilesUpdated(
          profiles.map((p) =>
            p.id === activeProfileId
              ? { ...p, cachedJobs: [addedRole, ...p.cachedJobs.filter((j) => j.id !== addedRole.id)] }
              : p,
          ),
        )
      }
      setFilterMode('all')
      setSelectedRoleId(addedRole.id)
      setMobileExpandedId(addedRole.id)
      setShowAddJobModal(false)
    } catch (caught) {
      setAddJobError(caught instanceof Error ? caught.message : 'Could not analyze that job posting.')
    } finally {
      setAddingJob(false)
    }
  }

  function toggleDraftArray(field: 'roles' | 'loves' | 'dislikes' | 'employmentTypes', value: string) {
    setDraft((prev) => {
      if (!prev) return prev
      const current = Array.isArray(prev[field]) ? (prev[field] as string[]) : []
      if (field === 'employmentTypes') {
        if (value === 'Does not matter') {
          return { ...prev, employmentTypes: current.includes('Does not matter') ? [] : ['Does not matter'] }
        }
        const withoutAny = current.filter((item) => item.toLowerCase() !== 'does not matter')
        const exists = withoutAny.some((item) => item.toLowerCase() === value.toLowerCase())
        const next = exists
          ? withoutAny.filter((item) => item.toLowerCase() !== value.toLowerCase())
          : [...withoutAny, value]
        return { ...prev, employmentTypes: next }
      }
      const exists = current.some((item) => item.toLowerCase() === value.toLowerCase())
      const next = exists
        ? current.filter((item) => item.toLowerCase() !== value.toLowerCase())
        : [...current, value]
      return { ...prev, [field]: next }
    })
  }

  function addCustomDraftItem(
    field: 'roles' | 'loves' | 'dislikes',
    rawValue: string,
    clearInput: () => void,
  ) {
    const cleaned = rawValue.trim().replace(/\s+/g, ' ').slice(0, 60)
    if (!cleaned) {
      clearInput()
      return
    }
    setDraft((prev) => {
      if (!prev) return prev
      const current = Array.isArray(prev[field]) ? prev[field] : []
      if (current.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
        return prev
      }
      return { ...prev, [field]: [...current, cleaned] }
    })
    clearInput()
  }

  async function handleDrawerResumeUpload(file: File | undefined) {
    if (!file) return
    setParsingResume(true)
    setDrawerError('')
    setParsedResumeMsg('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/parse-resume', {
        method: 'POST',
        body: formData,
      })
      const payload = (await response.json()) as ParsedResumeResponse
      if (!response.ok || !payload.parsed) {
        throw new Error(payload.error || 'Could not parse this resume file.')
      }
      const parsed = payload.parsed
      const currentRoles = draft?.roles ?? []
      const currentLoves = draft?.loves ?? []
      const hasSavedPrefs = currentRoles.length > 0 || currentLoves.length > 0
      const setsDiffer = (a: string[], b: string[]) => {
        const na = new Set(a.map((v) => v.trim().toLowerCase()).filter(Boolean))
        const nb = new Set(b.map((v) => v.trim().toLowerCase()).filter(Boolean))
        if (na.size !== nb.size) return true
        for (const x of na) if (!nb.has(x)) return true
        return false
      }
      const prefsDiffer =
        hasSavedPrefs &&
        ((parsed.roles.length > 0 && setsDiffer(currentRoles, parsed.roles)) ||
          (parsed.loves.length > 0 && setsDiffer(currentLoves, parsed.loves)))

      setDraft((prev) => {
        if (!prev) return prev
        const attached = {
          ...prev,
          profileMode: 'resume' as const,
          resumeFilename: parsed.resumeFilename || file.name,
          resumeText: parsed.resumeText || prev.resumeText,
          experienceSummary: parsed.experienceSummary || prev.experienceSummary,
          projects: parsed.projects.length > 0 ? parsed.projects : prev.projects,
        }
        if (prefsDiffer) {
          return attached
        }
        return {
          ...attached,
          fullName: parsed.fullName || prev.fullName,
          email: parsed.email || prev.email,
          phone: parsed.phone || prev.phone,
          location: parsed.location || prev.location,
          education: parsed.education || prev.education,
          githubUsername: parsed.githubUsername || prev.githubUsername,
          roles: parsed.roles.length > 0 ? parsed.roles : prev.roles,
          loves: parsed.loves.length > 0 ? parsed.loves : prev.loves,
        }
      })

      if (prefsDiffer) {
        setPendingDrawerParsed(parsed)
        setParsedResumeMsg('')
      } else {
        setPendingDrawerParsed(null)
        setParsedResumeMsg(`PARSED · ${parsed.loves.length} SKILLS & ${parsed.roles.length} ROLES`)
      }
    } catch (caught) {
      setDrawerError(caught instanceof Error ? caught.message : 'Could not parse this resume file.')
    } finally {
      setParsingResume(false)
    }
  }

  async function handleSavePreferences() {
    if (!draft) return
    setSavingPrefs(true)
    setDrawerError('')
    const normalizedDraft: OnboardingAnswers = {
      ...draft,
      githubUsername: extractGitHubHandle(draft.githubUsername ?? ''),
      salaryFloor:
        Number.isFinite(Number(draft.salaryFloor)) && Number(draft.salaryFloor) >= 0
          ? Number(draft.salaryFloor)
          : 70000,
      employmentTypes:
        Array.isArray(draft.employmentTypes) && draft.employmentTypes.length > 0
          ? draft.employmentTypes
          : ['Full-time'],
    }

    try {
      if (isSignedIn && activeProfileId) {
        const response = await fetch('/api/profiles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: activeProfileId,
            label: draftLabel.trim() || undefined,
            answers: normalizedDraft,
            scrapeIntervalHours: draftInterval,
          }),
        })
        const payload = (await response.json()) as {
          profiles?: SavedCalibrationProfile[]
          error?: string
        }
        if (!response.ok || !Array.isArray(payload.profiles)) {
          throw new Error(payload.error || 'Could not save calibration preferences.')
        }
        onProfilesUpdated(payload.profiles)
        setShowPrefsSidebar(false)
        router.refresh()
        await runMatchFetch(true, normalizedDraft)
        return
      }

      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('vettedstack_guest_calibration', JSON.stringify(normalizedDraft))
      }
      skipNextEffectRef.current = true
      onGuestProfileUpdated?.(normalizedDraft)
      setShowPrefsSidebar(false)
      await runMatchFetch(true, normalizedDraft)
    } catch (caught) {
      setDrawerError(caught instanceof Error ? caught.message : 'Could not save preferences.')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function handleIntervalChange(hours: 0 | 24 | 48 | 72) {
    if (!isSignedIn || !activeProfileId) return
    setBusyProfileAction(true)
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: activeProfileId, scrapeIntervalHours: hours }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) {
        onProfilesUpdated(payload.profiles)
      }
    } finally {
      setBusyProfileAction(false)
    }
  }

  function handleTailorResume(role: CuratedRole) {
    if (typeof window !== 'undefined' && activeAnswers) {
      window.sessionStorage.setItem(
        'vettedstack_tailor_target',
        JSON.stringify({
          job: role,
          profile: activeAnswers,
          profileId: activeProfileId,
        }),
      )
    }
    router.push(`/apply?jobId=${encodeURIComponent(role.id)}`)
  }

  // Always auto-rank highest-to-lowest by compatibility score, then filter.
  const visibleRoles = useMemo(() => {
    const ranked = [...roles].sort(
      (a, b) => b.overallMatch - a.overallMatch || a.ghostProbability - b.ghostProbability,
    )
    if (filterMode === 'active') {
      return ranked.filter((role) => !isExpiringRole(role))
    }
    if (filterMode === 'expiring') {
      return ranked.filter((role) => isExpiringRole(role))
    }
    return ranked
  }, [roles, filterMode])

  const activeRole = useMemo(
    () => visibleRoles.find((role) => role.id === selectedRoleId) ?? visibleRoles[0] ?? null,
    [visibleRoles, selectedRoleId],
  )

  const profileHeadline = activeProfile
    ? activeProfile.label.toUpperCase()
    : `PROFILE I: ${(activeAnswers?.roles?.join(' & ') || 'SOFTWARE ENGINEERING').toUpperCase()}`

  const autoScanLabel = activeProfile
    ? activeProfile.scrapeIntervalHours === 0
      ? 'AUTO-SCAN PAUSED'
      : `AUTO-SCAN EVERY ${activeProfile.scrapeIntervalHours}H`
    : 'LIVE SEARCH SNAPSHOT (CLEARS ON CLOSE)'

  const liveSources = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const role of roles) {
      const cleaned = (role.source || '').replace(/^via\s+/i, '').trim()
      if (!cleaned) continue
      const key = cleaned.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      list.push(cleaned)
    }
    return list.slice(0, 4)
  }, [roles])

  const roleChoices = useMemo(
    () => mergeUniqueOptions(roleOptions, draft?.roles ?? []),
    [draft?.roles],
  )
  const techChoices = useMemo(
    () => mergeUniqueOptions(techOptions, draft?.loves ?? []),
    [draft?.loves],
  )
  const dislikeChoices = useMemo(
    () => mergeUniqueOptions(dislikeOptions, draft?.dislikes ?? []),
    [draft?.dislikes],
  )

  return (
    <main className="mx-auto max-w-6xl pb-12">
      {/* Top Session & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD4C3] pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isSignedIn ? (
            <div className="inline-flex border border-[#DCD4C3] bg-[#FCFBF8]">
              <span className="bg-[#181715] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC]">
                GUEST SESSION
              </span>
              <Link
                href="/settings"
                className="px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#5C554C] hover:text-[#181715]"
              >
                MEMBER ACCOUNT
              </Link>
            </div>
          ) : (
            <>
              {activeProfile && (
                <select
                  aria-label="Automated scan interval"
                  disabled={busyProfileAction}
                  value={activeProfile.scrapeIntervalHours}
                  onChange={(event) => void handleIntervalChange(Number(event.target.value) as 0 | 24 | 48 | 72)}
                  className="border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#5C554C] outline-none focus:border-[#181715]"
                >
                  <option value={24}>AUTO-SCAN: EVERY 24H</option>
                  <option value={48}>AUTO-SCAN: EVERY 48H</option>
                  <option value={72}>AUTO-SCAN: EVERY 72H</option>
                  <option value={0}>AUTO-SCAN: OFF</option>
                </select>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void runMatchFetch(true)}
                className="inline-flex items-center gap-1.5 border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715] disabled:opacity-50"
              >
                <RefreshCw size={11} className={loading ? 'animate-spin' : ''} />
                SCAN NOW
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddJobModal}
            className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] transition hover:bg-[#2E2B26]"
          >
            <Plus size={12} /> ADD JOB
          </button>

          <button
            type="button"
            onClick={() => setShowPrefsSidebar(true)}
            className="inline-flex items-center gap-1.5 border border-[#BFA97E] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] transition hover:border-[#181715]"
          >
            <SlidersHorizontal size={12} className="text-[#8C7245]" />
            RESUME / PREFERENCES
          </button>
        </div>
      </div>

      {/* Status Line & 3 Filter Buttons */}
      <div className="border-b border-[#DCD4C3] py-3.5">
        <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#181715]">
          <span className="inline-block size-1.5 bg-[#A68B5B]" aria-hidden="true" />
          {isSignedIn ? (
            <>
              {autoScanLabel}
              {scrapedAt ? ` · SYNCED ${new Date(scrapedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </>
          ) : (
            <>GUEST SNAPSHOT · CLEARS ON CLOSE</>
          )}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`border px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'all'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            ALL ROLES
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('active')}
            className={`border px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'active'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            ACTIVE JOBS
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('expiring')}
            className={`border px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'expiring'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            ABOUT TO EXPIRE
          </button>
        </div>
      </div>

      {/* Editorial Ledger Title */}
      <header className="flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            {profileHeadline}
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-normal text-[#181715] sm:text-3xl">
            Curated Role Intelligence Ledger
          </h1>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#6B6358]">
            SHOWING {visibleRoles.length} OF {roles.length} ROLES
          </p>
          {liveSources.length > 0 && (
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
              SOURCES: {liveSources.join(' · ')}
            </p>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#D6BEA0] bg-[#FBF5EC] px-5 py-4 text-xs text-[#8B4A2B]">
          <span>{error}</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runMatchFetch(true)}
            className="border border-[#8B4A2B] bg-[#FCFBF8] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8B4A2B] hover:bg-[#8B4A2B] hover:text-[#FCFBF8] disabled:opacity-50"
          >
            RETRY SCAN
          </button>
        </div>
      )}

      {loading && roles.length === 0 && (
        <div className="border border-[#C8BC9F] bg-[#FCFBF8] px-6 py-14 text-center">
          <LoaderCircle size={20} className="mx-auto animate-spin text-[#8C7245]" />
          <p className="mt-3 font-serif text-xl text-[#181715]">Scanning &amp; auditing live engineering roles…</p>
          <p className="mt-1 text-xs text-[#5C554C]">
            Aggregating live requisitions across LinkedIn, Indeed, and Google Jobs…
          </p>
        </div>
      )}

      {!loading && !error && visibleRoles.length === 0 && (
        <div className="border border-dashed border-[#C8BC9F] bg-[#FCFBF8] px-6 py-12 text-center">
          <p className="font-serif text-xl text-[#181715]">No roles match this filter</p>
          <p className="mt-1.5 text-xs text-[#5C554C]">
            Switch back to ALL ROLES or open RESUME / PREFERENCES to update your search filters.
          </p>
        </div>
      )}

      {/* Indeed-Style Master-Detail Split View */}
      {visibleRoles.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(320px,40%)_minmax(0,1fr)]">
          {/* Left Job List (scrolls naturally with page) */}
          <div className="space-y-2.5">
            {visibleRoles.map((role) => {
              const isSelectedDesktop = activeRole?.id === role.id
              const isMobileExpanded = mobileExpandedId === role.id
              const expiring = isExpiringRole(role)
              const cleanTitle = sanitizeJobTitle(role.title, role.company)

              return (
                <article
                  key={role.id}
                  className={`border transition-colors ${
                    isSelectedDesktop
                      ? 'border-[#181715] bg-[#F7F4EC] lg:border-[#181715] lg:bg-[#F7F4EC]'
                      : 'border-[#DCD4C3] bg-[#FCFBF8] hover:border-[#8C7245]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(role.id)
                      setMobileExpandedId((prev) => (prev === role.id ? null : role.id))
                    }}
                    className="w-full p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <CompanyLogo company={role.company} logo={role.logo} applyUrl={role.applyUrl} />
                        <div className="min-w-0 flex-1">
                          <h2 className="line-clamp-2 font-serif text-base leading-snug text-[#181715]">
                            {cleanTitle}
                          </h2>
                          <p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                            {role.company}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 border border-[#BFA97E] bg-[#FCFBF8] px-2 py-0.5 text-right">
                        <p className="text-[7px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          MATCH
                        </p>
                        <p className="font-serif text-xs text-[#181715]">{role.overallMatch}%</p>
                      </div>
                    </div>

                    <p className="mt-2.5 truncate text-[11px] text-[#6B6358]">
                      {role.location} · {role.posted}
                      {role.salary ? ` · ${role.salary}` : ''}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E5DEC9] pt-2 text-[10px]">
                      <span className="truncate text-[#6B6358]">
                        {role.source.replace(/^via\s+/i, '')}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {expiring && (
                          <span className="border border-[#D6BEA0] bg-[#FBF5EC] px-1.5 py-0.5 text-[8px] font-medium uppercase tracking-[0.1em] text-[#8B4A2B]">
                            EXPIRING
                          </span>
                        )}
                        <span
                          className={`whitespace-nowrap font-medium uppercase tracking-[0.08em] ${
                            role.ghostProbability >= 45 ? 'text-[#8B4A2B]' : 'text-[#6B6358]'
                          }`}
                        >
                          {role.ghostProbability}% GHOST
                        </span>
                        <span className="text-[#5C554C] lg:hidden">
                          {isMobileExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Mobile-only inline Dossier */}
                  {isMobileExpanded && (
                    <div className="border-t border-[#E5DEC9] px-4 pb-5 pt-4 lg:hidden">
                      <RoleDossierContent
                        role={role}
                        singleColumn
                        isSignedIn={isSignedIn}
                        isSaved={savedJobIds.has(role.id)}
                        isSaving={savingJobId === role.id}
                        onToggleSave={() => void handleToggleSaveJob(role)}
                        onTailor={() => handleTailorResume(role)}
                      />
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          {/* Right Sticky Detail Panel (Desktop) */}
          {activeRole && (
            <aside className="hidden border border-[#BFA97E] bg-[#FCFBF8] lg:sticky lg:top-[84px] lg:block lg:max-h-[calc(100vh-108px)] lg:overflow-y-auto">
              {/* Detail Header */}
              <div className="border-b border-[#E5DEC9] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <CompanyLogo
                      company={activeRole.company}
                      logo={activeRole.logo}
                      applyUrl={activeRole.applyUrl}
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-serif text-2xl leading-snug text-[#181715]">
                        {sanitizeJobTitle(activeRole.title, activeRole.company)}
                      </h2>
                      <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        {activeRole.company}
                      </p>
                      <p className="mt-1.5 text-xs text-[#6B6358]">
                        {activeRole.location} · {activeRole.posted}
                        {activeRole.scheduleType ? ` · ${activeRole.scheduleType}` : ''}
                        {activeRole.salary ? ` · ${activeRole.salary}` : ''}
                        {` · ${activeRole.source.replace(/^via\s+/i, '')}`}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 border border-[#BFA97E] bg-[#F7F4EC] px-3.5 py-2 text-right">
                    <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                      MATCH
                    </p>
                    <p className="font-serif text-xl text-[#181715]">{activeRole.overallMatch}%</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTailorResume(activeRole)}
                    className="border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] transition hover:bg-[#2E2B26]"
                  >
                    TAILOR RESUME
                  </button>
                  {isSignedIn && (
                    <button
                      type="button"
                      disabled={savingJobId === activeRole.id}
                      onClick={() => void handleToggleSaveJob(activeRole)}
                      className={`inline-flex items-center gap-1.5 border px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] transition disabled:opacity-50 ${
                        savedJobIds.has(activeRole.id)
                          ? 'border-[#8C7245] bg-[#F2EDE3] text-[#181715]'
                          : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                      }`}
                    >
                      <Bookmark
                        size={12}
                        className={
                          savedJobIds.has(activeRole.id) ? 'fill-[#8C7245] text-[#8C7245]' : ''
                        }
                      />
                      {savedJobIds.has(activeRole.id) ? 'SAVED' : 'SAVE JOB'}
                    </button>
                  )}
                  {activeRole.applyUrl && (
                    <a
                      href={activeRole.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] transition hover:border-[#181715]"
                    >
                      VIEW POSTING <ArrowUpRight size={12} />
                    </a>
                  )}
                </div>
              </div>

              {/* Detail Body */}
              <div className="p-6">
                <RoleDossierContent
                  role={activeRole}
                  hideActions
                  onTailor={() => handleTailorResume(activeRole)}
                />
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Add Custom Job Modal */}
      {showAddJobModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-job-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/40 p-4 backdrop-blur-[1px]"
          onClick={() => !addingJob && setShowAddJobModal(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg border border-[#BFA97E] bg-[#FCFBF8] p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  CUSTOM ROLE ANALYSIS
                </p>
                <h2 id="add-job-modal-title" className="mt-1 font-serif text-2xl text-[#181715]">
                  Add &amp; Analyze a Job
                </h2>
              </div>
              <button
                type="button"
                disabled={addingJob}
                onClick={() => setShowAddJobModal(false)}
                aria-label="Close add job modal"
                className="border border-[#DCD4C3] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
              >
                <X size={15} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#E5DEC9] pb-4">
              <button
                type="button"
                onClick={() => {
                  setAddJobError('')
                  setAddJobTab('link')
                }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                  addJobTab === 'link'
                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                    : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                }`}
              >
                <Link2 size={11} /> PASTE LINK
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddJobError('')
                  setAddJobTab('text')
                }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                  addJobTab === 'text'
                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                    : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                }`}
              >
                <FileText size={11} /> PASTE TEXT
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddJobError('')
                  setAddJobTab('file')
                }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                  addJobTab === 'file'
                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                    : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                }`}
              >
                <FileUp size={11} /> UPLOAD FILE
              </button>
            </div>

            <form onSubmit={(event) => void handleAddCustomJob(event)} className="mt-4 space-y-4 text-xs">
              {addJobTab === 'link' && (
                <div>
                  <label
                    htmlFor="add-job-url"
                    className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                  >
                    JOB POSTING URL
                  </label>
                  <input
                    id="add-job-url"
                    type="url"
                    required
                    value={addJobUrl}
                    onChange={(event) => setAddJobUrl(event.target.value)}
                    placeholder="https://boards.greenhouse.io/company/jobs/12345"
                    className="mt-1.5 w-full border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-2.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                </div>
              )}

              {addJobTab === 'text' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="add-job-title"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        ROLE TITLE (OPTIONAL)
                      </label>
                      <input
                        id="add-job-title"
                        type="text"
                        value={addJobTitle}
                        onChange={(event) => setAddJobTitle(event.target.value)}
                        placeholder="Senior Backend Engineer"
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="add-job-company"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        COMPANY (OPTIONAL)
                      </label>
                      <input
                        id="add-job-company"
                        type="text"
                        value={addJobCompany}
                        onChange={(event) => setAddJobCompany(event.target.value)}
                        placeholder="Stripe"
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="add-job-desc"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      JOB DESCRIPTION
                    </label>
                    <textarea
                      id="add-job-desc"
                      rows={7}
                      required
                      value={addJobText}
                      onChange={(event) => setAddJobText(event.target.value)}
                      placeholder="Paste the full job description here…"
                      className="mt-1 w-full border border-[#C8BC9F] bg-[#FCFBF8] p-3 text-xs leading-6 text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>
                </div>
              )}

              {addJobTab === 'file' && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                    JOB DESCRIPTION FILE (.PDF, .DOCX, .TXT, .MD)
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border border-dashed border-[#C8BC9F] bg-[#F7F4EC] p-4">
                    <span className="truncate text-xs text-[#181715]">
                      {addJobFile ? addJobFile.name : 'No file selected'}
                    </span>
                    <input
                      ref={addJobFileRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        setAddJobFile(file)
                        setAddJobError('')
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => addJobFileRef.current?.click()}
                      className="inline-flex shrink-0 items-center gap-1.5 border border-[#181715] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:bg-[#181715] hover:text-[#F6F3EC]"
                    >
                      <FileUp size={11} /> CHOOSE FILE
                    </button>
                  </div>
                </div>
              )}

              {addJobError && (
                <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-3.5 py-2.5 text-xs text-[#8B4A2B]">
                  {addJobError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5DEC9] pt-4">
                <button
                  type="button"
                  disabled={addingJob}
                  onClick={() => setShowAddJobModal(false)}
                  className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={addingJob}
                  className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                >
                  {addingJob && <LoaderCircle size={12} className="animate-spin" />}
                  {addingJob ? 'ANALYZING…' : 'ANALYZE & SCORE ROLE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline-Editable Slide-Over Preferences Sidebar Drawer */}
      {showPrefsSidebar && draft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="prefs-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-[#181715]/35 backdrop-blur-[1px]"
          onClick={() => setShowPrefsSidebar(false)}
        >
          <aside
            onClick={(event) => event.stopPropagation()}
            className="flex h-full w-full max-w-lg flex-col border-l border-[#BFA97E] bg-[#FCFBF8]"
          >
            {/* Sticky Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] bg-[#FCFBF8] px-6 py-5">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  MATCHING CRITERIA
                </p>
                <h2 id="prefs-drawer-title" className="mt-1 font-serif text-xl text-[#181715]">
                  Resume &amp; Preferences
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPrefsSidebar(false)}
                aria-label="Close preferences sidebar"
                className="border border-[#DCD4C3] p-1.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
              >
                <X size={15} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              {drawerError && (
                <div
                  role="alert"
                  className="border border-[#D6BEA0] bg-[#FBF5EC] px-3.5 py-2.5 text-xs text-[#8B4A2B]"
                >
                  {drawerError}
                </div>
              )}

              {/* Profile Name & Resume Upload */}
              <div className="space-y-3 border-b border-[#E5DEC9] pb-5">
                {isSignedIn && activeProfile && (
                  <div>
                    <label
                      htmlFor="drawer-profile-label"
                      className="block text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]"
                    >
                      PROFILE NAME
                    </label>
                    <input
                      id="drawer-profile-label"
                      type="text"
                      value={draftLabel}
                      onChange={(event) => setDraftLabel(event.target.value)}
                      placeholder="Profile I: Full-Stack"
                      className="mt-1.5 w-full border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>
                )}

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                    ACTIVE RESUME FILE
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border border-[#DCD4C3] bg-[#F7F4EC] px-3 py-2.5">
                    <span className="truncate text-xs text-[#181715]">
                      {draft.resumeFilename || 'Manual calibration (no file uploaded)'}
                    </span>
                    <input
                      ref={drawerUploadRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      className="sr-only"
                      onChange={(event) => {
                        const selected = event.target.files?.[0]
                        void handleDrawerResumeUpload(selected)
                        event.target.value = ''
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={parsingResume}
                        onClick={() => drawerUploadRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1.5 border border-[#181715] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:bg-[#181715] hover:text-[#F6F3EC] disabled:opacity-50"
                      >
                        {parsingResume ? (
                          <LoaderCircle size={11} className="animate-spin" />
                        ) : (
                          <FileUp size={11} />
                        )}
                        {parsingResume ? 'PARSING…' : 'UPLOAD / REPLACE RESUME'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDrawerResume((prev) => !prev)}
                        className={`inline-flex shrink-0 items-center gap-1.5 border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.13em] transition ${
                          editingDrawerResume
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#C8BC9F] bg-[#FCFBF8] text-[#181715] hover:border-[#181715]'
                        }`}
                      >
                        {editingDrawerResume ? 'DONE' : 'EDIT RESUME'}
                      </button>
                    </div>
                  </div>
                  {editingDrawerResume && (
                    <div className="mt-2.5">
                      <label
                        htmlFor="drawer-resume-text"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        RESUME TEXT
                      </label>
                      <textarea
                        id="drawer-resume-text"
                        rows={8}
                        value={draft.resumeText ?? ''}
                        onChange={(event) => {
                          const val = event.target.value
                          setDraft((prev) => (prev ? { ...prev, resumeText: val } : prev))
                        }}
                        placeholder="Type or paste your resume content here…"
                        className="mt-1.5 w-full border border-[#CFC6B4] bg-[#FCFBF8] p-3 text-xs leading-5 text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>
                  )}
                  {pendingDrawerParsed && (
                    <div className="mt-2.5 border border-[#8C7245] bg-[#F7F4EC] p-3">
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        RESUME DIFFERS FROM SAVED PREFERENCES
                      </p>
                      <p className="mt-1 text-[11px] leading-5 text-[#181715]">
                        Detected{' '}
                        {pendingDrawerParsed.roles.length > 0
                          ? pendingDrawerParsed.roles.slice(0, 3).join(', ')
                          : 'updated roles'}
                        {pendingDrawerParsed.loves.length > 0
                          ? ` · ${pendingDrawerParsed.loves.slice(0, 5).join(', ')}`
                          : ''}
                        . Sync preferences or keep existing ones?
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = pendingDrawerParsed
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    fullName: parsed.fullName || prev.fullName,
                                    email: parsed.email || prev.email,
                                    phone: parsed.phone || prev.phone,
                                    location: parsed.location || prev.location,
                                    education: parsed.education || prev.education,
                                    githubUsername: parsed.githubUsername || prev.githubUsername,
                                    roles: parsed.roles.length > 0 ? parsed.roles : prev.roles,
                                    loves: parsed.loves.length > 0 ? parsed.loves : prev.loves,
                                  }
                                : prev,
                            )
                            setPendingDrawerParsed(null)
                            setParsedResumeMsg('SYNCED PREFERENCES FROM RESUME')
                          }}
                          className="border border-[#181715] bg-[#181715] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.13em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                        >
                          SYNC FROM RESUME
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDrawerParsed(null)
                            setParsedResumeMsg('RESUME ATTACHED · KEPT PREFERENCES')
                          }}
                          className="border border-[#C8BC9F] bg-[#FCFBF8] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:border-[#181715]"
                        >
                          KEEP PREFERENCES
                        </button>
                      </div>
                    </div>
                  )}
                  {parsedResumeMsg && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                      <Check size={11} /> {parsedResumeMsg}
                    </p>
                  )}
                </div>
              </div>

              {/* Target Roles */}
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                  TARGET ROLES
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {roleChoices.map((role) => {
                    const selected = draft.roles.some((r) => r.toLowerCase() === role.toLowerCase())
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleDraftArray('roles', role)}
                        className={`border px-2.5 py-1 text-[11px] transition ${
                          selected
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
                        }`}
                      >
                        {role}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customRoleInput}
                    onChange={(event) => setCustomRoleInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addCustomDraftItem('roles', customRoleInput, () => setCustomRoleInput(''))
                      }
                    }}
                    placeholder="Add target role (e.g. Staff Systems)"
                    className="flex-1 border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addCustomDraftItem('roles', customRoleInput, () => setCustomRoleInput(''))
                    }
                    className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#F2EDE3] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#181715] hover:border-[#181715]"
                  >
                    <Plus size={11} /> ADD
                  </button>
                </div>
              </div>

              {/* Technical Skills */}
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                  SKILLS
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {techChoices.map((skill) => {
                    const selected = draft.loves.some((s) => s.toLowerCase() === skill.toLowerCase())
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleDraftArray('loves', skill)}
                        className={`border px-2.5 py-1 text-[11px] transition ${
                          selected
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
                        }`}
                      >
                        {skill}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customSkillInput}
                    onChange={(event) => setCustomSkillInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addCustomDraftItem('loves', customSkillInput, () => setCustomSkillInput(''))
                      }
                    }}
                    placeholder="Add skill (e.g. Kubernetes, GraphQL)"
                    className="flex-1 border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addCustomDraftItem('loves', customSkillInput, () => setCustomSkillInput(''))
                    }
                    className="inline-flex items-center gap-1 border border-[#C8BC9F] bg-[#F2EDE3] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#181715] hover:border-[#181715]"
                  >
                    <Plus size={11} /> ADD
                  </button>
                </div>
              </div>

              {/* Hard Exclusions */}
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8B4A2B]">
                  HARD EXCLUSIONS
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dislikeChoices.map((item) => {
                    const selected = draft.dislikes.some(
                      (d) => d.toLowerCase() === item.toLowerCase(),
                    )
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleDraftArray('dislikes', item)}
                        className={`border px-2.5 py-1 text-[11px] transition ${
                          selected
                            ? 'border-[#8B4A2B] bg-[#8B4A2B] text-[#FCFBF8]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8B4A2B] hover:text-[#8B4A2B]'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customDislikeInput}
                    onChange={(event) => setCustomDislikeInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addCustomDraftItem('dislikes', customDislikeInput, () =>
                          setCustomDislikeInput(''),
                        )
                      }
                    }}
                    placeholder="Add exclusion (e.g. Defense, Crypto)"
                    className="flex-1 border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-1.5 text-xs text-[#181715] outline-none focus:border-[#181715]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addCustomDraftItem('dislikes', customDislikeInput, () =>
                        setCustomDislikeInput(''),
                      )
                    }
                    className="inline-flex items-center gap-1 border border-[#D6BEA0] bg-[#FBF5EC] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8B4A2B] hover:border-[#8B4A2B]"
                  >
                    <Plus size={11} /> ADD
                  </button>
                </div>
              </div>

              {/* Work Preferences */}
              <div className="space-y-4 border-t border-[#E5DEC9] pt-5">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                    WORK ARRANGEMENT
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {workStyleOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDraft((prev) => (prev ? { ...prev, workStyle: option } : prev))}
                        className={`border px-3 py-1.5 text-[11px] transition ${
                          draft.workStyle === option
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                    COMPANY SIZE
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {companySizeOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDraft((prev) => (prev ? { ...prev, companySize: option } : prev))}
                        className={`border px-3 py-1.5 text-[11px] transition ${
                          draft.companySize === option
                            ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                            : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                    EMPLOYMENT TYPE
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {employmentTypeOptions.map((option) => {
                      const selected = (draft.employmentTypes?.[0] ?? 'Full-time') === option
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => (prev ? { ...prev, employmentTypes: [option] } : prev))
                          }
                          className={`border px-3 py-1.5 text-[11px] transition ${
                            selected
                              ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                              : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245]'
                          }`}
                        >
                          {option}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="drawer-location"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      LOCATION
                    </label>
                    <LocationInput
                      id="drawer-location"
                      value={draft.location ?? ''}
                      onChange={(next) =>
                        setDraft((prev) => (prev ? { ...prev, location: next } : prev))
                      }
                      placeholder="City, region or Remote"
                      className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="drawer-salary-floor"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      MIN SALARY
                    </label>
                    <input
                      id="drawer-salary-floor"
                      type="number"
                      min={0}
                      step={5000}
                      value={draft.salaryFloor ?? 70000}
                      onChange={(event) =>
                        setDraft((prev) =>
                          prev ? { ...prev, salaryFloor: Number(event.target.value) } : prev,
                        )
                      }
                      className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="drawer-github"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      GITHUB HANDLE
                    </label>
                    <input
                      id="drawer-github"
                      type="text"
                      value={draft.githubUsername ?? ''}
                      onChange={(event) =>
                        setDraft((prev) =>
                          prev ? { ...prev, githubUsername: event.target.value } : prev,
                        )
                      }
                      onBlur={() =>
                        setDraft((prev) =>
                          prev ? { ...prev, githubUsername: extractGitHubHandle(prev.githubUsername ?? '') } : prev,
                        )
                      }
                      placeholder="username or github.com/username"
                      className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="drawer-education"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      EDUCATION
                    </label>
                    <input
                      id="drawer-education"
                      type="text"
                      value={draft.education ?? ''}
                      onChange={(event) =>
                        setDraft((prev) => (prev ? { ...prev, education: event.target.value } : prev))
                      }
                      placeholder="B.S. Computer Science"
                      className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>
                </div>

                {isSignedIn && activeProfile && (
                  <div>
                    <label
                      htmlFor="drawer-scan-interval"
                      className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                    >
                      AUTO-SCAN
                    </label>
                    <select
                      id="drawer-scan-interval"
                      value={draftInterval}
                      onChange={(event) =>
                        setDraftInterval(Number(event.target.value) as 0 | 24 | 48 | 72)
                      }
                      className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                    >
                      <option value={24}>Every 24 hours</option>
                      <option value={48}>Every 48 hours</option>
                      <option value={72}>Every 72 hours</option>
                      <option value={0}>Paused (manual scans only)</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex flex-wrap gap-2.5 border-t border-[#E5DEC9] bg-[#FCFBF8] px-6 py-4">
              <button
                type="button"
                disabled={savingPrefs || parsingResume}
                onClick={() => void handleSavePreferences()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
              >
                {savingPrefs && <LoaderCircle size={12} className="animate-spin" />}
                {isSignedIn ? 'SAVE & RESCAN' : 'APPLY & RESCAN'}
              </button>
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => setShowPrefsSidebar(false)}
                className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] hover:border-[#181715] disabled:opacity-50"
              >
                CANCEL
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}
