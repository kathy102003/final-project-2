import Link from 'next/link'
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react'
import { loginAccount } from '@/app/actions/auth'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return <main className="auth-page"><section className="auth-card"><Link href="/" className="auth-back"><ArrowLeft size={14} /> Back</Link><div className="eyebrow"><LockKeyhole size={12} /> SECURE ACCOUNT</div><h1>Welcome back</h1><p>Log in to continue with your saved calibration and matches.</p>{error && <p className="auth-error" role="alert">{error}</p>}<form action={loginAccount} className="auth-form"><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label><label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} placeholder="Your password" /></label><button className="action-button" type="submit">Log in <ArrowRight size={14} /></button></form><p className="auth-switch">New to VettedStack? <Link href="/register">Create an account</Link></p></section></main>
}
