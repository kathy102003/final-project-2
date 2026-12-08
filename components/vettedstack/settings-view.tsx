'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clipboard,
  FileText,
  Link2Off,
  LockKeyhole,
  LogOut,
  Printer,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { deleteAccount } from '@/app/actions/account'
import { logoutAccount } from '@/app/actions/auth'
import type { AccountSettingsData } from '@/lib/account-settings'
import { extractGitHubHandle } from '@/lib/github-handle'
import type { SavedCalibrationProfile } from '@/lib/role-ledger'

type Account = { id: string; name: string; email: string }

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

  // In-page profile tabs state
  const [openProfileIds, setOpenProfileIds] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'overview' | string>('overview')
  const [copiedResumeId, setCopiedResumeId] = useState<string | null>(null)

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
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, isActive: true }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) setProfiles(payload.profiles)
    } finally {
      setBusyProfileId(null)
    }
  }

  async function updateInterval(profileId: string, hours: 0 | 24 | 48 | 72) {
    setBusyProfileId(profileId)
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, scrapeIntervalHours: hours }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) setProfiles(payload.profiles)
    } finally {
      setBusyProfileId(null)
    }
  }

  async function deleteSavedProfile(profileId: string) {
    setBusyProfileId(profileId)
    try {
      const response = await fetch(`/api/profiles?id=${encodeURIComponent(profileId)}`, {
        method: 'DELETE',
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) {
        setProfiles(payload.profiles)
        closeProfileTab(profileId)
      }
    } finally {
      setBusyProfileId(null)
    }
  }

  const openTabs = openProfileIds
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is SavedCalibrationProfile => Boolean(p))

  const selectedProfile =
    activeTab !== 'overview' ? profiles.find((p) => p.id === activeTab) ?? null : null

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-14">
      <header className="print:hidden">
        <p className="eyebrow">MEMBER ACCOUNT · PROFILE &amp; PREFERENCES</p>
        <h1 className="mt-2 font-serif text-4xl text-[#181715]">Account &amp; Saved Dossiers</h1>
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

      {selectedProfile ? (
        (() => {
          const { answers } = selectedProfile
          const profileGithub = extractGitHubHandle(answers.githubUsername)
          const hasResume = Boolean(
            answers.resumeFilename ||
              answers.resumeText?.trim() ||
              answers.experienceSummary?.trim() ||
              (answers.projects && answers.projects.length > 0),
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
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-4 print:hidden">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245] hover:text-[#181715]"
                  >
                    <ArrowLeft size={12} /> BACK TO ACCOUNT
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Auto-scan interval for ${selectedProfile.label}`}
                      disabled={busyProfileId === selectedProfile.id}
                      value={selectedProfile.scrapeIntervalHours}
                      onChange={(e) =>
                        void updateInterval(
                          selectedProfile.id,
                          Number(e.target.value) as 0 | 24 | 48 | 72,
                        )
                      }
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

                    <Link
                      href="/"
                      className="border border-[#181715] bg-[#181715] px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                    >
                      OPEN ROLE LEDGER →
                    </Link>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    SAVED CALIBRATION PROFILE
                  </span>
                  {selectedProfile.isActive && (
                    <span className="border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      ACTIVE
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-serif text-3xl text-[#181715]">
                  {selectedProfile.label}
                </h2>
                {updatedLabel && (
                  <p className="mt-1 text-xs text-[#6B6358]">Last updated {updatedLabel}</p>
                )}
              </section>

              {/* Matching Preferences Card */}
              <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-7">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  MATCHING PREFERENCES
                </p>
                <h3 className="mt-1 font-serif text-2xl text-[#181715]">Calibration Criteria</h3>

                <div className="mt-5 space-y-5 text-xs">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                      TARGET ROLES
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {answers.roles?.length > 0 ? (
                        answers.roles.map((role) => (
                          <span
                            key={role}
                            className="border border-[#C8BC9F] bg-[#F2EDE3] px-2.5 py-1 text-[11px] text-[#181715]"
                          >
                            {role}
                          </span>
                        ))
                      ) : (
                        <span className="text-[#5C554C]">Any software engineering role</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                      TECHNICAL SKILLS USED FOR MATCHING
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {answers.loves?.length > 0 ? (
                        answers.loves.map((skill) => (
                          <span
                            key={skill}
                            className="border border-[#DCD4C3] bg-[#FCFBF8] px-2.5 py-1 text-[11px] text-[#181715]"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-[#5C554C]">No technical skills listed</span>
                      )}
                    </div>
                  </div>

                  {answers.dislikes?.length > 0 && (
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8B4A2B]">
                        HARD EXCLUSIONS
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {answers.dislikes.map((item) => (
                          <span
                            key={item}
                            className="border border-[#D6BEA0] bg-[#FBF5EC] px-2.5 py-1 text-[11px] text-[#8B4A2B]"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 border-t border-[#E5DEC9] pt-5 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        WORK ARRANGEMENT
                      </p>
                      <p className="mt-1 text-sm text-[#181715]">{answers.workStyle || 'Remote'}</p>
                    </div>

                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        COMPANY SIZE
                      </p>
                      <p className="mt-1 text-sm text-[#181715]">{answers.companySize || 'Mid-size'}</p>
                    </div>

                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        EMPLOYMENT TYPE
                      </p>
                      <p className="mt-1 text-sm text-[#181715]">
                        {answers.employmentTypes?.join(', ') || 'Full-time'}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        MINIMUM SALARY FLOOR
                      </p>
                      <p className="mt-1 text-sm text-[#181715]">
                        ${Number(answers.salaryFloor ?? 70000).toLocaleString('en-US')} / yr
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        LOCATION
                      </p>
                      <p className="mt-1 text-sm text-[#181715]">{answers.location || 'United States'}</p>
                    </div>

                    {profileGithub && (
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          GITHUB PROFILE
                        </p>
                        <a
                          href={`https://github.com/${profileGithub}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-sm text-[#181715] underline decoration-[#C8BC9F] underline-offset-4 hover:decoration-[#181715]"
                        >
                          github.com/{profileGithub} <ArrowUpRight size={13} />
                        </a>
                      </div>
                    )}

                    {answers.education && (
                      <div className="sm:col-span-2">
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          EDUCATION
                        </p>
                        <p className="mt-1 text-sm text-[#181715]">{answers.education}</p>
                      </div>
                    )}

                    {(answers.fullName || answers.email || answers.phone) && (
                      <div className="border-t border-[#E5DEC9] pt-4 sm:col-span-2">
                        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                          CANDIDATE CONTACT DETAILS
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[#181715]">
                          {answers.fullName && <span>{answers.fullName}</span>}
                          {answers.email && <span className="text-[#5C554C]">{answers.email}</span>}
                          {answers.phone && <span className="text-[#5C554C]">{answers.phone}</span>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Source Resume Card */}
              <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-7">
                {hasResume ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                            SOURCE RESUME
                          </span>
                          <span className="inline-flex items-center gap-1 border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                            <BadgeCheck size={10} /> RETRIEVED FROM RESUME
                          </span>
                        </div>
                        <h3 className="mt-1.5 flex items-center gap-2 font-serif text-2xl text-[#181715]">
                          <FileText size={18} className="text-[#8C7245]" />
                          <span>{answers.resumeFilename || 'Parsed Resume'}</span>
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 print:hidden">
                        {answers.resumeText?.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              void copyResumeText(selectedProfile.id, answers.resumeText || '')
                            }
                            className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
                          >
                            {copiedResumeId === selectedProfile.id ? (
                              <Check size={12} className="text-[#8C7245]" />
                            ) : (
                              <Clipboard size={12} />
                            )}
                            {copiedResumeId === selectedProfile.id ? 'COPIED' : 'COPY RESUME TEXT'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
                        >
                          <Printer size={12} /> PRINT / SAVE PDF
                        </button>
                      </div>
                    </div>

                    {answers.experienceSummary && (
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                          EXPERIENCE SUMMARY
                        </p>
                        <p className="mt-1.5 text-xs leading-6 text-[#181715]">
                          {answers.experienceSummary}
                        </p>
                      </div>
                    )}

                    {answers.projects && answers.projects.length > 0 && (
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                          EXTRACTED PROJECTS &amp; HIGHLIGHTS
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs leading-6 text-[#181715]">
                          {answers.projects.map((proj, index) => (
                            <li key={index} className="flex gap-2">
                              <span className="text-[#8C7245]">—</span>
                              <span>{proj}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {answers.resumeText && (
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                          FULL EXTRACTED RESUME CONTENT
                        </p>
                        <div className="mt-2 border border-[#DCD4C3] bg-[#F7F4EC] p-5">
                          <pre className="whitespace-pre-wrap font-sans text-xs leading-6 text-[#181715]">
                            {answers.resumeText}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="border border-dashed border-[#DCD4C3] bg-[#F7F4EC] p-6 text-center">
                    <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                      MANUAL PROFILE
                    </p>
                    <p className="mt-1.5 text-xs text-[#5C554C]">
                      This profile was configured manually without an uploaded resume file.
                    </p>
                  </div>
                )}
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
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City, State / Remote"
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
                  SAVED RESUMES &amp; CALIBRATION PROFILES
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#181715]">
                  {profiles.length} saved profile{profiles.length === 1 ? '' : 's'}
                </h2>
              </div>
              <Link
                href="/"
                className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
              >
                OPEN ROLE LEDGER →
              </Link>
            </div>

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
                          VIEW PROFILE →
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
                        className="border border-[#D6BEA0] bg-[#FBF5EC] p-2 text-[#8B4A2B] hover:border-[#8B4A2B] disabled:opacity-50"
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
              <p className="mt-1 text-xs text-[#5C554C]">Log out of VettedStack on this device.</p>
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
              <p className="mt-1 text-xs text-[#5C554C]">Permanently remove your profile and saved application data.</p>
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
