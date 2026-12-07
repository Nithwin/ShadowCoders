'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { FileText, AlertCircle, ArrowLeft, ArrowRight, Loader2, X, Save } from 'lucide-react';
import { api } from '@/lib/api';
import QuestionPrompt from '@/features/student/components/questions/question-prompt';
import PanelResizeHandle from '@/features/student/components/questions/panel-resize-handle';

type EssayQuestionProps = {
  questionId: string;
  prompt: string;
  wordLimit?: number | null;
  points: number;
  attemptId: string;
  answer?: { textAnswer: string };
  onChange: (answer: { textAnswer: string }) => void;
  onNext?: () => void;
  onPrev?: () => void;
  canGoNext?: boolean;
  canGoPrev?: boolean;
  isLastQuestion?: boolean;
  onSubmit?: () => void;
  reportButton?: React.ReactNode;
};

/**
 * Renders the essay workspace: prompt and word-limit guidance on the left and a
 * resizable answer editor with save controls on the right.
 *
 * @param props - Component props.
 * @param props.prompt - Essay prompt text.
 * @param props.wordLimit - Maximum recommended word count, when configured.
 * @param props.answer - Previously saved answer restored on mount.
 * @param props.onChange - Called with the trimmed answer when saved and with
 * debounced drafts while typing.
 * @param props.reportButton - Optional question-report control.
 * @returns The essay question UI.
 */
export default function EssayQuestion({
  prompt,
  wordLimit,
  points,
  attemptId,
  questionId,
  answer,
  onChange,
  onNext,
  onPrev,
  canGoNext = false,
  canGoPrev = false,
  isLastQuestion = false,
  onSubmit,
  reportButton,
}: EssayQuestionProps) {
  const [text, setText] = useState(answer?.textAnswer || '');
  const [textareaWidth, setTextareaWidth] = useState(50);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const isInitialMount = useRef(true);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const previousQuestionIdRef = useRef<string>(questionId);

  useEffect(() => {
    if (previousQuestionIdRef.current !== questionId) {
      previousQuestionIdRef.current = questionId;
      setIsSubmitting(false);
      setSubmitError('');
      setSubmitSuccess(false);

      if (answer?.textAnswer !== undefined) {
        setText(answer.textAnswer);
      } else {
        setText('');
      }

      isInitialMount.current = true;
    }
  }, [questionId, answer?.textAnswer]);

  // The answer can arrive asynchronously after mount; only adopt it before the
  // user starts editing so later server responses cannot overwrite their text.
  useEffect(() => {
    if (previousQuestionIdRef.current === questionId && isInitialMount.current) {
      if (answer?.textAnswer !== undefined && answer.textAnswer !== text) {
        setText(answer.textAnswer);
      }
      isInitialMount.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer?.textAnswer, questionId]);

  const debouncedOnChange = useCallback(
    (value: string) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        if (!isInitialMount.current) {
          onChange({ textAnswer: value });
        }
      }, 300);
    },
    [onChange],
  );

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    debouncedOnChange(text);
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [text, debouncedOnChange]);

  const wordCount = text.split(/\s+/).filter((w) => w.length > 0).length;
  const isOverLimit = wordLimit && wordCount > wordLimit;

  const handleSubmit = useCallback(
    async (e?: React.MouseEvent) => {
      e?.preventDefault();
      e?.stopPropagation();

      if (!text.trim()) {
        setSubmitError('Please write an answer before submitting.');
        return;
      }

      setIsSubmitting(true);
      setSubmitError('');
      setSubmitSuccess(false);

      try {
        onChange({ textAnswer: text.trim() });

        await api.post(`/student/attempts/${attemptId}/responses`, {
          questionId,
          answer: {
            textAnswer: text.trim(),
          },
        });

        setSubmitSuccess(true);
        setTimeout(() => setSubmitSuccess(false), 3000);
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string } } };
        console.error('Error submitting essay answer:', err);
        setSubmitError(
          error.response?.data?.message || 'Failed to submit answer. Please try again.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [text, questionId, attemptId, onChange],
  );

  const handleClear = useCallback(() => {
    setText('');
    setSubmitError('');
    setSubmitSuccess(false);
    onChange({ textAnswer: '' });
  }, [onChange]);

  return (
    <div className="flex flex-col md:flex-row h-full overflow-hidden bg-gray-50">
      <div
        className="border-r border-gray-300 flex flex-col overflow-hidden bg-white shadow-lg transition-all !w-full md:!w-[var(--left-panel-width)]"
        style={{ '--left-panel-width': `${100 - textareaWidth}%` } as React.CSSProperties}
      >
        <div className="px-4 py-3 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-1.5 bg-blue-100 rounded-lg">
                <FileText className="w-4 h-4 text-blue-600" />
              </div>
              <h2 className="text-sm font-bold text-gray-900">Essay Question</h2>
            </div>
            <div className="flex items-center gap-3">
              {reportButton}
              <div className="px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-sm font-bold border border-amber-300 shadow-sm">
                {points} {points === 1 ? 'point' : 'points'}
              </div>
            </div>
          </div>
          {wordLimit && (
            <div className="px-4 py-2 bg-blue-100 text-blue-800 rounded-lg text-sm font-semibold border border-blue-300 inline-block shadow-sm">
              <strong>Word Limit:</strong> {wordLimit}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar bg-white">
          <QuestionPrompt prompt={prompt} size="compact" />
        </div>
      </div>

      <PanelResizeHandle
        value={textareaWidth}
        onChange={setTextareaWidth}
        className="hidden md:block"
      />

      <div
        className="flex flex-col overflow-hidden bg-white shadow-lg transition-all !w-full md:!w-[var(--right-panel-width)]"
        style={{ '--right-panel-width': `${textareaWidth}%` } as React.CSSProperties}
      >
        <div className="bg-gradient-to-r from-gray-50 to-white px-4 py-3 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-100 rounded-lg">
              <FileText className="w-4 h-4 text-blue-600" />
            </div>
            <span className="text-sm font-bold text-gray-900">Your Answer</span>
          </div>
          <div className="flex items-center gap-3">
            {wordLimit && (
              <div className="flex items-center gap-3">
                <div
                  className={`px-4 py-2 rounded-lg font-semibold text-sm border ${
                    isOverLimit
                      ? 'bg-red-50 text-red-800 border-red-300'
                      : wordCount >= wordLimit * 0.9
                        ? 'bg-yellow-50 text-yellow-800 border-yellow-300'
                        : 'bg-green-50 text-green-800 border-green-300'
                  }`}
                >
                  {wordCount} / {wordLimit} words
                </div>
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all rounded-full ${
                      isOverLimit
                        ? 'bg-red-500'
                        : wordCount >= wordLimit * 0.9
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min((wordCount / wordLimit) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}
            {!wordLimit && (
              <div className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-semibold border border-gray-300">
                Word Count: {wordCount}
              </div>
            )}

            <div className="flex items-center gap-2 ml-4">
              <button
                onClick={handleClear}
                disabled={isSubmitting || !text.trim()}
                type="button"
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 border border-gray-400 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 disabled:hover:bg-gray-200"
              >
                <X className="w-4 h-4" />
                Clear
              </button>

              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !text.trim()}
                type="button"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white border border-blue-700 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 disabled:hover:bg-blue-600"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Answer
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {submitSuccess && (
          <div className="bg-green-50 border-t border-green-300 px-6 py-3 text-green-800 shadow-sm flex-shrink-0">
            <div className="flex items-center gap-2">
              <Save className="w-4 h-4" />
              <span className="text-sm font-semibold">✅ Answer saved successfully!</span>
            </div>
          </div>
        )}
        {submitError && (
          <div className="bg-red-50 border-t border-red-300 px-6 py-3 text-red-800 shadow-sm flex-shrink-0">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="text-sm font-semibold">{submitError}</span>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (submitSuccess) setSubmitSuccess(false);
              if (submitError) setSubmitError('');
            }}
            className="flex-1 w-full px-4 py-4 bg-white text-gray-900 focus:outline-none resize-none leading-relaxed text-sm border-0 custom-scrollbar"
            placeholder="Write your answer here... Be clear, concise, and address all aspects of the question."
          />
        </div>

        {isOverLimit && (
          <div className="bg-red-50 border-t border-red-300 px-4 py-3 text-red-800 shadow-sm flex-shrink-0">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold mb-1 text-sm">⚠️ Word Limit Exceeded</p>
                <p className="text-xs">
                  You have exceeded the word limit. Please reduce your answer to {wordLimit} words
                  or less.
                </p>
              </div>
            </div>
          </div>
        )}

        {(onNext || onPrev || onSubmit) && (
          <div className="border-t border-gray-300 bg-white px-6 py-5 flex items-center justify-between flex-shrink-0 shadow-lg">
            <button
              onClick={onPrev}
              disabled={!canGoPrev}
              type="button"
              className="border-2 border-gray-400 bg-white text-gray-800 hover:bg-gray-50 hover:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed px-8 py-3 rounded-lg font-semibold shadow-sm hover:shadow-md transition-all min-w-[140px] flex items-center justify-center"
              style={{ color: '#1f2937', backgroundColor: '#ffffff', borderColor: '#9ca3af' }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Previous
            </button>

            <button
              onClick={onNext}
              disabled={!canGoNext}
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 disabled:cursor-not-allowed px-8 py-3 rounded-lg font-semibold shadow-md hover:shadow-lg transition-all min-w-[140px] flex items-center justify-center"
            >
              Next Question
              <ArrowRight className="w-4 h-4 ml-2" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
