import Link from 'next/link'
import { BadgeCheck, LockKeyhole, LogOut, Trash2, UserRound } from 'lucide-react'
import { deleteAccount } from '@/app/actions/account'
import { logoutAccount } from '@/app/actions/auth'

type Account = { id: string; name: string; email: string }

export function SettingsView({ account }: { account: Account | null }) {
  if (!account) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-8 sm:p-12">
        <div className="grid size-12 place-items-center rounded-full border border-[#D5DFD1] bg-[#E8EFE7] text-[#4A5D4E]"><LockKeyhole size={20} /></div>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">Your profile</p>
        <h1 className="mt-2 font-serif text-4xl">Save the work you put into your search.</h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-[#786B61]">Create an account to save resumes and preferences, run recurring job searches, keep tailored application documents, and connect GitHub evidence.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/register" className="rounded-lg bg-[#4A5D4E] px-5 py-3 text-sm font-bold text-white">Create an account</Link>
          <Link href="/login?next=%2Fsettings" className="rounded-lg border border-[#DED5C8] bg-[#FFFDF9] px-5 py-3 text-sm font-bold text-[#51443E]">Log in</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#897B70]">Account settings</p>
        <h1 className="mt-2 font-serif text-4xl">Profile &amp; privacy</h1>
      </div>
      <section className="rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-6">
        <div className="flex items-center gap-4">
          <div className="grid size-12 place-items-center rounded-full border border-[#DED5C8] bg-[#EEE6DA] text-[#4A5D4E]"><UserRound size={20} /></div>
          <div><h2 className="font-serif text-xl">{account.name}</h2><p className="mt-1 text-sm text-[#786B61]">{account.email}</p></div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/" className="flex items-center justify-between rounded-xl border border-[#E2D9C8] px-4 py-4 text-sm font-medium"><span>Saved preferences</span><BadgeCheck size={16} /></Link>
          <Link href="/apply" className="flex items-center justify-between rounded-xl border border-[#E2D9C8] px-4 py-4 text-sm font-medium"><span>Saved applications</span><BadgeCheck size={16} /></Link>
        </div>
      </section>
      <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E2D9C8] bg-[#FFFDF9] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-bold">Session</h2><p className="mt-1 text-xs text-[#897B70]">Log out of VettedStack on this device.</p></div>
        <form action={logoutAccount}><button className="inline-flex items-center gap-2 rounded-lg border border-[#DED5C8] px-4 py-2.5 text-xs font-bold"><LogOut size={14} /> Log out</button></form>
      </section>
      <section className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E8C9AD] bg-[#FFFDF9] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-bold text-[#A34F20]">Delete account</h2><p className="mt-1 text-xs text-[#897B70]">Permanently remove your profile and saved application data.</p></div>
        <form action={deleteAccount}><button className="inline-flex items-center gap-2 rounded-lg border border-[#E8C9AD] px-4 py-2.5 text-xs font-bold text-[#A34F20]"><Trash2 size={14} /> Delete account</button></form>
      </section>
    </div>
  )
}
