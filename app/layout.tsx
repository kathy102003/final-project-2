import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import './relative-fonts.css'
import './auth.css'
import './calibration-enhancements.css'
import './auth-contrast.css'

export const metadata: Metadata = {
  title: 'VettedStack — Find work that fits',
  description: 'A thoughtful, evidence-first way to find roles that fit your skills, values, and work style.',
  generator: 'v0.app',
  icons: { icon: [{ url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' }, { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' }, { url: '/icon.svg', type: 'image/svg+xml' }] },
}

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#FAF7F2', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className="antialiased">{children}{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
