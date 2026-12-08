'use client';

import { ArrowLeft, ArrowRight, Eye } from 'lucide-react';

type CodingFooterProps = {
  showTestResults: boolean;
  onShowResults: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  canGoNext?: boolean;
  canGoPrev?: boolean;
  onSubmit?: () => void;
  isBusy: boolean;
};

/**
 * Renders the bottom of the editor column: the restore-results control when the
 * output panel is hidden and the question navigation buttons.
 *
 * @param props - Component props.
 * @param props.showTestResults - Whether the results panel is visible.
 * @param props.onShowResults - Restores the hidden results panel.
 * @param props.onNext - Advances to the next question.
 * @param props.onPrev - Returns to the previous question.
 * @param props.canGoNext - Whether forward navigation is allowed.
 * @param props.canGoPrev - Whether backward navigation is allowed.
 * @param props.onSubmit - Present when the parent provides a submit action; also
 * makes the navigation footer visible.
 * @param props.isBusy - Disables navigation while a run or submission is active.
 * @returns The results toggle and navigation footer.
 */
export default function CodingFooter({
  showTestResults,
  onShowResults,
  onNext,
  onPrev,
  canGoNext = false,
  canGoPrev = false,
  onSubmit,
  isBusy,
}: CodingFooterProps) {
  return (
    <>
      {!showTestResults && (
        <div className="border-t border-gray-700 bg-[#252526] px-6 py-3 flex items-center justify-center flex-shrink-0">
          <button
            onClick={onShowResults}
            className="flex items-center gap-2 px-4 py-2 bg-[#2d2d2d] hover:bg-[#3d3d3d] text-muted-foreground border border-gray-600 rounded text-sm font-medium transition-all"
            title="Show test results"
          >
            <Eye className="w-4 h-4" />
            <span>Show Test Results</span>
          </button>
        </div>
      )}

      {(onNext || onPrev || onSubmit) && (
        <div className="border-t border-gray-700 bg-[#1e1e1e] px-6 py-4 flex items-center justify-between flex-shrink-0">
          <button
            onClick={onPrev}
            disabled={!canGoPrev || isBusy}
            type="button"
            className="px-6 py-2.5 bg-[#2d2d2d] hover:bg-[#3d3d3d] text-gray-200 border border-gray-600 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-w-[120px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={onNext}
              disabled={!canGoNext || isBusy}
              type="button"
              className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium shadow-md hover:shadow-lg transition-all min-w-[140px] flex items-center justify-center gap-2"
            >
              Next Question
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
