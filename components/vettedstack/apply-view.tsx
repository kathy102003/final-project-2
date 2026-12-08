'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clipboard,
  Download,
  ExternalLink,
  FileText,
  Info,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'
import type { SavedApplication, TailoredPacket } from '@/lib/application-studio'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { CuratedRole } from '@/lib/role-ledger'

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

export function ApplyView({
  isSignedIn,
  initialJobId,
  initialApplications,
}: {
  isSignedIn: boolean
  initialJobId?: string
  initialApplications: SavedApplication[]
}) {
  const [applications, setApplications] = useState<SavedApplication[]>(initialApplications)
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (initialJobId) {
      const match = initialApplications.find((app) => app.jobId === initialJobId || app.id === initialJobId)
      if (match) return match.id
    }
    return initialApplications[0]?.id ?? null
  })
  const [tailorTarget, setTailorTarget] = useState<TailorTarget | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState('')
  const [activeDocument, setActiveDocument] = useState<'resume' | 'letter'>('resume')
  const [copied, setCopied] = useState<string | null>(null)
  const [copyError, setCopyError] = useState('')
  const [savingEdits, setSavingEdits] = useState(false)
  const [saveNotice, setSaveNotice] = useState('')

  const active = applications.find((app) => app.id === activeId) ?? applications[0] ?? null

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

  function updateActivePacket(updater: (packet: TailoredPacket) => TailoredPacket) {
    if (!active) return
    setSaveNotice('')
    setApplications((current) =>
      current.map((app) =>
        app.id === active.id ? { ...app, packet: updater(app.packet) } : app,
      ),
    )
  }

  async function handleSaveEdits() {
    if (!active || !isSignedIn) return
    setSavingEdits(true)
    setSaveNotice('')
    try {
      const response = await fetch('/api/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: active.id, packet: active.packet }),
      })
      const payload = (await response.json()) as { applications?: SavedApplication[]; error?: string }
      if (!response.ok) throw new Error(payload.error || 'Could not save edits.')
      if (Array.isArray(payload.applications)) setApplications(payload.applications)
      setSaveNotice('Saved')
      window.setTimeout(() => setSaveNotice(''), 2200)
    } catch (caught) {
      setGenerateError(caught instanceof Error ? caught.message : 'Could not save edits.')
    } finally {
      setSavingEdits(false)
    }
  }

  async function handleDelete(id: string) {
    if (!isSignedIn) return
    try {
      const response = await fetch(`/api/applications?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const payload = (await response.json()) as { applications?: SavedApplication[] }
      if (response.ok && Array.isArray(payload.applications)) {
        setApplications(payload.applications)
        if (activeId === id) {
          setActiveId(payload.applications[0]?.id ?? null)
        }
      }
    } catch {
      // Ignore transient delete failures.
    }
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
      <main className="mx-auto max-w-2xl py-8">
        <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-8 text-center sm:p-12">
          <div className="mx-auto grid size-12 place-items-center border border-[#C8BC9F] bg-[#F2EDE3] text-[#8C7245]">
            <FileText size={20} />
          </div>
          <p className="mt-5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            SECTION IV · APPLICATION STUDIO
          </p>
          <h1 className="mt-2 font-serif text-4xl text-[#181715]">No tailored packets saved yet</h1>
          <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-[#5C554C]">
            Open your Curated Role Intelligence Ledger, expand any matched role, and click <strong className="font-medium text-[#181715]">TAILOR RESUME FOR THIS ROLE</strong> to generate and save a role-specific resume and cover letter here.
          </p>
          {generateError && (
            <p role="alert" className="mt-4 border border-[#D6BEA0] bg-[#FBF5EC] px-4 py-3 text-xs text-[#8B4A2B]">
              {generateError}
            </p>
          )}
          <div className="mt-7">
            <Link
              href="/"
              className="inline-flex items-center gap-2 border border-[#181715] bg-[#181715] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
            >
              OPEN ROLE LEDGER →
            </Link>
          </div>
        </section>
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

      {/* Saved Applications Switcher (Member Accounts) */}
      {isSignedIn && applications.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DCD4C3] pb-4">
          <span className="mr-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245]">
            SAVED PACKETS ({applications.length})
          </span>
          {applications.map((item) => {
            const isSelected = item.id === active.id
            return (
              <div
                key={item.id}
                className={`inline-flex items-center border ${
                  isSelected ? 'border-[#181715] bg-[#181715] text-[#F6F3EC]' : 'border-[#DCD4C3] bg-[#FCFBF8] text-[#181715]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="px-3 py-1.5 text-left text-xs"
                >
                  {item.jobTitle} · <span className={isSelected ? 'text-[#D6CBB8]' : 'text-[#8C7245]'}>{item.company}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  aria-label={`Delete saved application for ${item.jobTitle}`}
                  className={`border-l px-2 py-1.5 transition ${
                    isSelected
                      ? 'border-[#3D3933] text-[#D6CBB8] hover:text-white'
                      : 'border-[#DCD4C3] text-[#8C8275] hover:text-[#8B4A2B]'
                  }`}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link href="/" className="mb-3 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245] hover:text-[#181715]">
            <ArrowLeft size={12} /> Back to role ledger
          </Link>
          <div className="eyebrow">SECTION IV · EVIDENCE-LOCKED APPLICATION</div>
          <h1 className="mt-2 font-serif text-4xl text-[#181715]">Application Studio</h1>
          <p className="mt-1.5 text-sm text-[#5C554C]">
            Tailored for <span className="font-medium text-[#181715]">{active.jobTitle}</span> at {active.company}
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
              {savingEdits ? 'SAVING' : saveNotice || 'SAVE EDITS'}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 border border-[#181715] bg-[#181715] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#2E2B26]"
          >
            <Download size={13} /> DOWNLOAD PDF PACKET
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
          </div>

          {activeDocument === 'resume' ? (
            <section className="document-card" role="tabpanel">
              <div className="document-toolbar">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">
                    Tailored resume
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6358]">
                    Grounded in your uploaded profile &amp; resume · Click any line to edit
                  </p>
                </div>
              </div>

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

              <div className="document-footnote">
                <Info size={13} /> Edit any bullet inline. Verified badges indicate where each claim originated.
              </div>
            </section>
          ) : (
            <section className="document-card" role="tabpanel">
              <div className="document-toolbar">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#181715]">
                    Cover letter
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#6B6358]">
                    Role-specific draft · Edit any paragraph inline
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
              {['Tailored resume', 'Cover letter', 'Screening answers', 'Evidence-grounded'].map((item) => (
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
              Grounded in your profile. Edit and copy before submitting.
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
              <Download size={13} /> DOWNLOAD PDF PACKET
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
              GitHub Audit →
            </span>
          </Link>
        </aside>
      </div>
    </div>
  )
}
