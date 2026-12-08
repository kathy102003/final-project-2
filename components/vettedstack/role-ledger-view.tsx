'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronUp, LoaderCircle, RefreshCw, SlidersHorizontal, X } from 'lucide-react'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { CuratedRole, SavedCalibrationProfile } from '@/lib/role-ledger'

type FilterMode = 'all' | 'active' | 'expiring'

function isExpiringRole(role: CuratedRole) {
  if (typeof role.isAboutToExpire === 'boolean') return role.isAboutToExpire
  return /(\b(1[4-9]|[2-9]\d|\d{3})\+?\s*day|\bmonth)/i.test(role.posted) || role.ghostProbability >= 45
}

function CompanyLogo({ company, logo }: { company: string; logo?: string | null }) {
  const [failed, setFailed] = useState(false)
  const initial = (company || 'C').trim().slice(0, 1).toUpperCase()

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={`${company} logo`}
        onError={() => setFailed(true)}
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

export function RoleLedgerView({
  isSignedIn,
  profiles,
  activeProfile,
  guestProfile,
  onEditPreferences,
  onNewProfile,
  onProfilesUpdated,
}: {
  isSignedIn: boolean
  profiles: SavedCalibrationProfile[]
  activeProfile: SavedCalibrationProfile | null
  guestProfile: OnboardingAnswers | null
  onEditPreferences: () => void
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
  const [expandedId, setExpandedId] = useState<string | null>(
    activeProfile?.cachedJobs?.[0]?.id ?? null,
  )
  const [busyProfileAction, setBusyProfileAction] = useState(false)
  const [showPrefsSidebar, setShowPrefsSidebar] = useState(false)

  async function runMatchFetch(forceRefresh = false) {
    if (!activeAnswers) return
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/match-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeAnswers,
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
      setExpandedId(nextRoles[0]?.id ?? null)

      if (isSignedIn && activeProfileId) {
        onProfilesUpdated(
          profiles.map((p) =>
            p.id === activeProfileId
              ? { ...p, cachedJobs: nextRoles, lastScrapedAt: payload.scrapedAt ?? new Date().toISOString() }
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
    const cached = activeProfile?.cachedJobs ?? []
    if (isSignedIn && activeProfile && cached.length > 0) {
      const intervalMs = activeProfile.scrapeIntervalHours * 60 * 60 * 1000
      const lastMs = activeProfile.lastScrapedAt ? new Date(activeProfile.lastScrapedAt).getTime() : 0
      const isFresh = activeProfile.scrapeIntervalHours === 0 || (lastMs > 0 && Date.now() - lastMs < intervalMs)
      if (isFresh) {
        setRoles(cached)
        setScrapedAt(activeProfile.lastScrapedAt)
        setExpandedId(cached[0]?.id ?? null)
        return
      }
    }
    void runMatchFetch(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfileId, guestProfile])

  async function handleSwitchProfile(nextId: string) {
    if (nextId === '__new__') {
      onNewProfile()
      return
    }
    if (!isSignedIn || nextId === activeProfileId) return
    setBusyProfileAction(true)
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: nextId, isActive: true }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) {
        onProfilesUpdated(payload.profiles)
      }
    } finally {
      setBusyProfileAction(false)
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

  const profileHeadline = activeProfile
    ? activeProfile.label.toUpperCase()
    : `PROFILE I: ${(activeAnswers?.roles?.join(' & ') || 'SOFTWARE ENGINEERING').toUpperCase()}`

  const autoScanLabel = activeProfile
    ? activeProfile.scrapeIntervalHours === 0
      ? 'AUTO-SCAN PAUSED'
      : `AUTO-SCAN EVERY ${activeProfile.scrapeIntervalHours}H`
    : 'LIVE SEARCH SNAPSHOT (CLEARS ON CLOSE)'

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
              <select
                aria-label="Switch saved calibration profile"
                disabled={busyProfileAction}
                value={activeProfileId || ''}
                onChange={(event) => void handleSwitchProfile(event.target.value)}
                className="border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#181715] outline-none focus:border-[#181715]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="__new__">+ NEW RESUME / PROFILE</option>
              </select>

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

        <button
          type="button"
          onClick={() => setShowPrefsSidebar(true)}
          className="inline-flex items-center gap-1.5 border border-[#BFA97E] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] transition hover:border-[#181715]"
        >
          <SlidersHorizontal size={12} className="text-[#8C7245]" />
          RESUME / PREFERENCES
        </button>
      </div>

      {/* Status Line & 3 Filter Buttons */}
      <div className="border-b border-[#DCD4C3] py-3.5">
        <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#181715]">
          <span className="inline-block size-1.5 bg-[#A68B5B]" aria-hidden="true" />
          {isSignedIn ? (
            <>
              ACTIVE MEMBER DOSSIER · {autoScanLabel} · RANKED BY COMPATIBILITY
              {scrapedAt ? ` · LAST SYNCED ${new Date(scrapedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </>
          ) : (
            <>ACTIVE GUEST DOSSIER · LIVE SEARCH SNAPSHOT (CLEARS ON CLOSE) · RANKED BY COMPATIBILITY</>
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
          <p className="mt-1.5 max-w-2xl text-xs leading-6 text-[#5C554C]">
            Ranked highest-to-lowest by resume compatibility, missing technical competencies, and requisition freshness before tailoring.
          </p>
        </div>
        <p className="shrink-0 text-[10px] font-medium uppercase tracking-[0.16em] text-[#6B6358]">
          SHOWING {visibleRoles.length} OF {roles.length} ROLES
        </p>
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
            Fetching live requisitions via SerpApi and ranking per-skill compatibility.
          </p>
        </div>
      )}

      {!loading && !error && visibleRoles.length === 0 && (
        <div className="border border-dashed border-[#C8BC9F] bg-[#FCFBF8] px-6 py-12 text-center">
          <p className="font-serif text-xl text-[#181715]">No roles match this filter</p>
          <p className="mt-1.5 text-xs text-[#5C554C]">
            Switch back to ALL ROLES or open RESUME / PREFERENCES to review your search filters.
          </p>
        </div>
      )}

      {/* Role Intelligence Cards */}
      <div className="space-y-4">
        {visibleRoles.map((role) => {
          const isExpanded = expandedId === role.id
          const expiring = isExpiringRole(role)

          return (
            <article key={role.id} className="border border-[#BFA97E] bg-[#FCFBF8]">
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 p-5">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : role.id)}
                  className="flex min-w-0 flex-1 items-start gap-3.5 text-left"
                >
                  <CompanyLogo company={role.company} logo={role.logo} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                        {role.company}
                      </span>
                      <span className="text-[10px] text-[#6B6358]">
                        · {role.location} · {role.posted}
                        {role.salary ? ` · ${role.salary}` : ''}
                      </span>
                    </div>
                    <h2 className="mt-1 font-serif text-lg text-[#181715] sm:text-xl">
                      {role.title}
                    </h2>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  {expiring && (
                    <span className="border border-[#D6BEA0] bg-[#FBF5EC] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.12em] text-[#8B4A2B]">
                      ABOUT TO EXPIRE
                    </span>
                  )}

                  <div className="border border-[#BFA97E] bg-[#F7F4EC] px-3.5 py-1.5 text-right">
                    <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                      COMPATIBILITY
                    </p>
                    <p className="font-serif text-lg text-[#181715]">{role.overallMatch}% MATCH</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : role.id)}
                    aria-expanded={isExpanded}
                    className="border border-[#DCD4C3] bg-[#FCFBF8] p-2 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                    aria-label={isExpanded ? 'Collapse role dossier' : 'Expand role dossier'}
                  >
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>
              </div>

              {/* Expanded Role Intelligence Body */}
              {isExpanded && (
                <div className="border-t border-[#E5DEC9] px-5 pb-5 pt-5">
                  <div className="space-y-5">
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

                    <div className="border-t border-[#E5DEC9] pt-5">
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        PER-SKILL COMPATIBILITY BREAKDOWN
                      </p>
                      <div className="mt-3.5 space-y-3">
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

                    {role.missingCompetencies.length > 0 && (
                      <div className="border-t border-[#E5DEC9] pt-5">
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                          MISSING COMPETENCIES
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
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

                    <div className="border-t border-[#E5DEC9] pt-5">
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        GHOST JOB &amp; AUTHENTICITY SIGNALS ({role.ghostProbability}% PROBABILITY)
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-5 text-[#181715]">
                        {role.ghostSignals.map((signal, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="text-[#8C7245]">—</span>
                            <span>{signal}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-[#E5DEC9] pt-4">
                      <p className="text-[11px] text-[#5C554C]">{role.verdictLine}</p>
                      <div className="mt-3.5 flex flex-wrap gap-2.5">
                        {role.applyUrl && (
                          <a
                            href={role.applyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] transition hover:border-[#181715]"
                          >
                            VIEW FULL REQUISITION <ArrowUpRight size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTailorResume(role)}
                          className="border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] transition hover:bg-[#2E2B26]"
                        >
                          TAILOR RESUME FOR THIS ROLE
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>

      {/* Slide-over Preferences Sidebar Drawer */}
      {showPrefsSidebar && activeAnswers && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="prefs-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-[#181715]/35 backdrop-blur-[1px]"
          onClick={() => setShowPrefsSidebar(false)}
        >
          <aside
            onClick={(event) => event.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-[#BFA97E] bg-[#FCFBF8] p-6"
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                    ACTIVE MATCHING CRITERIA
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

              <div className="space-y-4 text-xs">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                    ACTIVE PROFILE &amp; RESUME
                  </p>
                  <p className="mt-1 font-medium text-[#181715]">{profileHeadline}</p>
                  <p className="mt-0.5 text-[#5C554C]">
                    {activeAnswers.resumeFilename
                      ? `Uploaded resume: ${activeAnswers.resumeFilename}`
                      : 'Manual calibration profile (no resume uploaded)'}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                    TARGET ROLES
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {activeAnswers.roles.length > 0 ? activeAnswers.roles.map((r) => (
                      <span key={r} className="border border-[#C8BC9F] bg-[#F2EDE3] px-2.5 py-1 text-[11px] text-[#181715]">
                        {r}
                      </span>
                    )) : <span className="text-[#5C554C]">Any software engineering role</span>}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                    TECHNICAL SKILLS USED FOR MATCHING
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {activeAnswers.loves.length > 0 ? activeAnswers.loves.map((s) => (
                      <span key={s} className="border border-[#DCD4C3] bg-[#FCFBF8] px-2.5 py-1 text-[11px] text-[#181715]">
                        {s}
                      </span>
                    )) : <span className="text-[#5C554C]">No skills selected</span>}
                  </div>
                </div>

                {activeAnswers.dislikes.length > 0 && (
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8B4A2B]">
                      HARD EXCLUSIONS
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {activeAnswers.dislikes.map((d) => (
                        <span key={d} className="border border-[#D6BEA0] bg-[#FBF5EC] px-2.5 py-1 text-[11px] text-[#8B4A2B]">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 border-t border-[#E5DEC9] pt-4">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      WORK ARRANGEMENT
                    </p>
                    <p className="mt-1 text-[#181715]">{activeAnswers.workStyle || 'Remote'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      COMPANY SIZE
                    </p>
                    <p className="mt-1 text-[#181715]">{activeAnswers.companySize || 'Mid-size'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      EMPLOYMENT TYPE
                    </p>
                    <p className="mt-1 text-[#181715]">
                      {activeAnswers.employmentTypes?.join(', ') || 'Full-time'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      SALARY FLOOR
                    </p>
                    <p className="mt-1 text-[#181715]">
                      ${Number(activeAnswers.salaryFloor ?? 70000).toLocaleString('en-US')}/yr
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      LOCATION
                    </p>
                    <p className="mt-1 text-[#181715]">{activeAnswers.location || 'United States'}</p>
                  </div>
                  {activeAnswers.githubUsername && (
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                        GITHUB HANDLE
                      </p>
                      <p className="mt-1 text-[#181715]">@{activeAnswers.githubUsername}</p>
                    </div>
                  )}
                </div>

                {activeAnswers.education && (
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      EDUCATION
                    </p>
                    <p className="mt-1 text-[#181715]">{activeAnswers.education}</p>
                  </div>
                )}

                {isSignedIn && activeProfile && (
                  <div className="border-t border-[#E5DEC9] pt-4">
                    <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                      AUTOMATED SCAN CADENCE
                    </p>
                    <p className="mt-1 text-[#181715]">
                      {activeProfile.scrapeIntervalHours === 0
                        ? 'Paused (manual scans only)'
                        : `Every ${activeProfile.scrapeIntervalHours} hours`}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#E5DEC9] pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowPrefsSidebar(false)
                  onEditPreferences()
                }}
                className="flex-1 border border-[#181715] bg-[#181715] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26]"
              >
                EDIT CALIBRATION
              </button>
              <button
                type="button"
                onClick={() => setShowPrefsSidebar(false)}
                className="border border-[#C8BC9F] bg-[#FCFBF8] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#181715] hover:border-[#181715]"
              >
                CLOSE
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}
