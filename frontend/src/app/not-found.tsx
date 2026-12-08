import Link from 'next/link';
import { ArrowLeft, Compass, Home } from 'lucide-react';

/**
 * Custom 404 page shown for unmatched routes.
 *
 * @returns The not-found screen.
 */
export default function NotFound() {
  return (
    <main className="admin-theme flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="animate-scale-in relative w-full max-w-lg overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-[0_12px_40px_rgba(27,36,48,0.08)] sm:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/10 blur-2xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            <Compass className="h-3.5 w-3.5" />
            404
          </span>

          <h1 className="mt-3 font-heading text-5xl font-semibold leading-none tracking-tight sm:text-6xl">
            Page not found
          </h1>

          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
            The page you are looking for does not exist, was moved, or you may not have access to
            it.
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Home className="h-3.5 w-3.5" />
              Go home
            </Link>
            <Link
              href="/admin/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
