import { redirect } from 'next/navigation'
import { AppShell } from '@/components/vettedstack/app-shell'
import { ApplyView } from '@/components/vettedstack/apply-view'
import { getAuthSession } from '@/lib/auth-session'

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ jobId?: string }> }) {
  const account = await getAuthSession()
  if (!account) redirect('/login?next=%2Fapply')
  const { jobId } = await searchParams
  return <AppShell active="/apply"><ApplyView jobId={jobId} /></AppShell>
}
