import Link from 'next/link'
import { ArrowUpRight, BadgeCheck, Layers3, LockKeyhole, Plus, UserRound } from 'lucide-react'
import { ProfileSwitcher } from '@/components/vettedstack/profile-switcher'
import { getAuthSession } from '@/lib/auth-session'
import { listUserProfiles } from '@/lib/calibration-profiles'

const links = [
  { href: '/', label: 'Calibration' },
  { href: '/audit', label: 'GitHub Audit', accountOnly: true },
  { href: '/jobs', label: 'Market Telemetry' },
  { href: '/apply', label: 'Application Studio', accountOnly: true },
]

export async function AppShell({ children, active }: { children: React.ReactNode; active: string }) {
  const account = await getAuthSession()
  const switcherProfiles = account
    ? (await listUserProfiles(account.id)).map((p) => ({
        id: p.id,
        label: p.label,
        isActive: p.isActive,
      }))
    : []
  const initials = account?.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return <div className="vetted-shell min-h-screen"><header className="site-header"><div className="site-header-inner">
    <Link href="/" className="brand-lockup" aria-label="VettedStack home"><span className="brand-mark"><Layers3 size={17} /></span><span>vetted<span className="brand-accent">stack</span></span></Link>
    <nav className="primary-nav" aria-label="Main navigation">{links.map((item) => {
      const isActive = active === item.href || (active === '/onboarding' && item.href === '/')
      return <Link key={item.href} href={item.href} aria-current={isActive ? 'page' : undefined} className={`top-nav-link ${isActive ? 'top-nav-link-active' : ''}`}>{item.label}{item.accountOnly && !account && <LockKeyhole size={11} />}</Link>
    })}</nav>
    <div className="flex shrink-0 items-center gap-2">
      {account && <ProfileSwitcher profiles={switcherProfiles} className="hidden md:inline-block" />}
      {account && (
        <Link href="/?newProfile=1" className="nav-new-profile-link">
          <Plus size={12} /> New Profile
        </Link>
      )}
      <Link href="/settings" className="profile-link"><span className="avatar-chip">{account ? initials : <UserRound size={15} aria-label="Guest session" />}</span><span className="profile-label">{account?.name ?? 'Member Account'}</span><ArrowUpRight size={13} /></Link>
    </div>
  </div><nav className="mobile-nav" aria-label="Main navigation">{links.map((item) => {
    const isActive = active === item.href || (active === '/onboarding' && item.href === '/')
    return <Link key={item.href} href={item.href} className={`top-nav-link ${isActive ? 'top-nav-link-active' : ''}`}>{item.label}{item.accountOnly && !account && <LockKeyhole size={11} />}</Link>
  })}{account && switcherProfiles.length > 0 && <ProfileSwitcher profiles={switcherProfiles} className="my-auto h-[28px] max-w-[155px] shrink-0 md:hidden" />}{account && <Link href="/?newProfile=1" className="top-nav-link"><Plus size={11} /> New Profile</Link>}</nav></header><div className="site-content">{children}</div><footer className="site-footer"><span><BadgeCheck size={13} /> Built on evidence, not guesswork</span><span className="footer-separator">·</span><Link href="/">Calibrate your profile</Link><span className="footer-separator">·</span><a href="mailto:hello@vettedstack.example">Questions? Get in touch</a></footer></div>
}
