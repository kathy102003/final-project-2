import { AppShell } from '@/components/vettedstack/app-shell'
import { ApplyView } from '@/components/vettedstack/apply-view'
import { listUserApplications } from '@/lib/application-studio'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { listUserSavedJobs } from '@/lib/saved-jobs'

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>
}) {
  const account = await getAuthSession()
  const [{ jobId }, initialApplications, initialSavedJobs, profiles] = await Promise.all([
    searchParams,
    account ? listUserApplications(account.id) : Promise.resolve([]),
    account ? listUserSavedJobs(account.id) : Promise.resolve([]),
    account ? listUserProfiles(account.id) : Promise.resolve([]),
  ])

  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null

  return (
    <AppShell active="/apply">
      <ApplyView
        isSignedIn={Boolean(account)}
        initialJobId={jobId}
        initialApplications={initialApplications}
        initialSavedJobs={initialSavedJobs}
        activeProfileAnswers={activeProfile?.answers ?? null}
      />
    </AppShell>
  )
}
