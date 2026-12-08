import { AppShell } from '@/components/vettedstack/app-shell'
import { SettingsView } from '@/components/vettedstack/settings-view'
import { getAccountSettings } from '@/lib/account-settings'
import { listUserApplications } from '@/lib/application-studio'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { extractGitHubHandle } from '@/lib/github-handle'

export default async function SettingsPage() {
  const account = await getAuthSession()

  const [profiles, settings] = account
    ? await Promise.all([
        listUserProfiles(account.id),
        getAccountSettings(account.id),
      ])
    : [[], undefined]

  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
  const applications = account
    ? await listUserApplications(account.id, activeProfile?.id ?? null)
    : []
  const mergedSettings = settings
    ? {
        ...settings,
        githubHandle:
          settings.githubHandle ||
          extractGitHubHandle(activeProfile?.answers.githubUsername || ''),
        location: settings.location || activeProfile?.answers.location || '',
      }
    : undefined

  return (
    <AppShell active="/settings">
      <SettingsView
        account={account}
        initialProfiles={profiles}
        initialSettings={mergedSettings}
        savedApplicationsCount={applications.length}
      />
    </AppShell>
  )
}
