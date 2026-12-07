'use client';

import { FileText, Maximize2 } from 'lucide-react';
import type { TestCase } from '@/features/student/components/questions/coding/types';

type SampleTestCasesProps = {
  testCases: TestCase[];
  onExpand: () => void;
};

/**
 * Renders the visible sample test cases shown below the coding prompt, with a
 * control to open the expanded comparison view.
 *
 * @param props - Component props.
 * @param props.testCases - Visible (non-hidden) test cases.
 * @param props.onExpand - Opens the expanded test case modal.
 * @returns The sample test case cards, or `null` when there are no visible cases.
 */
export default function SampleTestCases({ testCases, onExpand }: SampleTestCasesProps) {
  if (testCases.length === 0) return null;

  return (
    <div className="mt-8 space-y-4">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2.5">
          <div className="p-1.5 bg-blue-100 rounded-lg">
            <FileText className="w-5 h-5 text-blue-600" />
          </div>
          Sample Test Cases
        </h3>
        <button
          onClick={onExpand}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-all"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Expand View
        </button>
      </div>

      <div className="space-y-4">
        {testCases.map((testCase, index) => (
          <div
            key={index}
            className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all group"
          >
            <div className="bg-gray-50/80 px-4 py-2 border-b border-gray-100 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-600 uppercase tracking-wider flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] border border-blue-200">
                  {index + 1}
                </span>
                Test Case {index + 1}
              </span>
            </div>
            <div className="p-4 grid grid-cols-1 gap-4">
              <div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 ml-1">
                  Input
                </div>
                <div className="bg-gray-50 rounded-lg border border-gray-200 p-3 font-mono text-sm text-gray-800 overflow-x-auto whitespace-pre-wrap">
                  {testCase.input || <span className="text-gray-400 italic">(empty)</span>}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 ml-1">
                  Expected Output
                </div>
                <div className="bg-gray-50 rounded-lg border border-gray-200 p-3 font-mono text-sm text-gray-800 overflow-x-auto whitespace-pre-wrap">
                  {testCase.expectedOutput}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
