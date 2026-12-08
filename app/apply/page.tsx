import { AppShell } from '@/components/vettedstack/app-shell'
import { ApplyView } from '@/components/vettedstack/apply-view'
import { listUserApplications } from '@/lib/application-studio'
import { getAuthSession } from '@/lib/auth-session'

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ jobId?: string }>
}) {
  const account = await getAuthSession()
  const [{ jobId }, initialApplications] = await Promise.all([
    searchParams,
    account ? listUserApplications(account.id) : Promise.resolve([]),
  ])

  return (
    <AppShell active="/apply">
      <ApplyView
        isSignedIn={Boolean(account)}
        initialJobId={jobId}
        initialApplications={initialApplications}
      />
    </AppShell>
  )
}
