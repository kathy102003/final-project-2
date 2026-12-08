import { AppShell } from '@/components/vettedstack/app-shell'
import { SprintView } from '@/components/vettedstack/sprint-view'
import { getAuthSession } from '@/lib/auth-session'

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ jobId?: string }> }) {
  const account = await getAuthSession()
  const { jobId } = await searchParams
  if (!account) {
    return <AppShell active="/sprint"><div className="mx-auto max-w-xl rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-8 text-center"><div className="mx-auto grid size-12 place-items-center rounded-full border border-[#D5DFD1] bg-[#E8EFE7] text-[#4A5D4E]">⌕</div><p className="mt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">Account feature</p><h1 className="mt-2 font-serif text-3xl">Unlock your GitHub Audit</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#786B61]">Create an account to audit public repositories, compare architectural depth with target roles, and save upgrade recommendations.</p><div className="mt-6 flex justify-center gap-3"><a href="/login?next=%2Faudit" className="rounded-lg bg-[#4A5D4E] px-5 py-3 text-sm font-bold text-white">Log in</a><a href="/register" className="rounded-lg border border-[#DED5C8] px-5 py-3 text-sm font-bold text-[#51443E]">Create account</a></div></div></AppShell>
  }
  return <AppShell active="/sprint"><SprintView jobId={jobId ?? 'linear'} /></AppShell>
}
