'use client';

import { AlertCircle } from 'lucide-react';

interface FullscreenWarningProps {
  warningCount: number;
  show: boolean;
  maxTabSwitches?: number | null;
}

/**
 * Sticky banner that reports how many fullscreen exits remain before the
 * attempt is auto-submitted.
 *
 * @param props - Component props.
 * @param props.warningCount - Number of exits recorded so far.
 * @param props.show - Whether the banner should be visible.
 * @param props.maxTabSwitches - Configured warning limit; defaults to 3 when unset.
 * @returns The warning banner, or `null` while hidden.
 */
export default function FullscreenWarning({
  warningCount,
  show,
  maxTabSwitches,
}: FullscreenWarningProps) {
  if (!show || warningCount === 0) return null;

  const limit = maxTabSwitches ?? 3;
  const remaining = Math.max(0, limit - warningCount);

  return (
    <div className="fixed top-0 left-0 right-0 bg-red-600 text-white p-4 text-center z-50 shadow-lg">
      <AlertCircle className="w-5 h-5 inline-block mr-2" />
      Warning: You exited fullscreen mode.{' '}
      {remaining === 0
        ? 'Exam will be auto-submitted!'
        : `Warning ${warningCount}/${limit} (${remaining} remaining)`}
    </div>
  );
}
