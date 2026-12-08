import { AppShell } from '@/components/vettedstack/app-shell'
import { CalibrationWorkspace } from '@/components/vettedstack/calibration-workspace'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'

export default async function HomePage() {
  const account = await getAuthSession()
  const profiles = account ? await listUserProfiles(account.id) : []

  return (
    <AppShell active="/">
      <CalibrationWorkspace
        isSignedIn={Boolean(account)}
        initialProfiles={profiles}
      />
    </AppShell>
  )
}
