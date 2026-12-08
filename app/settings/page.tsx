import { AppShell } from '@/components/vettedstack/app-shell'
import { SettingsView } from '@/components/vettedstack/settings-view'
import { getAccountSettings } from '@/lib/account-settings'
import { listUserApplications } from '@/lib/application-studio'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'

export default async function SettingsPage() {
  const account = await getAuthSession()

  const [profiles, settings, applications] = account
    ? await Promise.all([
        listUserProfiles(account.id),
        getAccountSettings(account.id),
        listUserApplications(account.id),
      ])
    : [[], undefined, []]

  return (
    <AppShell active="/settings">
      <SettingsView
        account={account}
        initialProfiles={profiles}
        initialSettings={settings}
        savedApplicationsCount={applications.length}
      />
    </AppShell>
  )
}
