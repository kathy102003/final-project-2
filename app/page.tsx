import { AppShell } from '@/components/vettedstack/app-shell'
import { CalibrationWorkspace } from '@/components/vettedstack/calibration-workspace'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ newProfile?: string }>
}) {
  const [account, params] = await Promise.all([getAuthSession(), searchParams])
  const profiles = account ? await listUserProfiles(account.id) : []

  return (
    <AppShell active="/">
      <CalibrationWorkspace
        isSignedIn={Boolean(account)}
        initialProfiles={profiles}
        startNewProfile={params.newProfile === '1'}
      />
    </AppShell>
  )
}
