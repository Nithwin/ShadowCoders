'use client';

import { FileText, XCircle } from 'lucide-react';
import type { TestCase } from '@/features/student/components/questions/coding/types';

type TestCasesModalProps = {
  testCases: TestCase[];
  onClose: () => void;
};

/**
 * Renders the expanded, scrollable sample test case comparison modal.
 *
 * @param props - Component props.
 * @param props.testCases - Visible (non-hidden) test cases.
 * @param props.onClose - Closes the modal.
 * @returns The modal overlay.
 */
export default function TestCasesModal({ testCases, onClose }: TestCasesModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-secondary w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted">
          <h3 className="text-xl font-bold text-foreground flex items-center gap-3">
            <FileText className="w-6 h-6 text-info" />
            Sample Test Cases
            <span className="text-sm font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full ml-2">
              {testCases.length} cases
            </span>
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-foreground transition-colors"
            title="Close (Esc)"
          >
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-muted/50 custom-scrollbar">
          <div className="grid grid-cols-1 gap-6">
            {testCases.map((testCase, index) => (
              <div
                key={index}
                className="bg-secondary border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="px-5 py-3 border-b border-border bg-secondary flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm ring-2 ring-blue-100">
                    {index + 1}
                  </span>
                  <span className="text-sm font-bold text-foreground">Test Case {index + 1}</span>
                </div>
                <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                        Input
                      </span>
                      <button
                        className="text-[10px] text-blue-600 hover:text-blue-800 font-medium hover:underline"
                        onClick={() => {
                          navigator.clipboard.writeText(testCase.input);
                        }}
                      >
                        Copy
                      </button>
                    </div>
                    <div className="bg-slate-900 rounded-lg p-4 font-mono text-sm text-gray-200 overflow-x-auto min-h-[80px] border border-slate-700 shadow-inner">
                      {testCase.input || (
                        <span className="text-muted-foreground italic">(empty)</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                        Expected Output
                      </span>
                    </div>
                    <div className="bg-slate-900 rounded-lg p-4 font-mono text-sm text-green-400 overflow-x-auto min-h-[80px] border border-slate-700 shadow-inner">
                      {testCase.expectedOutput}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border bg-secondary flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-muted hover:bg-muted text-foreground font-semibold rounded-lg transition-colors border border-border"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
