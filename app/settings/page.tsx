import { AppShell } from '@/components/vettedstack/app-shell'
import { SettingsView } from '@/components/vettedstack/settings-view'
import { getAuthSession } from '@/lib/auth-session'

export default async function SettingsPage() {
  const account = await getAuthSession()
  return <AppShell active="/settings"><SettingsView account={account} /></AppShell>
}
