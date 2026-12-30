import { Analytics } from '@vercel/analytics/next'
import Script from 'next/script'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import {
  BACKGROUND_THEME_IDS,
  BACKGROUND_THEME_STORAGE_KEY,
  DEFAULT_BACKGROUND_THEME,
} from '@/lib/background-themes'
import './globals.css'

const backgroundThemeScript = `(function(){try{var theme=localStorage.getItem(${JSON.stringify(
  BACKGROUND_THEME_STORAGE_KEY,
)});if(${JSON.stringify(BACKGROUND_THEME_IDS)}.indexOf(theme)>-1){document.documentElement.setAttribute('data-theme',theme)}}catch(e){}})();`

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
const siteTitle = 'NEXUS — Fictional Cyber Simulation'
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
      data-theme={DEFAULT_BACKGROUND_THEME}
      className={`${geistSans.variable} ${geistMono.variable} dark scroll-smooth`}
      suppressHydrationWarning
    >
      <body className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground antialiased [text-rendering:optimizeLegibility]">
        <Script id="background-theme-init" strategy="beforeInteractive">
          {backgroundThemeScript}
        </Script>
        <a href="#main-content" className="skip-link">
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
