import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, BadgeCheck, FileText } from 'lucide-react'
import { AppShell } from '@/components/vettedstack/app-shell'
import { ProfileResumeActions } from '@/components/vettedstack/profile-resume-actions'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { extractGitHubHandle } from '@/lib/github-handle'

export default async function SavedProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const account = await getAuthSession()

  if (!account) {
    redirect(`/login?next=${encodeURIComponent(`/settings/profiles/${id}`)}`)
  }

  const profiles = await listUserProfiles(account.id)
  const profile = profiles.find((p) => p.id === id)

  if (!profile) {
    notFound()
  }

  const { answers } = profile
  const githubHandle = extractGitHubHandle(answers.githubUsername)
  const hasResume = Boolean(
    answers.resumeFilename ||
      answers.resumeText?.trim() ||
      answers.experienceSummary?.trim() ||
      (answers.projects && answers.projects.length > 0),
  )

  const cadenceLabel =
    profile.scrapeIntervalHours === 0
      ? 'AUTO-SCAN PAUSED'
      : `AUTO-SCAN EVERY ${profile.scrapeIntervalHours}H`

  const updatedLabel = profile.updatedAt
    ? new Date(profile.updatedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

  return (
    <AppShell active="/settings">
      <main className="mx-auto max-w-4xl space-y-6 pb-14">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#8C7245] hover:text-[#181715]"
          >
            <ArrowLeft size={12} /> BACK TO ACCOUNT
          </Link>
          <Link
            href="/"
            className="border border-[#181715] bg-[#181715] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.15em] text-[#F6F3EC] hover:bg-[#2E2B26]"
          >
            OPEN ROLE LEDGER →
          </Link>
        </div>

        {/* Profile Header Card */}
        <header className="border border-[#BFA97E] bg-[#FCFBF8] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
              SAVED CALIBRATION PROFILE
            </span>
            {profile.isActive && (
              <span className="border border-[#BFA97E] bg-[#F2EDE3] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                ACTIVE
              </span>
            )}
            <span className="border border-[#DCD4C3] bg-[#F7F4EC] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#5C554C]">
              {cadenceLabel}
            </span>
          </div>

          <h1 className="mt-2 font-serif text-3xl text-[#181715] sm:text-4xl">
            {profile.label}
          </h1>

          {updatedLabel && (
            <p className="mt-1.5 text-xs text-[#6B6358]">Last updated {updatedLabel}</p>
          )}
        </header>

        {/* Matching Preferences Section */}
        <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#8C7245]">
            MATCHING PREFERENCES
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#181715]">Calibration Criteria</h2>

          <div className="mt-6 space-y-5 text-xs">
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

              {githubHandle && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8C7245]">
                    GITHUB PROFILE
                  </p>
                  <a
                    href={`https://github.com/${githubHandle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-sm text-[#181715] underline decoration-[#C8BC9F] underline-offset-4 hover:decoration-[#181715]"
                  >
                    github.com/{githubHandle} <ArrowUpRight size={13} />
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

        {/* Attached / Extracted Resume Section */}
        <section className="border border-[#C8BC9F] bg-[#FCFBF8] p-6 sm:p-8">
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
                  <h2 className="mt-1.5 flex items-center gap-2 font-serif text-2xl text-[#181715]">
                    <FileText size={18} className="text-[#8C7245]" />
                    <span>{answers.resumeFilename || 'Parsed Resume'}</span>
                  </h2>
                </div>

                <ProfileResumeActions resumeText={answers.resumeText || ''} />
              </div>

              {answers.experienceSummary && (
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#8C7245]">
                    EXPERIENCE SUMMARY
                  </p>
                  <p className="mt-1.5 text-xs leading-6 text-[#181715]">{answers.experienceSummary}</p>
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
      </main>
    </AppShell>
  )
}
