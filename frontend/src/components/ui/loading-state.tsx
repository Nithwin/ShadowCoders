import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';

/** Props accepted by {@link LoadingState}. */
export interface LoadingStateProps {
  /** Optional label shown under the spinner. */
  label?: string;
  /** Stretches the loader to fill its container. */
  fullHeight?: boolean;
  /** Optional classes for the container. */
  className?: string;
}

/**
 * Shared loading indicator for route and panel placeholders.
 *
 * @param props - Component props.
 * @param props.label - Optional loading label.
 * @param props.fullHeight - Whether to fill the available height.
 * @param props.className - Optional container classes.
 * @returns The loading state.
 */
export function LoadingState({
  label = 'Loading...',
  fullHeight = false,
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-10 text-muted-foreground',
        fullHeight && 'min-h-[60vh]',
        className,
      )}
    >
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
