import type { Metadata } from 'next'
import dynamic from 'next/dynamic'
import BootLoader from '@/components/boot-loader'
import BinaryRain from '@/components/binary-rain'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nexus.local'

export const metadata: Metadata = {
  title: 'Fictional Cyber Simulation',
  description:
    'Enter the NEXUS fictional cyber simulation. Explore simulated networks, inspect synthetic telemetry, and practice defensive analysis in a safe, sandboxed environment.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'NEXUS — Fictional Cyber Simulation',
    description:
      'A premium fictional cyber simulation for exploring simulated systems, synthetic security events, and guided defensive analysis.',
    url: '/',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NEXUS — Fictional Cyber Simulation',
    description:
      'Explore simulated networks, synthetic telemetry, and defensive analysis in a safe, fictional cyber simulation.',
  },
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'NEXUS',
      url: siteUrl,
      description:
        'A fictional cyber-range learning platform for safe, hands-on cybersecurity exploration.',
      inLanguage: 'en',
    },
    {
      '@type': 'WebApplication',
      name: 'NEXUS — Fictional Cyber Simulation',
      url: siteUrl,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      description:
        'An interactive fictional cyber range with simulated networks, synthetic security events, and guided defensive analysis.',
      isAccessibleForFree: true,
      creator: {
        '@type': 'Person',
        name: 'Ankush Pal',
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Simulated network map',
        'Synthetic security event logs',
        'Mock traffic analysis',
        'Guided encoding and cipher puzzles',
        'Sandboxed fictional scenarios',
      ],
    },
  ],
}

function DashboardLoading() {
  return (
    <div className="app-shell" aria-busy="true" aria-live="polite" role="status">
      <div className="ambient-field" aria-hidden="true">
        <BinaryRain />
        <span className="ambient-dots" />
        <span className="ambient-scan" />
      </div>
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_35%,rgba(34,211,238,0.14),transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent"
        />

        <div className="relative w-full max-w-md rounded-2xl border border-cyan-300/15 bg-[#0d1524]/85 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
          />

          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.07] shadow-[0_0_30px_rgba(103,232,249,0.12)]">
            <div className="relative h-5 w-5">
              <span className="absolute inset-0 rounded-full border border-cyan-300/40" />
              <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.9)]" />
            </div>
          </div>

          <p className="font-mono text-[10px] font-medium tracking-[0.28em] text-cyan-300/80 uppercase">
            Initializing NEXUS
          </p>

          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-slate-50 sm:text-3xl">
            Loading Fictional Cyber Simulation
          </h1>

          <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-slate-400">
            Preparing simulated systems, synthetic telemetry, and sandboxed training modules.
          </p>

          <div className="mx-auto mt-7 h-1 w-full max-w-[220px] overflow-hidden rounded-full bg-slate-800/90">
            <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-cyan-400/20 via-cyan-300 to-cyan-400/20 shadow-[0_0_18px_rgba(103,232,249,0.45)]" />
          </div>

          <div className="mt-6 flex items-center justify-center gap-3 font-mono text-[9px] tracking-[0.16em] text-slate-500 uppercase">
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
              Sandbox Ready
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-slate-700" />
            <span>Fictional Environment</span>
          </div>

          <span className="sr-only">Loading dashboard content.</span>
        </div>
      </div>
    </div>
  )
}

const NexusDashboard = dynamic(() => import('@/components/nexus-dashboard'), {
  loading: () => <DashboardLoading />,
})

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <BootLoader />
      <NexusDashboard />
    </>
  )
}
