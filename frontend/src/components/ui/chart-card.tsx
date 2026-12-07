import * as React from 'react';

import { cn } from '@/lib/utils';

/** Props accepted by {@link ChartCard}. */
export interface ChartCardProps {
  /** Chart title. */
  title: string;
  /** Optional supporting copy. */
  subtitle?: string;
  /** Optional icon rendered beside the title. */
  icon?: React.ReactNode;
  /** Optional action rendered on the right. */
  action?: React.ReactNode;
  /** Chart body. */
  children: React.ReactNode;
  /** Optional classes for the card. */
  className?: string;
}

/**
 * Standard container for dashboard charts. Keeps the header scale, divider, and
 * padding identical across every chart card.
 *
 * @param props - Component props.
 * @param props.title - Chart title.
 * @param props.subtitle - Optional supporting copy.
 * @param props.icon - Optional icon.
 * @param props.action - Optional right-aligned action.
 * @param props.children - Chart body.
 * @param props.className - Optional card classes.
 * @returns The chart card.
 */
export function ChartCard({ title, subtitle, icon, action, children, className }: ChartCardProps) {
  return (
    <section className={cn('surface-card p-5', className)}>
      <header className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon ? <span className="shrink-0 text-muted-foreground">{icon}</span> : null}
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-foreground">{title}</h2>
            {subtitle ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
