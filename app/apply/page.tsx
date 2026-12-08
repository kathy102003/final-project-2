import { AppShell } from '@/components/vettedstack/app-shell'
import { ApplyView } from '@/components/vettedstack/apply-view'
import {
  adoptLegacyApplicationsForProfile,
  listUserApplications,
} from '@/lib/application-studio'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { adoptLegacySavedJobsForProfile, listUserSavedJobs } from '@/lib/saved-jobs'

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>
}) {
  const account = await getAuthSession()
  const [{ jobId }, profiles] = await Promise.all([
    searchParams,
    account ? listUserProfiles(account.id) : Promise.resolve([]),
  ])

  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
  const legacyOwner =
    profiles.find((p) => /^Profile I\b/i.test(p.label)) ?? profiles[profiles.length - 1] ?? activeProfile

  if (account && legacyOwner) {
    await Promise.all([
      adoptLegacyApplicationsForProfile(account.id, legacyOwner.id),
      adoptLegacySavedJobsForProfile(account.id, legacyOwner.id),
    ])
  }

  const [initialApplications, initialSavedJobs] = account
    ? await Promise.all([
        listUserApplications(account.id, activeProfile?.id ?? null),
        listUserSavedJobs(account.id, activeProfile?.id ?? null),
      ])
    : [[], []]

  return (
    <AppShell active="/apply">
      <ApplyView
        key={activeProfile?.id ?? 'none'}
        isSignedIn={Boolean(account)}
        initialJobId={jobId}
        initialApplications={initialApplications}
        initialSavedJobs={initialSavedJobs}
        activeProfileAnswers={activeProfile?.answers ?? null}
        activeProfileId={activeProfile?.id ?? null}
        activeProfileLabel={activeProfile?.label ?? null}
      />
    </AppShell>
  )
}
