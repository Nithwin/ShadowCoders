'use client';

import { AlertCircle, EyeOff, Terminal } from 'lucide-react';
import CustomInput from '@/features/student/components/questions/coding/custom-input';
import TestResultDetails from '@/features/student/components/questions/coding/test-result-details';
import type { CodingRunResult } from '@/features/student/components/questions/coding/types';

type TestResultsPanelProps = {
  testResults: CodingRunResult | null;
  error: string;
  output: string;
  isSubmitMode: boolean;
  showCustomInput: boolean;
  customInput: string;
  onCustomInputChange: (value: string) => void;
  onShowCustomInputChange: (value: boolean) => void;
  onHide: () => void;
};

/**
 * Renders the collapsible output panel beneath the editor. It hosts the custom
 * stdin toggle, execution errors, run summary and details, or the empty state.
 *
 * @param props - Component props.
 * @param props.testResults - Latest run result, if any.
 * @param props.error - Execution or submission error message.
 * @param props.output - Plain-text run message shown when there are no results.
 * @param props.isSubmitMode - Whether the latest run was a final submission.
 * @param props.showCustomInput - Whether the custom input editor is open.
 * @param props.customInput - Current custom input text.
 * @param props.onCustomInputChange - Called with the updated custom input text.
 * @param props.onShowCustomInputChange - Toggles the custom input editor.
 * @param props.onHide - Hides the results panel to give the editor more space.
 * @returns The test results panel.
 */
export default function TestResultsPanel({
  testResults,
  error,
  output,
  isSubmitMode,
  showCustomInput,
  customInput,
  onCustomInputChange,
  onShowCustomInputChange,
  onHide,
}: TestResultsPanelProps) {
  return (
    <div className="border-t border-gray-700 bg-[#1e1e1e] flex flex-col max-h-[40%] min-h-[200px] transition-all duration-300">
      <div className="bg-[#252526] border-b border-gray-700 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Terminal className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm font-bold text-gray-200">Test Results</span>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showCustomInput}
              onChange={(e) => onShowCustomInputChange(e.target.checked)}
              className="w-4 h-4 rounded border-gray-600 bg-[#2d2d2d] text-blue-600 focus:ring-blue-500 focus:ring-offset-[#252526]"
            />
            <span className="text-xs font-medium text-muted-foreground">Custom Input</span>
          </label>

          <button
            onClick={onHide}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2d2d2d] hover:bg-[#3d3d3d] text-muted-foreground border border-gray-600 rounded text-xs font-medium transition-all"
            title="Hide test results to see more code"
          >
            <EyeOff className="w-3.5 h-3.5" />
            Hide
          </button>
        </div>
      </div>

      {showCustomInput && <CustomInput value={customInput} onChange={onCustomInputChange} />}

      <div className="bg-[#252526] border-b border-gray-700 px-6 py-2 flex items-center gap-3 flex-shrink-0">
        {testResults && (
          <span
            className={`ml-auto text-xs font-bold px-4 py-1.5 rounded-full ${
              testResults.passed === testResults.total
                ? 'bg-emerald-600 text-white border border-emerald-500'
                : 'bg-amber-600 text-white border border-amber-500'
            }`}
          >
            {testResults.passed}/{testResults.total} passed
          </span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-[#1e1e1e]">
        {error && (
          <div className="bg-red-900/30 border-l-4 border-red-500 rounded-lg p-5 text-red-300 shadow-md mb-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5 text-red-400" />
              <div>
                <p className="font-bold mb-2 text-red-300">Execution Error</p>
                <p className="text-sm whitespace-pre-wrap text-red-400">{error}</p>
              </div>
            </div>
          </div>
        )}
        {testResults && <TestResultDetails testResults={testResults} isSubmitMode={isSubmitMode} />}
        {output && !testResults && !error && (
          <div className="bg-[#2d2d2d] p-5 rounded-xl border-2 border-gray-700">
            <pre className="text-sm text-muted-foreground font-mono whitespace-pre-wrap">
              {output}
            </pre>
          </div>
        )}
        {!testResults && !output && !error && (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-[#2d2d2d] rounded-full mb-4">
              <Terminal className="w-10 h-10 text-muted-foreground opacity-60" />
            </div>
            <p className="text-base font-semibold text-muted-foreground mb-2">
              No test results yet
            </p>
            <p className="text-sm text-muted-foreground">
              Click &quot;Run&quot; to test your solution
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
