import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Home, Search } from 'lucide-react';
import { publicTools } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Page Not Found | FileNimble',
  description: 'The requested page could not be found. Browse FileNimble browser-based PDF, image, and data conversion tools.',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  const suggestedTools = publicTools().slice(0, 6);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24 text-center space-y-10">
      <div className="space-y-4">
        <p className="text-sm font-bold uppercase tracking-wider text-primary">404 — Page not found</p>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-text-strong">
          We couldn&apos;t find that converter
        </h1>
        <p className="mx-auto max-w-xl text-sm sm:text-base text-text-muted leading-relaxed">
          The link may be outdated or mistyped. Jump back to the homepage or pick one of our live conversion tools below.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
        >
          <Home size={16} aria-hidden="true" />
          Go to Homepage
        </Link>
        <Link
          href="/tools"
          className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-semibold text-text-strong hover:bg-background-app transition-colors"
        >
          <Search size={16} aria-hidden="true" />
          Browse All Tools
        </Link>
        <Link
          href="/formats"
          className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-semibold text-text-strong hover:bg-background-app transition-colors"
        >
          <Compass size={16} aria-hidden="true" />
          Format Guides
        </Link>
      </div>

      <section aria-labelledby="suggested-tools-heading" className="text-left pt-6 border-t border-border-subtle">
        <h2 id="suggested-tools-heading" className="text-sm font-bold uppercase tracking-wider text-text-muted mb-4">
          Popular Live Tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {suggestedTools.map((tool) => (
            <Link
              key={tool.slug}
              href={`/${tool.slug}`}
              className="group flex items-center justify-between rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm font-semibold text-text-strong hover:border-primary/40 hover:text-primary transition-colors"
            >
              <span>{tool.title}</span>
              <ArrowRight size={14} className="text-text-muted group-hover:text-primary shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
