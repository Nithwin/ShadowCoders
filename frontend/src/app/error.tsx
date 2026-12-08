'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, Home, RefreshCw } from 'lucide-react';

/**
 * Global App Router error boundary with a premium fallback, recovery action,
 * and development-only error details.
 *
 * @param props - Component props.
 * @param props.error - The caught error; `digest` identifies it in server logs.
 * @param props.reset - Re-renders the failed segment.
 * @returns The error screen.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global error boundary caught:', error);
  }, [error]);

  return (
    <main className="admin-theme flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="animate-scale-in relative w-full max-w-lg overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-[0_12px_40px_rgba(27,36,48,0.08)] sm:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-destructive/10 blur-2xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-destructive">
            <AlertCircle className="h-3.5 w-3.5" />
            Something went wrong
          </span>

          <h1 className="mt-3 font-heading text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            We hit a snag
          </h1>

          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            An unexpected error interrupted this page. Your data is safe — try again or return to
            the dashboard.
          </p>

          {process.env.NODE_ENV === 'development' ? (
            <div className="mt-5 rounded-xl bg-muted/50 px-3.5 py-3">
              <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                {error.message || 'Unknown error'}
                {error.digest ? ` · ${error.digest}` : ''}
              </p>
            </div>
          ) : null}

          <div className="mt-7 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
            >
              <Home className="h-3.5 w-3.5" />
              Go home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
