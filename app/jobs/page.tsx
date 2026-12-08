import { AppShell } from '@/components/vettedstack/app-shell'
import { MarketTelemetryView } from '@/components/vettedstack/market-telemetry-view'
import { getAuthSession } from '@/lib/auth-session'
import { getOnboardingProfile } from '@/lib/onboarding-profile'

export default async function JobsPage() {
  const [account, profile] = await Promise.all([
    getAuthSession(),
    getOnboardingProfile(),
  ])

  return (
    <AppShell active="/jobs">
      <MarketTelemetryView
        isSignedIn={Boolean(account)}
        initialRoles={profile?.roles ?? []}
      />
    </AppShell>
  )
}
