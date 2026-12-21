import { Analytics } from '@vercel/analytics/next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

const siteName = 'NEXUS'
const siteTitle = 'NEXUS — Fictional Cyber Range'
const siteDescription =
  'NEXUS is a premium fictional cyber-range for exploring simulated networks, synthetic telemetry, and defensive analysis in a safe, sandboxed environment.'

export const metadata: Metadata = {
  title: {
    default: siteTitle,
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  applicationName: siteName,
  generator: 'v0.app',
  referrer: 'origin-when-cross-origin',
  keywords: [
    'NEXUS',
    'cyber range',
    'cybersecurity training',
    'network simulation',
    'security telemetry',
    'defensive analysis',
    'fictional sandbox',
    'interactive learning',
  ],
  authors: [{ name: 'Ankush Pal' }],
  creator: 'Ankush Pal',
  publisher: siteName,
  category: 'education',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName,
    title: siteTitle,
    description:
      'Explore a cinematic, fictional cyber range with simulated systems, synthetic security events, and guided defensive analysis.',
  },
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description:
      'A premium fictional cyber range for hands-on security learning with simulated networks and synthetic telemetry.',
  },
  appleWebApp: {
    capable: true,
    title: siteName,
    statusBarStyle: 'black-translucent',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'dark',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#070b14' },
    { media: '(prefers-color-scheme: light)', color: '#070b14' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${geistSans.variable} ${geistMono.variable} dark scroll-smooth`}
      suppressHydrationWarning
    >
      <body className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground antialiased selection:bg-cyan-300/20 selection:text-cyan-50 [text-rendering:optimizeLegibility]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:inline-flex focus:items-center focus:rounded-lg focus:border focus:border-cyan-300/40 focus:bg-[#0d1524] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-cyan-50 focus:shadow-[0_10px_30px_rgba(0,0,0,0.35)] focus:outline-none focus:ring-2 focus:ring-cyan-300/60 focus:ring-offset-2 focus:ring-offset-[#070b14]"
        >
          Skip to content
        </a>

        <div id="main-content" tabIndex={-1} className="relative isolate flex min-h-screen flex-col">
          {children}
        </div>

        {process.env.NODE_ENV === 'production' ? <Analytics /> : null}
      </body>
    </html>
  )
}