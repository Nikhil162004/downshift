import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://downshift.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Downshift — find out what your LLM bill should be",
    template: "%s · Downshift",
  },
  description:
    "Free LLM cost calculator: see which cheaper models meet your quality bar, what prompt caching and batch pricing would save, and your total monthly savings. No login.",
  openGraph: {
    type: "website",
    siteName: "Downshift",
    title: "Downshift — find out what your LLM bill should be",
    description:
      "Instant, defensible savings report for your LLM API spend. Built on official pricing, updated December 2026.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Downshift — find out what your LLM bill should be",
    description: "Instant, defensible savings report for your LLM API spend.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0e5a3a",
};

function Mark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="shrink-0">
        <rect x="1" y="1" width="24" height="24" rx="6" fill="#0e5a3a" />
        <path d="M6 8.5h5.2l3.8 5.2 3.8-5.2H21" fill="none" stroke="#f5f2ea" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 17.5h5.2" fill="none" stroke="#149a5c" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M14.5 17.5H20" fill="none" stroke="#f5f2ea" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
      <span className="text-[19px] font-semibold tracking-tight text-ink">Downshift</span>
      <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-[0.14em] text-ink-faint border border-line rounded-full px-2 py-0.5">
        by Meterline
      </span>
    </span>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans text-ink bg-paper">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-ink focus:text-paper focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm"
        >
          Skip to content
        </a>
        <header className="border-b border-line bg-paper/90 backdrop-blur-sm sticky top-0 z-40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between">
            <Link href="/" className="rounded-md" aria-label="Downshift home">
              <Mark />
            </Link>
            <nav className="flex items-center gap-1 sm:gap-2 text-sm" aria-label="Primary">
              <Link
                href="/#method"
                className="hidden md:inline-block px-3 py-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-line/50 transition-colors"
              >
                How the math works
              </Link>
              <Link
                href="/#faq"
                className="hidden md:inline-block px-3 py-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-line/50 transition-colors"
              >
                FAQ
              </Link>
              <Link
                href="/#analyze"
                className="px-4 py-1.5 rounded-lg bg-ink text-paper font-medium hover:bg-brand-deep transition-colors"
              >
                Analyze my spend
              </Link>
            </nav>
          </div>
        </header>

        <main id="main" className="flex-1">
          {children}
        </main>

        <footer className="border-t border-line bg-card">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 flex flex-col sm:flex-row gap-6 sm:items-start sm:justify-between">
            <div className="max-w-md">
              <Mark />
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Downshift is a free LLM cost calculator from Meterline. It uses official list
                prices checked <time dateTime="2026-12-15">15 December 2026</time> — no login, no
                card, no invented savings.
              </p>
            </div>
            <div className="text-sm text-ink-faint sm:text-right">
              <p className="font-medium text-ink-soft">Meterline</p>
              <p className="mt-1">Committed-use LLM capacity at a discount.</p>
              <p className="mt-1">A fictional company for this assignment.</p>
              <p className="mt-3">
                <Link href="/#method" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
                  Pricing sources &amp; method
                </Link>
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
