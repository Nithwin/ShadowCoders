'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';

interface QuestionNavigationButtonsProps {
  currentQuestionIndex: number;
  totalQuestions: number;
  isSubmitting: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * Sticky previous/next controls used by question types that do not own their
 * own navigation. Both buttons disable at the ends of the list and while a
 * submission is in flight.
 *
 * @param props - Component props.
 * @param props.currentQuestionIndex - Zero-based index of the visible question.
 * @param props.totalQuestions - Total number of questions in the attempt.
 * @param props.isSubmitting - Disables navigation during submission.
 * @param props.onPrevious - Moves to the previous question.
 * @param props.onNext - Moves to the next question.
 * @returns The navigation bar.
 */
export default function QuestionNavigationButtons({
  currentQuestionIndex,
  totalQuestions,
  isSubmitting,
  onPrevious,
  onNext,
}: QuestionNavigationButtonsProps) {
  return (
    <div className="sticky bottom-0 left-0 right-0 bg-secondary border-t border-border shadow-2xl z-50 px-6 py-5">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
        <button
          onClick={onPrevious}
          disabled={currentQuestionIndex === 0 || isSubmitting}
          type="button"
          className="border-2 border-gray-400 bg-secondary text-foreground hover:bg-muted hover:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed px-8 py-3 rounded-lg font-semibold shadow-sm hover:shadow-md transition-all min-w-[140px] flex items-center justify-center"
          style={{ color: '#1f2937', backgroundColor: '#ffffff', borderColor: '#9ca3af' }}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Previous
        </button>

        <div className="text-sm text-muted-foreground font-semibold bg-muted px-4 py-2 rounded-lg border border-border">
          Question {currentQuestionIndex + 1} of {totalQuestions}
        </div>

        <button
          onClick={onNext}
          disabled={currentQuestionIndex >= totalQuestions - 1 || isSubmitting}
          type="button"
          className="bg-primary hover:bg-primary/90 text-white border-0 px-8 py-3 rounded-lg font-semibold shadow-md hover:shadow-lg transition-all min-w-[140px] flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next Question
          <ArrowRight className="w-4 h-4 ml-2" />
        </button>
      </div>
    </div>
  );
}
