'use client';

import { AlertCircle } from 'lucide-react';

interface ExamDetailWarningsProps {
  status: {
    canStart: boolean;
    message?: string;
  };
}

/**
 * Security restrictions summary and the current availability message for an
 * exam detail page.
 *
 * @param props - Component props.
 * @param props.status - Derived status with an optional availability message.
 * @returns The warnings column.
 */
export function ExamDetailWarnings({ status }: ExamDetailWarningsProps) {
  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border-l-4 border-amber-500 p-3 rounded-r-lg">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-base font-bold text-amber-900 mb-2">⚠️ Security & Restrictions</h3>
            <div className="space-y-2 text-amber-900 text-xs">
              <div>
                <p className="font-semibold mb-0.5">📋 Copy/Paste:</p>
                <ul className="list-disc list-inside ml-1 space-y-0.5">
                  <li>Allowed: Editor shortcuts inside editors.</li>
                  <li>Blocked: Copying from outside / exam content.</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold mb-0.5">⌨️ Blocked Shortcuts:</p>
                <ul className="list-disc list-inside ml-1 space-y-0.5">
                  <li>Dev Tools, Tab Switching, Print, Save.</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold mb-0.5">🖥️ Restrictions:</p>
                <ul className="list-disc list-inside ml-1 space-y-0.5">
                  <li>Tab switching triggers auto-submit (3 warnings).</li>
                  <li>Fullscreen mode required.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {status.message && (
        <div
          className={`p-3 rounded-lg text-sm ${
            status.canStart
              ? 'bg-primary/10 border border-primary/20 text-primary'
              : 'bg-primary/10 border border-border text-primary'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <p className="font-medium">{status.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
