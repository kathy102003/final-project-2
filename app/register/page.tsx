import Link from 'next/link'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { registerAccount } from '@/app/actions/auth'

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return <main className="auth-page"><section className="auth-card"><Link href="/" className="auth-back"><ArrowLeft size={14} /> Back</Link><div className="eyebrow"><ShieldCheck size={12} /> PRIVATE ACCOUNT</div><h1>Create your account</h1><p>Register to save your calibration and revisit your job matches.</p>{error && <p className="auth-error" role="alert">{error}</p>}<form action={registerAccount} className="auth-form"><label>Name<input name="name" type="text" autoComplete="name" required minLength={2} maxLength={80} placeholder="Your name" /></label><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label><label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={256} placeholder="At least 8 characters" /></label><button className="action-button" type="submit">Create account <ArrowRight size={14} /></button></form><p className="auth-switch">Already have an account? <Link href="/login">Log in</Link></p></section></main>
}
