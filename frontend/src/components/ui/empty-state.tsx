import * as React from 'react';

import { cn } from '@/lib/utils';

/** Props accepted by {@link EmptyState}. */
export interface EmptyStateProps {
  /** Short title describing the empty result. */
  title: string;
  /** Optional explanation shown under the title. */
  description?: string;
  /** Optional icon rendered above the title. */
  icon?: React.ReactNode;
  /** Optional action, usually a button or link. */
  action?: React.ReactNode;
  /** Optional classes for the container. */
  className?: string;
}

/**
 * Shared empty-state block for lists, tables, and dashboards.
 *
 * @param props - Component props.
 * @param props.title - Empty-state title.
 * @param props.description - Optional explanation.
 * @param props.icon - Optional icon.
 * @param props.action - Optional action element.
 * @param props.className - Optional container classes.
 * @returns The empty state.
 */
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-secondary/60 px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          {icon}
        </span>
      ) : null}
      <div className="space-y-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {description ? (
          <p className="max-w-md text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
