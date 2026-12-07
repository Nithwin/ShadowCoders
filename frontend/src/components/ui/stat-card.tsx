import * as React from 'react';

import { cn } from '@/lib/utils';

/** Visual tone for a {@link StatCard}. */
export type StatTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

/** Props accepted by {@link StatCard}. */
export interface StatCardProps {
  /** Metric label. */
  label: string;
  /** Primary metric value. */
  value: React.ReactNode;
  /** Optional supporting copy. */
  hint?: string;
  /** Optional icon rendered inside the tone badge. */
  icon?: React.ReactNode;
  /** Semantic tone used for the icon badge. */
  tone?: StatTone;
  /** Optional classes for the card. */
  className?: string;
}

const toneClasses: Record<StatTone, string> = {
  default: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  info: 'text-info',
};

/**
 * Compact metric tile used on dashboards and summary rows.
 *
 * @param props - Component props.
 * @param props.label - Metric label.
 * @param props.value - Primary metric value.
 * @param props.hint - Optional supporting copy.
 * @param props.icon - Optional icon.
 * @param props.tone - Tone applied to the icon badge.
 * @param props.className - Optional card classes.
 * @returns The stat card.
 */
export function StatCard({ label, value, hint, icon, tone = 'default', className }: StatCardProps) {
  return (
    <div className={cn('surface-card p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {icon ? <span className={cn('shrink-0', toneClasses[tone])}>{icon}</span> : null}
      </div>
    </div>
  );
}
