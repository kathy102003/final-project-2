'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clipboard,
  FileText,
  FileUp,
  Link2Off,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { deleteAccount } from '@/app/actions/account'
import { logoutAccount } from '@/app/actions/auth'
import type { AccountSettingsData } from '@/lib/account-settings'
import { LocationInput } from '@/components/vettedstack/location-input'
import { extractGitHubHandle } from '@/lib/github-handle'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { SavedCalibrationProfile } from '@/lib/role-ledger'
import { dislikeOptions, roleOptions, techOptions } from '@/lib/vettedstack-data'

type Account = { id: string; name: string; email: string }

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

function setsDiffer(a: string[], b: string[]) {
  const normA = new Set(a.map((v) => v.trim().toLowerCase()).filter(Boolean))
  const normB = new Set(b.map((v) => v.trim().toLowerCase()).filter(Boolean))
  if (normA.size !== normB.size) return true
  for (const item of normA) {
    if (!normB.has(item)) return true
  }
  return false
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

export function SettingsView({
  account,
  initialProfiles = [],
  initialSettings = { linkedinUrl: '', githubHandle: '', location: '', headline: '' },
  savedApplicationsCount = 0,
}: {
  account: Account | null
  initialProfiles?: SavedCalibrationProfile[]
  initialSettings?: AccountSettingsData
  savedApplicationsCount?: number
}) {
  const [profiles, setProfiles] = useState<SavedCalibrationProfile[]>(initialProfiles)
  const [linkedinUrl, setLinkedinUrl] = useState(initialSettings.linkedinUrl)
  const [githubHandle, setGithubHandle] = useState(initialSettings.githubHandle)
  const [location, setLocation] = useState(initialSettings.location)
  const [headline, setHeadline] = useState(initialSettings.headline)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [settingsError, setSettingsError] = useState('')
  const [busyProfileId, setBusyProfileId] = useState<string | null>(null)
  const [profileActionError, setProfileActionError] = useState('')

  // In-page profile tabs state
  const [openProfileIds, setOpenProfileIds] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'overview' | string>('overview')
  const [copiedResumeId, setCopiedResumeId] = useState<string | null>(null)

  // Editable draft state for the currently active profile tab
  const [draftProfile, setDraftProfile] = useState<OnboardingAnswers | null>(null)
  const [draftLabel, setDraftLabel] = useState('')
  const [draftInterval, setDraftInterval] = useState<0 | 24 | 48 | 72>(24)
  const [customRoleInput, setCustomRoleInput] = useState('')
  const [customSkillInput, setCustomSkillInput] = useState('')
  const [customDislikeInput, setCustomDislikeInput] = useState('')
  const [parsingResume, setParsingResume] = useState(false)
  const [parsedResumeMsg, setParsedResumeMsg] = useState('')
  const [pendingParsedResume, setPendingParsedResume] =
    useState<ParsedResumeResponse['parsed'] | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSaveMsg, setProfileSaveMsg] = useState('')
  const [profileSaveError, setProfileSaveError] = useState('')
  const resumeUploadRef = useRef<HTMLInputElement>(null)

  const openTabs = useMemo(
    () =>
      openProfileIds
        .map((id) => profiles.find((p) => p.id === id))
        .filter((p): p is SavedCalibrationProfile => Boolean(p)),
    [openProfileIds, profiles],
  )

  const selectedProfile = useMemo(
    () =>
      activeTab !== 'overview' ? (profiles.find((p) => p.id === activeTab) ?? null) : null,
    [activeTab, profiles],
  )

  useEffect(() => {
    if (!selectedProfile) {
      setDraftProfile(null)
      return
    }
    setDraftProfile(buildDraftFromAnswers(selectedProfile.answers))
    setDraftLabel(selectedProfile.label)
    setDraftInterval(selectedProfile.scrapeIntervalHours)
    setCustomRoleInput('')
    setCustomSkillInput('')
    setCustomDislikeInput('')
    setParsedResumeMsg('')
    setPendingParsedResume(null)
    setProfileSaveMsg('')
    setProfileSaveError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProfile?.id])

  const roleChoices = useMemo(
    () => mergeUniqueOptions(roleOptions, draftProfile?.roles ?? []),
    [draftProfile?.roles],
  )
  const techChoices = useMemo(
    () => mergeUniqueOptions(techOptions, draftProfile?.loves ?? []),
    [draftProfile?.loves],
  )
  const dislikeChoices = useMemo(
    () => mergeUniqueOptions(dislikeOptions, draftProfile?.dislikes ?? []),
    [draftProfile?.dislikes],
  )

  if (!account) {
    return (
      <main className="mx-auto max-w-4xl py-6">
        <section className="border border-[#BFA97E] bg-[#FCFBF8] p-8 sm:p-12">
          <div className="grid size-12 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
            <LockKeyhole size={20} />
          </div>
          <p className="mt-6 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            MEMBER ACCOUNT · SAVE YOUR INTELLIGENCE
          </p>
          <h1 className="mt-2 font-serif text-4xl text-[#181715] sm:text-5xl">
            Keep every resume, audit, and tailored application.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#5C554C]">
            Guest sessions clear when you close the tab. Create a VettedStack member account to persist multiple calibrated profiles, unlock automated job scraping, inspect deep GitHub code audits, and save tailored resumes per role.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              {
                title: 'Saved Multi-Profile Vault',
                detail: 'Store multiple resumes and preference sets, and switch between them instantly inside your Curated Role Intelligence Ledger.',
              },
              {
                title: 'Automated 24h / 48h / 72h Job Scans',
                detail: 'Refresh matched engineering requisitions automatically on your chosen cadence without re-uploading your resume.',
              },
              {
                title: 'GitHub Depth Audit',
                detail: 'Crawl public repositories, rank your top 5 centerpiece projects, and generate role-specific architectural upgrade roadmaps.',
              },
              {
                title: 'Saved Application Studio & Telemetry',
                detail: 'Save tailored resumes and cover letters per job, plus unlock Personalized Market Telemetry against your stack.',
              },
            ].map((benefit) => (
              <div key={benefit.title} className="border border-[#DCD4C3] bg-[#F7F4EC] p-5">
                <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                  {benefit.title}
                </h2>
                <p className="mt-2 text-xs leading-6 text-[#4A443C]">{benefit.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="border border-[#181715] bg-[#181715] px-7 py-3.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
            >
              CREATE ACCOUNT
            </Link>
            <Link
              href="/login?next=%2Fsettings"
              className="border border-[#C8BC9F] bg-[#FCFBF8] px-7 py-3.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#181715] hover:border-[#181715]"
            >
              LOG IN
            </Link>
          </div>
        </section>
      </main>
    )
  }

  function openProfileTab(profileId: string) {
    setOpenProfileIds((prev) => (prev.includes(profileId) ? prev : [...prev, profileId]))
    setActiveTab(profileId)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function closeProfileTab(profileId: string) {
    setOpenProfileIds((prev) => {
      const remaining = prev.filter((id) => id !== profileId)
      if (activeTab === profileId) {
        setActiveTab(remaining[remaining.length - 1] ?? 'overview')
      }
      return remaining
    })
  }

  function toggleDraftArray(
    field: 'roles' | 'loves' | 'dislikes' | 'employmentTypes',
    value: string,
  ) {
    setProfileSaveMsg('')
    setDraftProfile((prev) => {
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
    setProfileSaveMsg('')
    setDraftProfile((prev) => {
      if (!prev) return prev
      const current = Array.isArray(prev[field]) ? prev[field] : []
      if (current.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
        return prev
      }
      return { ...prev, [field]: [...current, cleaned] }
    })
    clearInput()
  }

  async function handleProfileResumeUpload(file: File | undefined) {
    if (!file) return
    setParsingResume(true)
    setProfileSaveError('')
    setProfileSaveMsg('')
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
      const currentRoles = draftProfile?.roles ?? []
      const currentLoves = draftProfile?.loves ?? []
      const hasSavedPrefs = currentRoles.length > 0 || currentLoves.length > 0
      const prefsDiffer =
        hasSavedPrefs &&
        ((parsed.roles.length > 0 && setsDiffer(currentRoles, parsed.roles)) ||
          (parsed.loves.length > 0 && setsDiffer(currentLoves, parsed.loves)))

      setDraftProfile((prev) => {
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
        setPendingParsedResume(parsed)
        setParsedResumeMsg('')
      } else {
        setPendingParsedResume(null)
        setParsedResumeMsg(
          `PARSED · ${parsed.loves.length} SKILLS & ${parsed.roles.length} ROLES (CLICK SAVE)`,
        )
      }
    } catch (caught) {
      setProfileSaveError(
        caught instanceof Error ? caught.message : 'Could not parse this resume file.',
      )
    } finally {
      setParsingResume(false)
    }
  }

  async function handleSaveProfileTab() {
    if (!selectedProfile || !draftProfile) return
    setSavingProfile(true)
    setProfileSaveError('')
    setProfileSaveMsg('')

    const cleanGithub = extractGitHubHandle(draftProfile.githubUsername ?? '')
    const normalizedDraft: OnboardingAnswers = {
      ...draftProfile,
      githubUsername: cleanGithub,
      salaryFloor:
        Number.isFinite(Number(draftProfile.salaryFloor)) && Number(draftProfile.salaryFloor) >= 0
          ? Number(draftProfile.salaryFloor)
          : 70000,
      employmentTypes:
        Array.isArray(draftProfile.employmentTypes) && draftProfile.employmentTypes.length > 0
          ? draftProfile.employmentTypes
          : ['Full-time'],
    }

    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: selectedProfile.id,
          label: draftLabel.trim() || selectedProfile.label,
          scrapeIntervalHours: draftInterval,
          answers: normalizedDraft,
        }),
      })
      const payload = (await response.json()) as {
        profiles?: SavedCalibrationProfile[]
        error?: string
      }
      if (!response.ok || !Array.isArray(payload.profiles)) {
        throw new Error(payload.error || 'Could not save profile changes.')
      }
      setProfiles(payload.profiles)
      setDraftProfile(buildDraftFromAnswers(normalizedDraft))
      setParsedResumeMsg('')
      setPendingParsedResume(null)
      setProfileSaveMsg('Saved profile changes.')
      if (!githubHandle && cleanGithub) setGithubHandle(cleanGithub)
      if (!location && normalizedDraft.location) setLocation(normalizedDraft.location)
    } catch (caught) {
      setProfileSaveError(
        caught instanceof Error ? caught.message : 'Could not save profile changes.',
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function copyResumeText(profileId: string, text: string) {
    if (!text.trim()) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedResumeId(profileId)
      window.setTimeout(() => {
        setCopiedResumeId((curr) => (curr === profileId ? null : curr))
      }, 1800)
    } catch {
      // Ignore clipboard failures.
    }
  }

  async function savePersonalSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingSettings(true)
    setSettingsError('')
    setSettingsMessage('')
    try {
      const response = await fetch('/api/account-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linkedinUrl,
          githubHandle: extractGitHubHandle(githubHandle),
          location,
          headline,
        }),
      })
      const payload = (await response.json()) as { settings?: AccountSettingsData; error?: string }
      if (!response.ok || !payload.settings) {
        throw new Error(payload.error || 'Could not update account settings.')
      }
      setLinkedinUrl(payload.settings.linkedinUrl)
      setGithubHandle(payload.settings.githubHandle)
      setLocation(payload.settings.location)
      setHeadline(payload.settings.headline)
      setSettingsMessage('Saved account details.')
    } catch (caught) {
      setSettingsError(caught instanceof Error ? caught.message : 'Could not update account settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  async function disconnectLinkedin() {
    setSavingSettings(true)
    setSettingsError('')
    setSettingsMessage('')
    try {
      const response = await fetch('/api/account-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkedinUrl: '' }),
      })
      const payload = (await response.json()) as { settings?: AccountSettingsData; error?: string }
      if (!response.ok || !payload.settings) {
        throw new Error(payload.error || 'Could not disconnect LinkedIn.')
      }
      setLinkedinUrl('')
      setSettingsMessage('LinkedIn profile disconnected.')
    } catch (caught) {
      setSettingsError(caught instanceof Error ? caught.message : 'Could not disconnect LinkedIn.')
    } finally {
      setSavingSettings(false)
    }
  }

  async function setActiveProfile(profileId: string) {
    setBusyProfileId(profileId)
    setProfileActionError('')
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, isActive: true }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[]; error?: string }
      if (!response.ok || !Array.isArray(payload.profiles)) {
        throw new Error(payload.error || 'Could not activate profile.')
      }
      setProfiles(payload.profiles)
    } catch (caught) {
      setProfileActionError(caught instanceof Error ? caught.message : 'Could not activate profile.')
    } finally {
      setBusyProfileId(null)
    }
  }

  async function updateInterval(profileId: string, hours: 0 | 24 | 48 | 72) {
    setBusyProfileId(profileId)
    setProfileActionError('')
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, scrapeIntervalHours: hours }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[]; error?: string }
      if (!response.ok || !Array.isArray(payload.profiles)) {
        throw new Error(payload.error || 'Could not update auto-scan interval.')
      }
      setProfiles(payload.profiles)
    } catch (caught) {
      setProfileActionError(caught instanceof Error ? caught.message : 'Could not update auto-scan interval.')
    } finally {
      setBusyProfileId(null)
    }
  }

  async function deleteSavedProfile(profileId: string) {
    setBusyProfileId(profileId)
    setProfileActionError('')
    try {
      const response = await fetch(`/api/profiles?id=${encodeURIComponent(profileId)}`, {
        method: 'DELETE',
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[]; error?: string }
      if (!response.ok || !Array.isArray(payload.profiles)) {
        throw new Error(payload.error || 'Could not delete profile.')
      }
      setProfiles(payload.profiles)
      closeProfileTab(profileId)
    } catch (caught) {
      setProfileActionError(caught instanceof Error ? caught.message : 'Could not delete profile.')
    } finally {
      setBusyProfileId(null)
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-14">
      <header className="print:hidden">
        <p className="eyebrow">ACCOUNT</p>
        <h1 className="mt-2 font-serif text-4xl text-[#181715]">Account</h1>
      </header>

      {/* In-Page Profile Tab Strip */}
      {openTabs.length > 0 && (
        <nav
          aria-label="Account sections and opened profiles"
          className="flex flex-wrap items-center gap-1.5 border-b border-[#DCD4C3] pb-px print:hidden"
        >
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`border border-b-0 px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              activeTab === 'overview' || !selectedProfile
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            ACCOUNT OVERVIEW
          </button>

          {openTabs.map((prof) => {
            const isActiveTab = selectedProfile?.id === prof.id
            return (
              <div
                key={prof.id}
                className={`inline-flex items-center border border-b-0 transition ${
                  isActiveTab
                    ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                    : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#181715] hover:border-[#8C7245]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab(prof.id)}
                  className="max-w-[220px] truncate px-3.5 py-2.5 text-left text-[10px] font-medium uppercase tracking-[0.14em]"
                >
                  {prof.label}
                </button>
                <button
                  type="button"
                  onClick={() => closeProfileTab(prof.id)}
                  aria-label={`Close ${prof.label} tab`}
                  className={`border-l px-2 py-2.5 transition ${
                    isActiveTab
                      ? 'border-[#3D3933] text-[#D6CBB8] hover:text-white'
                      : 'border-[#DCD4C3] text-[#8C8275] hover:text-[#181715]'
                  }`}
                >
                  <X size={12} />
                </button>
              </div>
            )
          })}
        </nav>
      )}

      {selectedProfile && draftProfile ? (
        (() => {
          const cleanGithub = extractGitHubHandle(draftProfile.githubUsername ?? '')
          const hasResume = Boolean(
            draftProfile.resumeFilename ||
              draftProfile.resumeText?.trim() ||
              draftProfile.experienceSummary?.trim() ||
              (draftProfile.projects && draftProfile.projects.length > 0),
          )
          const updatedLabel = selectedProfile.updatedAt
            ? new Date(selectedProfile.updatedAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : ''

          return (
            <div className="space-y-6">
              {/* Active Profile Tab Header Card */}
              <section className="border border-[#BFA97E] bg-[#FCFBF8] p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-end gap-2 border-b border-[#E5DEC9] pb-4 print:hidden">
                    <select
                      aria-label={`Auto-scan interval for ${selectedProfile.label}`}
                      value={draftInterval}
                      onChange={(e) => {
                        setProfileSaveMsg('')
                        setDraftInterval(Number(e.target.value) as 0 | 24 | 48 | 72)
                      }}
                      className="border border-[#DCD4C3] bg-[#F6F3EC] px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-[#181715]"
                    >
                      <option value={24}>24H SCAN</option>
                      <option value={48}>48H SCAN</option>
                      <option value={72}>72H SCAN</option>
                      <option value={0}>SCAN OFF</option>
                    </select>

                    {!selectedProfile.isActive && (
                      <button
                        type="button"
                        disabled={busyProfileId === selectedProfile.id}
                        onClick={() => void setActiveProfile(selectedProfile.id)}
                        className="border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                      >
                        SET ACTIVE
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={savingProfile || parsingResume}
                      onClick={() => void handleSaveProfileTab()}
                      className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-50"
                    >
                      {savingProfile && <LoaderCircle size={12} className="animate-spin" />}
                      {savingProfile ? 'SAVING…' : 'SAVE CHANGES'}
                    </button>

                    <Link
                      href="/"
                      className="border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                    >
                      ROLE LEDGER →
                    </Link>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    PROFILE
                  </span>
                  {selectedProfile.isActive && (
                    <span className="border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      ACTIVE
                    </span>
                  )}
                  {updatedLabel && (
                    <span className="text-[11px] text-[#6B6358]">· Last updated {updatedLabel}</span>
                  )}
                </div>

                <div className="mt-3">
                  <label
                    htmlFor="profile-tab-label"
                    className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                  >
                    PROFILE NAME
                  </label>
                  <input
                    id="profile-tab-label"
                    type="text"
                    value={draftLabel}
                    maxLength={80}
                    onChange={(event) => {
                      setProfileSaveMsg('')
                      setDraftLabel(event.target.value)
                    }}
                    className="mt-1.5 w-full border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-2 font-serif text-2xl text-[#181715] outline-none focus:border-[#181715]"
                  />
                </div>

                {profileSaveError && (
                  <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-2.5 text-xs text-[#8B4A2B]">
                    {profileSaveError}
                  </p>
                )}
                {profileSaveMsg && (
                  <p role="status" className="mt-4 inline-flex items-center gap-2 border border-[#BFA97E] bg-[#F2EDE3] px-4 py-2 text-xs text-[#181715]">
                    <Check size={13} className="text-[#8C7245]" /> {profileSaveMsg}
                  </p>
                )}
              </section>

              {/* Editable Matching Preferences Card */}
              <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-7">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  PREFERENCES
                </p>
                <h3 className="mt-1 font-serif text-2xl text-[#181715]">Preferences</h3>

                <div className="mt-5 space-y-5 text-xs">
                  {/* Target Roles */}
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                      TARGET ROLES
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {roleChoices.map((role) => {
                        const selected = draftProfile.roles.some(
                          (r) => r.toLowerCase() === role.toLowerCase(),
                        )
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
                    <div className="mt-2 flex max-w-md gap-2">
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
                        const selected = draftProfile.loves.some(
                          (s) => s.toLowerCase() === skill.toLowerCase(),
                        )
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
                    <div className="mt-2 flex max-w-md gap-2">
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
                        const selected = draftProfile.dislikes.some(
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
                    <div className="mt-2 flex max-w-md gap-2">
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

                  {/* Work Arrangement / Company Size / Employment Type */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#E5DEC9] pt-5 sm:grid-cols-3">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        WORK ARRANGEMENT
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {workStyleOptions.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setProfileSaveMsg('')
                              setDraftProfile((prev) =>
                                prev ? { ...prev, workStyle: option } : prev,
                              )
                            }}
                            className={`border px-2.5 py-1 text-[11px] transition ${
                              draftProfile.workStyle === option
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
                            onClick={() => {
                              setProfileSaveMsg('')
                              setDraftProfile((prev) =>
                                prev ? { ...prev, companySize: option } : prev,
                              )
                            }}
                            className={`border px-2.5 py-1 text-[11px] transition ${
                              draftProfile.companySize === option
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
                          const selected = (draftProfile.employmentTypes?.[0] ?? 'Full-time') === option
                          return (
                            <button
                              key={option}
                              type="button"
                              onClick={() => {
                                setProfileSaveMsg('')
                                setDraftProfile((prev) =>
                                  prev ? { ...prev, employmentTypes: [option] } : prev,
                                )
                              }}
                              className={`border px-2.5 py-1 text-[11px] transition ${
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
                  </div>

                  {/* Location / Salary / GitHub / Education / Contact */}
                  <div className="grid grid-cols-1 gap-4 border-t border-[#E5DEC9] pt-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="profile-tab-location"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        LOCATION
                      </label>
                      <LocationInput
                        id="profile-tab-location"
                        value={draftProfile.location ?? ''}
                        onChange={(next) => {
                          setProfileSaveMsg('')
                          setDraftProfile((prev) =>
                            prev ? { ...prev, location: next } : prev,
                          )
                        }}
                        placeholder="City, region or Remote"
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-tab-salary"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        MIN SALARY
                      </label>
                      <input
                        id="profile-tab-salary"
                        type="number"
                        min={0}
                        step={5000}
                        value={draftProfile.salaryFloor ?? 70000}
                        onChange={(event) => {
                          setProfileSaveMsg('')
                          setDraftProfile((prev) =>
                            prev ? { ...prev, salaryFloor: Number(event.target.value) } : prev,
                          )
                        }}
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="profile-tab-github"
                          className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                        >
                          GITHUB HANDLE OR URL
                        </label>
                        {cleanGithub && (
                          <a
                            href={`https://github.com/${cleanGithub}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-[10px] text-[#8C7245] hover:text-[#181715]"
                          >
                            github.com/{cleanGithub} <ArrowUpRight size={10} />
                          </a>
                        )}
                      </div>
                      <input
                        id="profile-tab-github"
                        type="text"
                        value={draftProfile.githubUsername ?? ''}
                        onChange={(event) => {
                          setProfileSaveMsg('')
                          setDraftProfile((prev) =>
                            prev ? { ...prev, githubUsername: event.target.value } : prev,
                          )
                        }}
                        onBlur={() =>
                          setDraftProfile((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  githubUsername: extractGitHubHandle(prev.githubUsername ?? ''),
                                }
                              : prev,
                          )
                        }
                        placeholder="username or https://github.com/username"
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-tab-education"
                        className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                      >
                        EDUCATION
                      </label>
                      <input
                        id="profile-tab-education"
                        type="text"
                        value={draftProfile.education ?? ''}
                        onChange={(event) => {
                          setProfileSaveMsg('')
                          setDraftProfile((prev) =>
                            prev ? { ...prev, education: event.target.value } : prev,
                          )
                        }}
                        placeholder="B.S. Computer Science"
                        className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 border-t border-[#E5DEC9] pt-4 sm:col-span-2 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="profile-tab-fullname"
                          className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                        >
                          CONTACT · NAME
                        </label>
                        <input
                          id="profile-tab-fullname"
                          type="text"
                          value={draftProfile.fullName ?? ''}
                          onChange={(event) => {
                            setProfileSaveMsg('')
                            setDraftProfile((prev) =>
                              prev ? { ...prev, fullName: event.target.value } : prev,
                            )
                          }}
                          placeholder="Full name"
                          className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profile-tab-email"
                          className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                        >
                          CONTACT EMAIL
                        </label>
                        <input
                          id="profile-tab-email"
                          type="email"
                          value={draftProfile.email ?? ''}
                          onChange={(event) => {
                            setProfileSaveMsg('')
                            setDraftProfile((prev) =>
                              prev ? { ...prev, email: event.target.value } : prev,
                            )
                          }}
                          placeholder="you@example.com"
                          className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profile-tab-phone"
                          className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]"
                        >
                          PHONE
                        </label>
                        <input
                          id="profile-tab-phone"
                          type="tel"
                          value={draftProfile.phone ?? ''}
                          onChange={(event) => {
                            setProfileSaveMsg('')
                            setDraftProfile((prev) =>
                              prev ? { ...prev, phone: event.target.value } : prev,
                            )
                          }}
                          placeholder="Phone number"
                          className="mt-1 w-full border border-[#DCD4C3] bg-[#FCFBF8] px-3 py-2 text-xs text-[#181715] outline-none focus:border-[#181715]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Editable Source Resume Card */}
              <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        SOURCE RESUME
                      </span>
                      {hasResume && (
                        <span className="inline-flex items-center gap-1 border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          <BadgeCheck size={10} /> RETRIEVED FROM RESUME
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 flex items-center gap-2 font-serif text-2xl text-[#181715]">
                      <FileText size={18} className="text-[#8C7245]" />
                      <span>{draftProfile.resumeFilename || 'No resume file uploaded yet'}</span>
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <input
                      ref={resumeUploadRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      className="sr-only"
                      onChange={(event) => {
                        const selected = event.target.files?.[0]
                        void handleProfileResumeUpload(selected)
                        event.target.value = ''
                      }}
                    />
                    <button
                      type="button"
                      disabled={parsingResume}
                      onClick={() => resumeUploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:bg-[#181715] hover:text-[#F6F3EC] disabled:opacity-50"
                    >
                      {parsingResume ? (
                        <LoaderCircle size={12} className="animate-spin" />
                      ) : (
                        <FileUp size={12} />
                      )}
                      {parsingResume
                        ? 'PARSING…'
                        : hasResume
                          ? 'REPLACE RESUME'
                          : 'UPLOAD RESUME'}
                    </button>

                    {draftProfile.resumeText?.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyResumeText(selectedProfile.id, draftProfile.resumeText || '')
                        }
                        className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                      >
                        {copiedResumeId === selectedProfile.id ? (
                          <Check size={12} className="text-[#8C7245]" />
                        ) : (
                          <Clipboard size={12} />
                        )}
                        {copiedResumeId === selectedProfile.id ? 'COPIED' : 'COPY'}
                      </button>
                    )}
                  </div>
                </div>

                {pendingParsedResume && (
                  <div className="mt-4 border border-[#8C7245] bg-[#F7F4EC] p-4">
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                      RESUME DIFFERS FROM SAVED PREFERENCES
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-[#181715]">
                      Detected{' '}
                      {pendingParsedResume.roles.length > 0
                        ? pendingParsedResume.roles.slice(0, 4).join(', ')
                        : 'updated roles'}
                      {pendingParsedResume.loves.length > 0
                        ? ` · ${pendingParsedResume.loves.slice(0, 6).join(', ')}`
                        : ''}
                      . Keep your current preferences or sync them from this resume?
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = pendingParsedResume
                          setDraftProfile((prev) =>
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
                          setPendingParsedResume(null)
                          setParsedResumeMsg('Preferences synced from resume — click SAVE.')
                        }}
                        className="border border-[#181715] bg-[#181715] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.13em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                      >
                        SYNC PREFERENCES FROM RESUME
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingParsedResume(null)
                          setParsedResumeMsg('Resume attached; saved preferences kept — click SAVE.')
                        }}
                        className="border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.13em] text-[#181715] hover:border-[#181715]"
                      >
                        KEEP SAVED PREFERENCES
                      </button>
                    </div>
                  </div>
                )}

                {parsedResumeMsg && (
                  <p className="mt-4 inline-flex items-center gap-1.5 border border-[#BFA97E] bg-[#F2EDE3] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C7245]">
                    <Check size={11} /> {parsedResumeMsg}
                  </p>
                )}

                <div className="mt-5 space-y-5">
                  <div>
                    <label
                      htmlFor="profile-tab-exp-summary"
                      className="block text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]"
                    >
                      EXPERIENCE SUMMARY
                    </label>
                    <textarea
                      id="profile-tab-exp-summary"
                      rows={3}
                      value={draftProfile.experienceSummary ?? ''}
                      onChange={(event) => {
                        setProfileSaveMsg('')
                        setDraftProfile((prev) =>
                          prev ? { ...prev, experienceSummary: event.target.value } : prev,
                        )
                      }}
                      placeholder="Concise summary of your engineering background…"
                      className="mt-1.5 w-full border border-[#DCD4C3] bg-[#F7F4EC] p-3 text-xs leading-6 text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>

                  {draftProfile.projects && draftProfile.projects.length > 0 && (
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                        EXTRACTED PROJECTS &amp; HIGHLIGHTS
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs leading-6 text-[#181715]">
                        {draftProfile.projects.map((proj, index) => (
                          <li key={index} className="flex gap-2">
                            <span className="text-[#8C7245]">—</span>
                            <span>{proj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="profile-tab-resume-text"
                      className="block text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]"
                    >
                      RESUME CONTENT
                    </label>
                    <textarea
                      id="profile-tab-resume-text"
                      rows={10}
                      value={draftProfile.resumeText ?? ''}
                      onChange={(event) => {
                        setProfileSaveMsg('')
                        setDraftProfile((prev) =>
                          prev ? { ...prev, resumeText: event.target.value } : prev,
                        )
                      }}
                      placeholder="Upload a .pdf / .docx / .txt resume above or paste plain-text resume notes here…"
                      className="mt-1.5 w-full border border-[#DCD4C3] bg-[#F7F4EC] p-4 text-xs leading-6 text-[#181715] outline-none focus:border-[#181715]"
                    />
                  </div>
                </div>
              </section>
            </div>
          )
        })()
      ) : (
        <>
          {/* Account Identity + Personal Details & LinkedIn */}
          <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DEC9] pb-5">
              <div className="flex items-center gap-4">
                <div className="grid size-12 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
                  <UserRound size={20} />
                </div>
                <div>
                  <h2 className="font-serif text-2xl text-[#181715]">{account.name}</h2>
                  <p className="text-xs text-[#5C554C]">{account.email}</p>
                </div>
              </div>
              <Link
                href="/apply"
                className="inline-flex items-center gap-2 border border-[#DCD4C3] bg-[#F7F4EC] px-4 py-2 text-xs text-[#181715] hover:border-[#8C7245]"
              >
                <BadgeCheck size={14} className="text-[#8C7245]" />
                <span>{savedApplicationsCount} saved application{savedApplicationsCount === 1 ? '' : 's'}</span>
              </Link>
            </div>

            <form onSubmit={savePersonalSettings} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    LOCATION
                  </span>
                  <LocationInput
                    value={location}
                    onChange={setLocation}
                    placeholder="City, region or Remote"
                    maxLength={120}
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none focus:border-[#181715]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    GITHUB HANDLE
                  </span>
                  <input
                    value={githubHandle}
                    onChange={(e) => setGithubHandle(e.target.value)}
                    placeholder="your-username"
                    maxLength={39}
                    className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none focus:border-[#181715]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                  HEADLINE
                </span>
                <input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Senior Backend & Distributed Systems Engineer"
                  maxLength={160}
                  className="w-full border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none focus:border-[#181715]"
                />
              </label>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                    LINKEDIN PROFILE CONNECTION
                  </span>
                  {linkedinUrl.trim() && (
                    <span className="inline-flex items-center gap-1 border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      <Check size={10} /> CONNECTED
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/your-profile"
                    maxLength={260}
                    className="min-w-0 flex-1 border border-[#CFC6B4] bg-[#F6F3EC] px-3.5 py-2.5 text-sm text-[#181715] outline-none focus:border-[#181715]"
                  />
                  {linkedinUrl.trim() && (
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => void disconnectLinkedin()}
                      className="inline-flex items-center gap-1.5 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8B4A2B] hover:border-[#8B4A2B] disabled:opacity-50"
                    >
                      <Link2Off size={12} /> DISCONNECT LINKEDIN
                    </button>
                  )}
                </div>
              </div>

              {settingsError && (
                <p role="alert" className="border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-2.5 text-xs text-[#8B4A2B]">
                  {settingsError}
                </p>
              )}
              {settingsMessage && (
                <p role="status" className="border border-[#BFA97E] bg-[#F2EDE3] px-4 py-2.5 text-xs text-[#181715]">
                  {settingsMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="border border-[#181715] bg-[#181715] px-6 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26] disabled:opacity-60"
              >
                {savingSettings ? 'SAVING…' : 'SAVE ACCOUNT DETAILS'}
              </button>
            </form>
          </section>

          {/* Saved Resumes & Calibration Profiles */}
          <section className="border border-[#DCD4C3] bg-[#FCFBF8] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                  SAVED PROFILES
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#181715]">
                  {profiles.length} saved profile{profiles.length === 1 ? '' : 's'}
                </h2>
              </div>
              <Link
                href="/"
                className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
              >
                ROLE LEDGER →
              </Link>
            </div>

            {profileActionError && (
              <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-3.5 py-2.5 text-xs text-[#8B4A2B]">
                {profileActionError}
              </p>
            )}

            {profiles.length === 0 ? (
              <p className="mt-4 text-xs text-[#5C554C]">
                No calibration profiles saved yet. Complete Calibration on the home tab to save your first resume or preference set.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#E5DEC9] border border-[#DCD4C3]">
                {profiles.map((prof) => (
                  <div key={prof.id} className="flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-[#F9F6EE]">
                    <button
                      type="button"
                      onClick={() => openProfileTab(prof.id)}
                      className="group min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-xl text-[#181715] underline-offset-4 group-hover:underline">
                          {prof.label}
                        </span>
                        {prof.isActive && (
                          <span className="border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                            ACTIVE
                          </span>
                        )}
                        <span className="text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          EDIT →
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5C554C]">
                        {prof.answers.resumeFilename ? `Resume: ${prof.answers.resumeFilename} · ` : ''}
                        {prof.answers.roles?.join(', ') || 'No roles'} · {prof.answers.loves?.length ?? 0} skills
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Auto-scan interval for ${prof.label}`}
                        disabled={busyProfileId === prof.id}
                        value={prof.scrapeIntervalHours}
                        onChange={(e) => void updateInterval(prof.id, Number(e.target.value) as 0 | 24 | 48 | 72)}
                        className="border border-[#DCD4C3] bg-[#F6F3EC] px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-[#181715]"
                      >
                        <option value={24}>24H SCAN</option>
                        <option value={48}>48H SCAN</option>
                        <option value={72}>72H SCAN</option>
                        <option value={0}>SCAN OFF</option>
                      </select>

                      {!prof.isActive && (
                        <button
                          type="button"
                          disabled={busyProfileId === prof.id}
                          onClick={() => void setActiveProfile(prof.id)}
                          className="border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                        >
                          SET ACTIVE
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyProfileId === prof.id}
                        onClick={() => void deleteSavedProfile(prof.id)}
                        aria-label={`Delete ${prof.label}`}
                        className="inline-flex size-8 items-center justify-center border border-[#D6BEA0] bg-[#FBF5EC] text-[#8B4A2B] hover:border-[#8B4A2B] disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Session & Danger Zone */}
          <section className="flex flex-col gap-3 border border-[#DCD4C3] bg-[#FCFBF8] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">Session</h2>
              <p className="mt-1 text-xs text-[#5C554C]">Sign out on this device.</p>
            </div>
            <form action={logoutAccount}>
              <button className="inline-flex items-center gap-2 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]">
                <LogOut size={13} /> LOG OUT
              </button>
            </form>
          </section>

          <section className="flex flex-col gap-3 border border-[#D6BEA0] bg-[#FCFBF8] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#8B4A2B]">Delete account</h2>
              <p className="mt-1 text-xs text-[#5C554C]">Permanently delete your account and data.</p>
            </div>
            <form action={deleteAccount}>
              <button className="inline-flex items-center gap-2 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8B4A2B] hover:border-[#8B4A2B]">
                <Trash2 size={13} /> DELETE ACCOUNT
              </button>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
