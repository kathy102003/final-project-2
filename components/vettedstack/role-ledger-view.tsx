'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Bookmark, ChevronDown, ChevronUp, LoaderCircle, RefreshCw } from 'lucide-react'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { CuratedRole, SavedCalibrationProfile } from '@/lib/role-ledger'

type FilterMode = 'all' | 'high-match' | 'verified' | 'saved'
type SortMode = 'compatibility' | 'lowest-ghost' | 'newest'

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
  const [sortMode, setSortMode] = useState<SortMode>('compatibility')
  const [expandedId, setExpandedId] = useState<string | null>(
    activeProfile?.cachedJobs?.[0]?.id ?? null,
  )
  const [busyProfileAction, setBusyProfileAction] = useState(false)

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

  // Load matching roles on mount or whenever the active profile / guest calibration changes.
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

  async function toggleSavedRole(jobId: string) {
    if (!isSignedIn || !activeProfileId) return
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: activeProfileId, toggleSavedJobId: jobId }),
      })
      const payload = (await response.json()) as { profiles?: SavedCalibrationProfile[] }
      if (response.ok && Array.isArray(payload.profiles)) {
        onProfilesUpdated(payload.profiles)
      }
    } catch {
      // Ignore transient save failures.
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

  const savedSet = new Set(activeProfile?.savedJobIds ?? [])

  const visibleRoles = useMemo(() => {
    let list = [...roles]
    if (filterMode === 'high-match') {
      list = list.filter((role) => role.overallMatch >= 80)
    } else if (filterMode === 'verified') {
      list = list.filter((role) => role.isVerifiedActive)
    } else if (filterMode === 'saved') {
      list = list.filter((role) => savedSet.has(role.id))
    }

    if (sortMode === 'lowest-ghost') {
      list.sort((a, b) => a.ghostProbability - b.ghostProbability || b.overallMatch - a.overallMatch)
    } else if (sortMode === 'newest') {
      list.sort((a, b) => a.posted.localeCompare(b.posted))
    } else {
      list.sort((a, b) => b.overallMatch - a.overallMatch || a.ghostProbability - b.ghostProbability)
    }
    return list
  }, [roles, filterMode, sortMode, savedSet])

  const profileHeadline = activeProfile
    ? activeProfile.label.toUpperCase()
    : `PROFILE I: ${(activeAnswers?.roles?.join(' & ') || 'SOFTWARE ENGINEERING').toUpperCase()}`

  const autoScanLabel = activeProfile
    ? activeProfile.scrapeIntervalHours === 0
      ? 'AUTO-SCAN PAUSED'
      : `AUTO-SCAN EVERY ${activeProfile.scrapeIntervalHours}H`
    : 'LIVE SEARCH SNAPSHOT (CLEARS ON CLOSE)'

  return (
    <main className="mx-auto max-w-6xl pb-14">
      {/* Top Session & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCD4C3] pb-5">
        <div className="flex flex-wrap items-center gap-3">
          {!isSignedIn ? (
            <div className="inline-flex border border-[#DCD4C3] bg-[#FCFBF8]">
              <span className="bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC]">
                GUEST SESSION
              </span>
              <Link
                href="/settings"
                className="px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#5C554C] hover:text-[#181715]"
              >
                MEMBER ACCOUNT
              </Link>
            </div>
          ) : (
            <>
              <div className="inline-flex border border-[#DCD4C3] bg-[#FCFBF8]">
                <span className="bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC]">
                  MEMBER ACCOUNT
                </span>
              </div>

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
          onClick={onEditPreferences}
          className="border border-[#BFA97E] bg-[#FCFBF8] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-[#181715] transition hover:border-[#181715]"
        >
          RESUME / PREFERENCES
        </button>
      </div>

      {/* Status Line & Filter Pills */}
      <div className="border-b border-[#DCD4C3] py-4">
        <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#181715]">
          <span className="inline-block size-1.5 bg-[#A68B5B]" aria-hidden="true" />
          {isSignedIn ? (
            <>
              ACTIVE MEMBER DOSSIER · {autoScanLabel}
              {scrapedAt ? ` · LAST SYNCED ${new Date(scrapedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </>
          ) : (
            <>ACTIVE GUEST DOSSIER · LIVE SEARCH SNAPSHOT (CLEARS ON CLOSE)</>
          )}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`border px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'all'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            ALL ROLES
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('high-match')}
            className={`border px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'high-match'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            HIGH MATCH ≥80%
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('verified')}
            className={`border px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
              filterMode === 'verified'
                ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
            }`}
          >
            VERIFIED ACTIVE ONLY
          </button>
          {isSignedIn && (
            <button
              type="button"
              onClick={() => setFilterMode('saved')}
              className={`border px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition ${
                filterMode === 'saved'
                  ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                  : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#8C7245] hover:text-[#181715]'
              }`}
            >
              SAVED ROLES ({savedSet.size})
            </button>
          )}

          <select
            aria-label="Sort matching roles"
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
            className="border border-[#DCD4C3] bg-[#FCFBF8] px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] outline-none focus:border-[#181715]"
          >
            <option value="compatibility">SORT: COMPATIBILITY</option>
            <option value="lowest-ghost">SORT: LOWEST GHOST RISK</option>
            <option value="newest">SORT: RECENTLY POSTED</option>
          </select>
        </div>
      </div>

      {/* Editorial Ledger Title */}
      <header className="flex flex-col justify-between gap-4 py-8 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            {profileHeadline}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal text-[#181715] sm:text-5xl">
            Curated Role Intelligence Ledger
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-6 text-[#5C554C]">
            Every listing is audited for skill-by-skill resume compatibility, missing technical competencies, and historical ghost-requisition signals before tailoring.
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
        <div className="border border-[#C8BC9F] bg-[#FCFBF8] px-6 py-16 text-center">
          <LoaderCircle size={22} className="mx-auto animate-spin text-[#8C7245]" />
          <p className="mt-3 font-serif text-2xl text-[#181715]">Scanning &amp; auditing live engineering roles…</p>
          <p className="mt-1.5 text-xs text-[#5C554C]">
            Fetching live requisitions via SerpApi and scoring per-skill compatibility and ghost-job signals.
          </p>
        </div>
      )}

      {!loading && !error && visibleRoles.length === 0 && (
        <div className="border border-dashed border-[#C8BC9F] bg-[#FCFBF8] px-6 py-12 text-center">
          <p className="font-serif text-2xl text-[#181715]">No roles match this filter</p>
          <p className="mt-1.5 text-xs text-[#5C554C]">
            Switch back to ALL ROLES or update your calibration preferences to widen the search.
          </p>
        </div>
      )}

      {/* Role Intelligence Cards */}
      <div className="space-y-5">
        {visibleRoles.map((role) => {
          const isExpanded = expandedId === role.id
          const isSaved = savedSet.has(role.id)

          return (
            <article key={role.id} className="border border-[#BFA97E] bg-[#FCFBF8]">
              {/* Card Header (clickable to expand/collapse) */}
              <div className="flex flex-wrap items-start justify-between gap-4 p-6">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : role.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                      {role.company}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.12em] text-[#8C8275]">
                      · {role.location} · {role.posted}
                      {role.salary ? ` · ${role.salary}` : ''}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-serif text-2xl text-[#181715] sm:text-3xl">
                    {role.title}
                  </h2>
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="border border-[#BFA97E] bg-[#F7F4EC] px-4 py-2 text-right">
                    <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
                      COMPATIBILITY
                    </p>
                    <p className="font-serif text-2xl text-[#181715]">{role.overallMatch}%</p>
                  </div>

                  {isSignedIn && (
                    <button
                      type="button"
                      onClick={() => void toggleSavedRole(role.id)}
                      className={`inline-flex items-center gap-1.5 border px-3 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                        isSaved
                          ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                          : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#5C554C] hover:border-[#181715] hover:text-[#181715]'
                      }`}
                    >
                      <Bookmark size={12} />
                      {isSaved ? 'SAVED' : 'SAVE'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : role.id)}
                    aria-expanded={isExpanded}
                    className="border border-[#DCD4C3] bg-[#FCFBF8] p-2.5 text-[#5C554C] hover:border-[#181715] hover:text-[#181715]"
                    aria-label={isExpanded ? 'Collapse role dossier' : 'Expand role dossier'}
                  >
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>
              </div>

              {/* Expanded Role Intelligence Body (matching Screenshots 2-5) */}
              {isExpanded && (
                <div className="border-t border-[#E5DEC9] px-6 pb-6 pt-6">
                  <div className="space-y-6">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        ABOUT THE COMPANY
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[#181715]">{role.aboutCompany}</p>
                    </div>

                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        ROLE MANDATE
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[#181715]">{role.roleMandate}</p>
                    </div>

                    <div className="border-t border-[#E5DEC9] pt-6">
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        PER-SKILL COMPATIBILITY BREAKDOWN
                      </p>
                      <div className="mt-4 space-y-4">
                        {role.skillBreakdown.map((item) => (
                          <div key={item.skill}>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm text-[#181715]">{item.skill}</span>
                              <span className="font-serif text-sm text-[#6B6358]">{item.percent}%</span>
                            </div>
                            <div className="mt-1.5 h-[3px] w-full bg-[#EFECE3]">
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
                      <div className="border-t border-[#E5DEC9] pt-6">
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                          MISSING COMPETENCIES
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {role.missingCompetencies.map((comp) => (
                            <span
                              key={comp}
                              className="border border-[#DCD4C3] bg-[#F4F0E8] px-3 py-1.5 text-xs text-[#181715]"
                            >
                              {comp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="border-t border-[#E5DEC9] pt-6">
                      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                        GHOST JOB &amp; AUTHENTICITY SIGNALS ({role.ghostProbability}% PROBABILITY)
                      </p>
                      <ul className="mt-3 space-y-2 text-sm leading-6 text-[#181715]">
                        {role.ghostSignals.map((signal, idx) => (
                          <li key={idx} className="flex gap-2.5">
                            <span className="text-[#8C7245]">—</span>
                            <span>{signal}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-[#E5DEC9] pt-5">
                      <p className="text-xs text-[#5C554C]">{role.verdictLine}</p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        {role.applyUrl && (
                          <a
                            href={role.applyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#181715] transition hover:border-[#181715]"
                          >
                            VIEW FULL REQUISITION <ArrowUpRight size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTailorResume(role)}
                          className="border border-[#181715] bg-[#181715] px-6 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] transition hover:bg-[#2E2B26]"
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
    </main>
  )
}
