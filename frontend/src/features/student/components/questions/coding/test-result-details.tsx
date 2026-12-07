'use client';

import { CheckCircle2, Info, XCircle } from 'lucide-react';
import TestResultItem from '@/features/student/components/questions/coding/test-result-item';
import type { CodingRunResult } from '@/features/student/components/questions/coding/types';

type TestResultDetailsProps = {
  testResults: CodingRunResult;
  isSubmitMode: boolean;
};

/**
 * Renders the summary, optional AI complexity analysis, and per-case details for
 * a completed run.
 *
 * @param props - Component props.
 * @param props.testResults - Aggregated run result.
 * @param props.isSubmitMode - Whether the run is a final submission, which hides
 * hidden-case details.
 * @returns The results summary and detail list.
 */
export default function TestResultDetails({ testResults, isSubmitMode }: TestResultDetailsProps) {
  const resultsArray = Array.isArray(testResults.testResults) ? testResults.testResults : [];

  const isCustomInputResult =
    resultsArray.length > 0 && resultsArray.some((r) => r.expectedOutput === '(Custom Input)');

  const shouldShowDetails = resultsArray.length > 0 || isCustomInputResult;

  const sortedResults = [...resultsArray].sort((a, b) => {
    const aIdx = a.testCaseIndex !== undefined ? a.testCaseIndex : 999;
    const bIdx = b.testCaseIndex !== undefined ? b.testCaseIndex : 999;
    return aIdx - bIdx;
  });

  return (
    <div className="space-y-5">
      <div
        className={`p-3 rounded-lg border ${
          testResults.passed === testResults.total
            ? 'bg-emerald-900/20 border-emerald-600/50'
            : 'bg-amber-900/20 border-amber-600/50'
        }`}
      >
        <div
          className={`flex items-center gap-3 text-base font-bold ${
            testResults.passed === testResults.total ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {testResults.passed === testResults.total ? (
            <>
              <div className="p-1.5 bg-emerald-600 rounded-full">
                <CheckCircle2 className="w-4 h-4 text-white" />
              </div>
              <span>
                {isCustomInputResult
                  ? 'Custom Input: Success ✅'
                  : `All ${testResults.total} Passed! 🎉`}
              </span>
            </>
          ) : (
            <>
              <div className="p-1.5 bg-amber-600 rounded-full">
                <XCircle className="w-4 h-4 text-white" />
              </div>
              <span>
                {isCustomInputResult
                  ? 'Custom Input: Failed'
                  : `${testResults.passed} passed, ${testResults.total - testResults.passed} failed`}
              </span>
            </>
          )}
        </div>
        {!isSubmitMode && (
          <p className="text-xs mt-2 text-gray-300 font-medium bg-[#2d2d2d] rounded px-2 py-1.5 border border-gray-700">
            {testResults.message}
          </p>
        )}
      </div>

      {testResults.complexity && (
        <div className="p-4 rounded-lg border border-purple-500/30 bg-purple-900/10 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="p-1.5 bg-purple-600 rounded">
              <Info className="w-3.5 h-3.5 text-white" />
            </span>
            <h4 className="font-bold text-purple-300 text-sm uppercase tracking-wide">
              Complexity Analysis (AI)
            </h4>
          </div>
          <div className="flex gap-4">
            <div className="px-3 py-1.5 rounded bg-gray-800 border border-gray-700 text-xs text-gray-300 font-mono">
              <span className="text-gray-500 mr-2">Time:</span>
              <span className="text-emerald-400 font-bold">
                {testResults.complexity.timeComplexity}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded bg-gray-800 border border-gray-700 text-xs text-gray-300 font-mono">
              <span className="text-gray-500 mr-2">Space:</span>
              <span className="text-blue-400 font-bold">
                {testResults.complexity.spaceComplexity}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-400 leading-relaxed border-t border-purple-500/20 pt-2">
            {testResults.complexity.explanation}
          </p>
        </div>
      )}

      {shouldShowDetails &&
        (resultsArray.length === 0 && isCustomInputResult ? (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <div className="w-1 h-3 bg-indigo-500 rounded-full"></div>
              Custom Input Results
            </h4>
            <div className="p-3 rounded-lg border border-amber-600/30 bg-amber-900/10">
              <p className="text-gray-300 text-xs">
                No detailed results available. Check console for debug info.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <div className="w-1 h-3 bg-indigo-500 rounded-full"></div>
              {isSubmitMode ? 'Test Case Results' : 'Detailed Results'}
            </h4>
            {sortedResults.map((result, index) => (
              <TestResultItem
                key={index}
                result={result}
                index={index}
                isSubmitMode={isSubmitMode}
              />
            ))}
          </div>
        ))}
    </div>
  );
}
