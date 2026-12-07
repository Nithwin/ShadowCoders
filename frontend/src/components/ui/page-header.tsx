import * as React from 'react';

import { cn } from '@/lib/utils';

/** Props accepted by {@link PageHeader}. */
export interface PageHeaderProps {
  /** Page title. */
  title: string;
  /** Optional short label rendered above the title. */
  eyebrow?: string;
  /** Optional supporting copy rendered below the title. */
  description?: string;
  /** Optional actions rendered on the right on larger screens. */
  actions?: React.ReactNode;
  /** Optional classes for the outer element. */
  className?: string;
}

/**
 * Standard page heading used by portal pages. It keeps the title scale,
 * spacing, and action alignment consistent across routes.
 *
 * @param props - Component props.
 * @param props.title - Page title.
 * @param props.eyebrow - Optional label above the title.
 * @param props.description - Optional supporting copy.
 * @param props.actions - Optional right-aligned actions.
 * @param props.className - Optional outer classes.
 * @returns The page header.
 */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-alan-sans text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
