import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Tone of a feedback banner. */
export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

interface FeedbackBannerProps {
  /** Semantic tone of the message. */
  tone: FeedbackTone;
  /** Optional heading shown before the message. */
  title?: string;
  /** Message body. */
  children: React.ReactNode;
  /** Optional extra classes. */
  className?: string;
}

const TONE_STYLES: Record<FeedbackTone, string> = {
  success: 'bg-success/10 text-success',
  error: 'bg-destructive/10 text-destructive',
  warning: 'bg-warning/10 text-warning',
  info: 'bg-info/10 text-info',
};

const TONE_ICONS: Record<FeedbackTone, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

/**
 * Borderless inline feedback message used for save states, warnings, and
 * validation errors.
 *
 * @param props - Component props.
 * @returns The feedback banner.
 */
export function FeedbackBanner({ tone, title, children, className }: FeedbackBannerProps) {
  const Icon = TONE_ICONS[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-xl px-4 py-3', TONE_STYLES[tone], className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 text-[12px] leading-relaxed">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn(title && 'mt-0.5 opacity-90')}>{children}</div>
      </div>
    </div>
  );
}
