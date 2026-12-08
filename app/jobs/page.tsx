import { AppShell } from '@/components/vettedstack/app-shell'
import { MarketTelemetryView } from '@/components/vettedstack/market-telemetry-view'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'
import { getOnboardingProfile } from '@/lib/onboarding-profile'

export default async function JobsPage() {
  const account = await getAuthSession()
  const [profiles, legacyProfile] = await Promise.all([
    account ? listUserProfiles(account.id) : Promise.resolve([]),
    account ? getOnboardingProfile() : Promise.resolve(null),
  ])
  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
  const initialRoles = activeProfile?.answers.roles ?? legacyProfile?.roles ?? []

  return (
    <AppShell active="/jobs">
      <MarketTelemetryView
        key={activeProfile?.id ?? 'none'}
        isSignedIn={Boolean(account)}
        initialRoles={initialRoles}
      />
    </AppShell>
  )
}
