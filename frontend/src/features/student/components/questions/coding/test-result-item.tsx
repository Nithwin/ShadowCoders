'use client';

import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import type { TestResult } from '@/features/student/components/questions/coding/types';

type TestResultItemProps = {
  result: TestResult;
  index: number;
  isSubmitMode: boolean;
};

function getErrorTypeStyle(errorType: string, passed: boolean, status: string) {
  if (errorType === 'TLE' || errorType === 'Time Limit Exceeded') {
    return { color: 'bg-orange-600', label: 'TLE' };
  }
  if (errorType === 'Runtime Error') {
    return { color: 'bg-red-600', label: 'Runtime Error' };
  }
  if (errorType === 'Compilation Error') {
    return { color: 'bg-purple-600', label: 'Compilation Error' };
  }
  if (errorType === 'Wrong Answer') {
    return { color: 'bg-yellow-600', label: 'Wrong Answer' };
  }
  if (errorType === 'Accepted' && passed) {
    return { color: 'bg-emerald-600', label: 'Accepted' };
  }
  return { color: 'bg-gray-600', label: status };
}

/**
 * Renders one test case result, including input/output comparisons and any
 * compilation or runtime error. Hidden cases only expose their pass/fail state
 * while in submit mode.
 *
 * @param props - Component props.
 * @param props.result - Result returned for this test case.
 * @param props.index - Position in the sorted result list, used when the backend
 * does not provide a test case index.
 * @param props.isSubmitMode - Whether the run is a final submission, which hides
 * hidden-case details.
 * @returns The test result card.
 */
export default function TestResultItem({ result, index, isSubmitMode }: TestResultItemProps) {
  const testCaseNum = result.testCaseIndex !== undefined ? result.testCaseIndex + 1 : index + 1;
  const isHidden = result.isHidden || false;
  const errorType = result.errorType || result.status;
  const isCustomInput = result.expectedOutput === '(Custom Input)';
  const { color: errorTypeColor, label: errorTypeLabel } = getErrorTypeStyle(
    errorType,
    result.passed,
    result.status,
  );
  const shouldHideDetails = isSubmitMode && isHidden && !isCustomInput;

  return (
    <div
      className={`p-3 rounded-lg border ${
        result.passed
          ? 'bg-emerald-900/10 border-emerald-600/30'
          : 'bg-red-900/10 border-red-600/30'
      }`}
    >
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        {result.passed ? (
          <div className="p-1.5 bg-emerald-600 rounded">
            <CheckCircle2 className="w-3.5 h-3.5 text-white flex-shrink-0" />
          </div>
        ) : (
          <div className="p-1.5 bg-red-600 rounded">
            <XCircle className="w-3.5 h-3.5 text-white flex-shrink-0" />
          </div>
        )}
        <span className="font-bold text-sm text-gray-200">
          {isCustomInput ? 'Custom Input' : `Test Case ${testCaseNum}`}:{' '}
          {result.passed ? 'Passed' : 'Failed'}
        </span>
        {isHidden && (
          <span className="text-[10px] font-bold text-amber-300 bg-amber-900/30 px-2 py-0.5 rounded-full border border-amber-600/50">
            Hidden
          </span>
        )}
        <span
          className={`ml-auto text-[10px] font-bold text-white ${errorTypeColor} px-2 py-0.5 rounded-full border border-opacity-50`}
        >
          {errorTypeLabel}
        </span>
      </div>

      <div className="space-y-2">
        {shouldHideDetails ? (
          <div className="p-2 bg-gray-900/50 border border-gray-700 rounded-lg">
            <div className="flex items-center gap-2 text-gray-400">
              <span className="text-xs font-medium">🔒 Hidden Test Case</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Input and output are hidden. Only pass/fail status is shown.
            </p>
          </div>
        ) : (
          <>
            {isCustomInput ? (
              <div>
                <span className="font-bold text-sm text-gray-300 mb-2 block flex items-center gap-2">
                  <div className="w-2 h-2 bg-cyan-500 rounded-full"></div>
                  Custom Input:
                </span>
                <pre className="mt-2 p-4 bg-[#0d0d0d] text-cyan-300 rounded-lg font-mono text-sm overflow-x-auto border-2 border-cyan-800/50">
                  {result.input !== undefined && result.input !== null ? result.input : '(empty)'}
                </pre>
              </div>
            ) : (
              result.input && (
                <div>
                  <span className="font-bold text-sm text-gray-300 mb-2 block flex items-center gap-2">
                    <div className="w-2 h-2 bg-cyan-500 rounded-full"></div>
                    Input:
                  </span>
                  <pre className="mt-2 p-4 bg-[#0d0d0d] text-cyan-300 rounded-lg font-mono text-sm overflow-x-auto border-2 border-cyan-800/50">
                    {result.input}
                  </pre>
                </div>
              )
            )}

            {isCustomInput ? (
              <div>
                <span className="font-bold text-sm text-gray-300 mb-2 block flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  Your Output:
                </span>
                <pre className="mt-2 p-4 bg-[#0d0d0d] text-green-400 rounded-lg font-mono text-sm overflow-x-auto border-2 border-gray-800">
                  {result.actualOutput !== undefined &&
                  result.actualOutput !== null &&
                  result.actualOutput !== ''
                    ? result.actualOutput
                    : '(no output)'}
                </pre>
              </div>
            ) : (
              result.actualOutput !== null &&
              result.actualOutput !== undefined && (
                <div>
                  <span className="font-bold text-sm text-gray-300 mb-2 block flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    Your Output:
                  </span>
                  <pre className="mt-2 p-4 bg-[#0d0d0d] text-green-400 rounded-lg font-mono text-sm overflow-x-auto border-2 border-gray-800">
                    {result.actualOutput || '(empty)'}
                  </pre>
                </div>
              )
            )}

            {!isCustomInput && !result.passed && result.expectedOutput && (
              <div>
                <span className="font-bold text-sm text-gray-300 mb-2 block flex items-center gap-2">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                  Expected Output:
                </span>
                <pre className="mt-2 p-4 bg-indigo-900/20 text-indigo-300 rounded-lg font-mono text-sm overflow-x-auto border-2 border-indigo-700/50">
                  {result.expectedOutput}
                </pre>
              </div>
            )}
          </>
        )}
      </div>

      {result.error && (
        <div className="mt-3 p-4 bg-red-900/20 rounded-xl border-2 border-red-600/30">
          <span className="font-bold text-red-400 text-sm block mb-2 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            {errorType === 'TLE' || errorType === 'Time Limit Exceeded'
              ? 'Time Limit Exceeded'
              : errorType === 'Compilation Error'
                ? 'Compilation Error'
                : 'Runtime Error'}
            :
          </span>
          <pre className="mt-2 text-red-300 font-mono text-xs overflow-x-auto whitespace-pre-wrap bg-[#0d0d0d] p-3 rounded border border-red-800/50">
            {result.error}
          </pre>
        </div>
      )}
    </div>
  );
}
