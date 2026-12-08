'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { LoaderCircle, LockKeyhole, RefreshCw, X } from 'lucide-react'
import type { MarketTelemetryPayload, RoleTrackTelemetry } from '@/lib/market-telemetry'

export function MarketTelemetryView({
  isSignedIn,
  initialRoles = [],
}: {
  isSignedIn: boolean
  initialRoles?: string[]
}) {
  const [mode, setMode] = useState<'market' | 'personalized'>('market')
  const [selectedTrackKey, setSelectedTrackKey] = useState<string>('overall')
  const [data, setData] = useState<MarketTelemetryPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [showAuthModal, setShowAuthModal] = useState(false)

  async function fetchTelemetry(targetMode: 'market' | 'personalized', forceRefresh = false) {
    if (forceRefresh) setRefreshing(true)
    else setLoading(true)
    setError('')

    try {
      const url = `/api/market-telemetry?mode=${targetMode}${forceRefresh ? '&refresh=true' : ''}`
      const response = await fetch(url, { cache: 'no-store' })
      const payload = (await response.json()) as MarketTelemetryPayload & { error?: string }
      if (response.status === 401) {
        setShowAuthModal(true)
        setMode('market')
        return
      }
      if (!response.ok) {
        throw new Error(payload.error || 'Could not load Market Telemetry.')
      }
      setData(payload)
      setSelectedTrackKey('overall')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load Market Telemetry.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void fetchTelemetry(mode)
  }, [mode])

  function handleModeSwitch(nextMode: 'market' | 'personalized') {
    if (nextMode === 'personalized' && !isSignedIn) {
      setShowAuthModal(true)
      return
    }
    if (nextMode !== mode) {
      setMode(nextMode)
    }
  }

  const activeTrack: RoleTrackTelemetry | null = data
    ? (selectedTrackKey === 'overall'
        ? data.overall
        : data.roles.find((role) => role.key === selectedTrackKey) || data.overall)
    : null

  return (
    <main className="mx-auto max-w-6xl pb-14">
      {/* Header & Mode Toggle */}
      <header className="flex flex-col justify-between gap-5 pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">SECTION III · LIVE MARKET BENCHMARKS</p>
          <h1 className="mt-2 font-serif text-3xl text-[#181715] sm:text-4xl">
            Macro Technical Demand Telemetry
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5C554C]">
            Quantitative synthesis of language requirements, infrastructure primitives, and ghost-listing concentration across active scraped engineering requisitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <div className="inline-flex border border-[#DCD4C3] bg-[#FCFBF8]">
            <button
              type="button"
              onClick={() => handleModeSwitch('market')}
              className={`px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] transition ${
                mode === 'market'
                  ? 'bg-[#A68B5B] text-[#FCFBF8]'
                  : 'bg-transparent text-[#5C554C] hover:text-[#181715]'
              }`}
            >
              MARKET
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('personalized')}
              className={`inline-flex items-center gap-1.5 border-l border-[#DCD4C3] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] transition ${
                mode === 'personalized'
                  ? 'bg-[#A68B5B] text-[#FCFBF8]'
                  : 'bg-transparent text-[#5C554C] hover:text-[#181715]'
              }`}
            >
              {!isSignedIn && <LockKeyhole size={11} />}
              PERSONALIZED
            </button>
          </div>

          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void fetchTelemetry(mode, true)}
            title="Refresh live SerpApi telemetry"
            className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3.5 py-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] transition hover:border-[#181715] disabled:opacity-50"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'SYNCING' : 'REFRESH'}
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="mb-6 border border-[#D6BEA0] bg-[#FBF5EC] px-5 py-4 text-xs text-[#8B4A2B]">
          {error}
        </p>
      )}

      {loading && !data && (
        <div className="border border-[#C8BC9F] bg-[#FCFBF8] px-6 py-16 text-center">
          <LoaderCircle size={22} className="mx-auto animate-spin text-[#8C7245]" />
          <p className="mt-3 font-serif text-2xl text-[#181715]">Aggregating live engineering requisitions…</p>
          <p className="mt-1.5 text-xs text-[#5C554C]">
            Scanning current Google Jobs tech tracks via SerpApi and computing skill &amp; ghost-job telemetry.
          </p>
        </div>
      )}

      {data && activeTrack && (
        <div className="space-y-6">
          {/* 4-Column KPI Strip */}
          <section className="grid grid-cols-2 divide-y divide-[#E5DEC9] border border-[#DCD4C3] bg-[#FCFBF8] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-5 sm:p-6">
              <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                ROLES ANALYZED
              </p>
              <p className="mt-2 font-serif text-3xl text-[#181715]">{activeTrack.count}</p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                AVG GHOST RATE
              </p>
              <p className="mt-2 font-serif text-3xl text-[#181715]">{activeTrack.avgGhostRate}%</p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                MEDIAN MATCH
              </p>
              {activeTrack.medianMatch !== null ? (
                <p className="mt-2 font-serif text-3xl text-[#181715]">{activeTrack.medianMatch}%</p>
              ) : (
                <div className="mt-2">
                  <p className="font-serif text-3xl text-[#181715]">—</p>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('personalized')}
                    className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-[#8C7245] hover:underline"
                  >
                    {isSignedIn ? 'Switch to Personalized' : 'Sign in for match'}
                  </button>
                </div>
              )}
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                SCRAPE WINDOW
              </p>
              <p className="mt-2 font-serif text-3xl text-[#181715]">{data.windowLabel}</p>
            </div>
          </section>

          {/* Clickable In-Demand Tech Roles Breakdown */}
          {data.roles.length > 0 && (
            <section className="border border-[#DCD4C3] bg-[#FCFBF8] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
                  MOST IN-DEMAND TECH ROLES · CLICK ANY ROLE TO FILTER SKILL DEMAND
                </p>
                {mode === 'personalized' && initialRoles.length > 0 && (
                  <span className="text-[10px] uppercase tracking-[0.12em] text-[#6B6358]">
                    CALIBRATED FOR: {initialRoles.join(' · ')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTrackKey('overall')}
                  className={`border px-3.5 py-2 text-left transition ${
                    selectedTrackKey === 'overall'
                      ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                      : 'border-[#DCD4C3] bg-[#F7F4EC] text-[#181715] hover:border-[#8C7245]'
                  }`}
                >
                  <span className="block text-[10px] font-medium uppercase tracking-[0.14em]">
                    ALL TECH ROLES
                  </span>
                  <span
                    className={`mt-0.5 block text-[11px] ${
                      selectedTrackKey === 'overall' ? 'text-[#D6CBB8]' : 'text-[#6B6358]'
                    }`}
                  >
                    {data.totalRoles} roles · 100%
                  </span>
                </button>

                {data.roles.map((role) => {
                  const isActive = selectedTrackKey === role.key
                  return (
                    <button
                      key={role.key}
                      type="button"
                      onClick={() => setSelectedTrackKey(role.key)}
                      className={`border px-3.5 py-2 text-left transition ${
                        isActive
                          ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]'
                          : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#181715] hover:border-[#8C7245]'
                      }`}
                    >
                      <span className="block text-[10px] font-medium uppercase tracking-[0.12em]">
                        {role.label}
                      </span>
                      <span
                        className={`mt-0.5 block text-[11px] ${
                          isActive ? 'text-[#D6CBB8]' : 'text-[#6B6358]'
                        }`}
                      >
                        {role.count} roles · {role.sharePercent}% share
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Key Market Synthesis Frame */}
          <section className="border border-[#BFA97E] bg-[#FCFBF8] p-6">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              {mode === 'personalized' ? 'PERSONALIZED MARKET SYNTHESIS' : 'KEY MARKET SYNTHESIS'}
            </p>
            <p className="mt-2 font-serif text-lg leading-relaxed text-[#181715] sm:text-xl">
              {activeTrack.synthesis}
            </p>
          </section>

          {/* 2-Column Technical Demand Grid */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Primary Languages & Runtimes */}
            <div className="border border-[#DCD4C3] bg-[#FCFBF8] p-6">
              <h2 className="font-serif text-2xl text-[#181715]">Primary Languages &amp; Runtimes</h2>
              <div className="mt-5 space-y-5">
                {activeTrack.languages.map((skill) => (
                  <div key={skill.name}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#181715]">{skill.name}</span>
                        {typeof skill.matchedByUser === 'boolean' && (
                          <span
                            className={`border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${
                              skill.matchedByUser
                                ? 'border-[#BFA97E] bg-[#F2EDE3] text-[#181715]'
                                : 'border-[#D6BEA0] bg-[#FBF5EC] text-[#8B4A2B]'
                            }`}
                          >
                            {skill.matchedByUser ? 'IN YOUR STACK' : 'SKILL GAP'}
                          </span>
                        )}
                      </div>
                      <span className="font-serif text-xs uppercase tracking-[0.1em] text-[#8C7245]">
                        {skill.percent}% OF ROLES
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] w-full bg-[#E8E2D6]">
                      <div
                        className="h-full bg-[#181715]"
                        style={{ width: `${Math.max(2, Math.min(100, skill.percent))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-[#6B6358]">
                      {skill.subtitle} · Present in {skill.count} of {skill.total} requisitions
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Infrastructure & Architecture Demand */}
            <div className="border border-[#DCD4C3] bg-[#FCFBF8] p-6">
              <h2 className="font-serif text-2xl text-[#181715]">Infrastructure &amp; Architecture Demand</h2>
              <div className="mt-5 space-y-5">
                {activeTrack.infrastructure.map((skill) => (
                  <div key={skill.name}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#181715]">{skill.name}</span>
                        {typeof skill.matchedByUser === 'boolean' && (
                          <span
                            className={`border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${
                              skill.matchedByUser
                                ? 'border-[#BFA97E] bg-[#F2EDE3] text-[#181715]'
                                : 'border-[#D6BEA0] bg-[#FBF5EC] text-[#8B4A2B]'
                            }`}
                          >
                            {skill.matchedByUser ? 'IN YOUR STACK' : 'SKILL GAP'}
                          </span>
                        )}
                      </div>
                      <span className="font-serif text-xs uppercase tracking-[0.1em] text-[#8C7245]">
                        {skill.percent}% OF ROLES
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] w-full bg-[#E8E2D6]">
                      <div
                        className="h-full bg-[#A68B5B]"
                        style={{ width: `${Math.max(2, Math.min(100, skill.percent))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-[#6B6358]">
                      {skill.subtitle} · Present in {skill.count} of {skill.total} requisitions
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Ghost Job Concentration by Organization Tier */}
          {activeTrack.ghostByTier.length > 0 && (
            <section className="border border-[#DCD4C3] bg-[#FCFBF8] p-6">
              <h2 className="font-serif text-2xl text-[#181715]">
                Ghost Job Concentration by Organization Tier
              </h2>
              <div className="mt-5 space-y-5">
                {activeTrack.ghostByTier.map((tier) => (
                  <div key={tier.tier}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-[#181715]">{tier.tier}</span>
                      <span className="font-serif text-xs uppercase tracking-[0.1em] text-[#8B4A2B]">
                        {tier.ghostProbability}% GHOST PROBABILITY
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] w-full bg-[#E8E2D6]">
                      <div
                        className="h-full bg-[#9E5A40]"
                        style={{ width: `${Math.max(3, Math.min(100, tier.ghostProbability))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-[#6B6358]">
                      {tier.subtitle} · {tier.count} listings observed
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <p className="text-center text-[11px] uppercase tracking-[0.14em] text-[#7A7165]">
            Google Jobs via SerpApi · Snapshot updated {new Date(data.scrapedAt).toLocaleString()}
            {data.cached ? ' · Cached 24h window' : ''}
          </p>
        </div>
      )}

      {/* Guest Unlock Modal for Personalized Telemetry */}
      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="personalized-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/45 p-4 backdrop-blur-[2px]"
        >
          <section className="relative w-full max-w-lg border border-[#BFA97E] bg-[#FCFBF8] p-8 text-center">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Close dialog"
              className="absolute right-4 top-4 p-1.5 text-[#6B6358] hover:text-[#181715]"
            >
              <X size={16} />
            </button>
            <div className="mx-auto grid size-11 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
              <LockKeyhole size={18} />
            </div>
            <p className="mt-5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              ACCOUNT FEATURE · PERSONALIZED TELEMETRY
            </p>
            <h2 id="personalized-modal-title" className="mt-2 font-serif text-3xl text-[#181715]">
              Unlock Personalized Market Telemetry.
            </h2>
            <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-[#5C554C]">
              Sign in or create a member account to benchmark your saved resume stack against live roles in your target track, highlight your skill gaps, and run automated 24h / 48h / 72h scans.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/login?next=%2Fjobs"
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
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="border border-transparent px-4 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B6358] hover:text-[#181715]"
              >
                CLOSE
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
