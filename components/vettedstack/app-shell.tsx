import Link from 'next/link'
import { ArrowUpRight, BadgeCheck, Layers3, LockKeyhole, UserRound } from 'lucide-react'
import { getAuthSession } from '@/lib/auth-session'

const links = [
  { href: '/', number: 'I', label: 'Calibration' },
  { href: '/audit', number: 'II', label: 'GitHub Audit', accountOnly: true },
  { href: '/jobs', number: 'III', label: 'Market Telemetry' },
  { href: '/apply', number: 'IV', label: 'Application Studio', accountOnly: true },
]

export async function AppShell({ children, active }: { children: React.ReactNode; active: string }) {
  const account = await getAuthSession()
  const initials = account?.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return <div className="vetted-shell min-h-screen"><header className="site-header"><div className="site-header-inner">
    <Link href="/" className="brand-lockup" aria-label="VettedStack home"><span className="brand-mark"><Layers3 size={17} /></span><span>vetted<span className="brand-accent">stack</span></span></Link>
    <nav className="primary-nav" aria-label="Main navigation">{links.map((item) => {
      const isActive = active === item.href || (active === '/onboarding' && item.href === '/')
      return <Link key={item.href} href={item.href} aria-current={isActive ? 'page' : undefined} className={`top-nav-link ${isActive ? 'top-nav-link-active' : ''}`}><span>{item.number} ·</span>{item.label}{item.accountOnly && !account && <LockKeyhole size={11} />}</Link>
    })}</nav>
    <Link href="/settings" className="profile-link"><span className="avatar-chip">{account ? initials : <UserRound size={15} aria-label="Guest session" />}</span><span className="profile-label">{account?.name ?? 'Member Account'}</span><ArrowUpRight size={13} /></Link>
  </div><nav className="mobile-nav" aria-label="Main navigation">{links.map((item) => {
    const isActive = active === item.href || (active === '/onboarding' && item.href === '/')
    return <Link key={item.href} href={item.href} className={`top-nav-link ${isActive ? 'top-nav-link-active' : ''}`}><span>{item.number} ·</span>{item.label}{item.accountOnly && !account && <LockKeyhole size={11} />}</Link>
  })}</nav></header><div className="site-content">{children}</div><footer className="site-footer"><span><BadgeCheck size={13} /> Built on evidence, not guesswork</span><span className="footer-separator">·</span><Link href="/">Calibrate your profile</Link><span className="footer-separator">·</span><a href="mailto:hello@vettedstack.example">Questions? Get in touch</a></footer></div>
}
