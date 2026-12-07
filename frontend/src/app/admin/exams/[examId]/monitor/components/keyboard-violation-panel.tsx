import { AlertCircle, Bell, CheckCircle2, XCircle } from 'lucide-react';
import type { KeyboardViolation } from './types';

interface KeyboardViolationPanelProps {
  violations: Map<string, KeyboardViolation>;
  onResolve: (violation: KeyboardViolation, action: 'force-submit' | 'continue') => void;
}

/**
 * Lists pending keyboard violations and exposes the resume/force-submit
 * actions an admin can take for each one.
 *
 * @param props - Component props.
 * @param props.violations - Violations keyed by attempt id.
 * @param props.onResolve - Called with the violation and the chosen resolution action.
 * @returns The violation alert panel, or nothing when there are no violations.
 */
export default function KeyboardViolationPanel({
  violations,
  onResolve,
}: KeyboardViolationPanelProps) {
  if (violations.size === 0) return null;

  return (
    <div className="mb-6 bg-gradient-to-r from-red-50 to-orange-50 border-2 border-red-300 rounded-xl p-5 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-100 rounded-full">
            <Bell className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-red-900">Keyboard Violations Detected</h3>
            <p className="text-sm text-red-700">
              {violations.size} pending violation
              {violations.size !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {Array.from(violations.values()).map((violation) => (
          <div
            key={violation.attemptId}
            className="bg-white rounded-lg p-4 border-2 border-red-200 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                  <p className="font-bold text-gray-900 text-lg">{violation.studentName}</p>
                </div>
                <p className="text-sm text-gray-600 mb-1">{violation.studentEmail}</p>
                <p className="text-xs text-gray-500">
                  Detected at {new Date(violation.timestamp).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-col gap-2 min-w-[200px]">
                <button
                  onClick={() => onResolve(violation, 'continue')}
                  className="px-5 py-2.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white text-sm font-semibold rounded-lg transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Allow Resume
                </button>
                <button
                  onClick={() => onResolve(violation, 'force-submit')}
                  className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white text-sm font-semibold rounded-lg transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Force Submit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
