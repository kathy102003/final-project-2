import { AppShell } from '@/components/vettedstack/app-shell'
import { LiveJobsView } from '@/components/vettedstack/live-jobs-view'

export default function JobsPage() {
  return <AppShell active="/jobs"><LiveJobsView /></AppShell>
}
