'use client';

import { Maximize, Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ExamTimer from '@/features/student/components/exam/exam-timer';
import { QType } from '@/types';

interface Section {
  id: string;
  title: string;
  order: number;
  questionIds?: string[];
}

interface ExamHeaderProps {
  examTitle: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  durationMins: number;
  startedAt: string;
  status: string;
  isSubmitting: boolean;
  onEnterFullscreen: () => void;
  onSubmitExam: () => void;
  onTimeUp: () => void;
  currentQuestionType?: QType;
  essayQuestions?: Array<{ id: string; index: number }>;
  onEssayQuestionClick?: (index: number) => void;
  essayAnswers?: Record<string, { textAnswer?: string }>;
  sections?: Section[];
  currentSectionId?: string;
  onSectionChange?: (sectionId: string) => void;
  questions?: Array<{ id: string; sectionId?: string; type: QType }>;
  answers?: Record<
    string,
    {
      chosenOptionIds?: string[];
      code?: string;
      textAnswer?: string;
      [key: string]: unknown;
    }
  >;
  isFullscreen?: boolean;
}

/**
 * Sticky exam chrome: answered-progress bar, exam title, section switcher,
 * countdown, and the submit/fullscreen actions. Section buttons are labelled by
 * the question type they contain so different sections stay distinguishable.
 *
 * @param props - Component props.
 * @param props.examTitle - Exam title shown in the header.
 * @param props.currentQuestionIndex - Zero-based index of the visible question.
 * @param props.totalQuestions - Total number of questions in the attempt.
 * @param props.answeredCount - Number of questions answered so far.
 * @param props.durationMins - Exam duration used by the timer.
 * @param props.startedAt - ISO start time used by the timer.
 * @param props.status - Attempt status; the timer only runs while in progress.
 * @param props.isSubmitting - Disables submit and shows the submitting state.
 * @param props.onEnterFullscreen - Requests fullscreen from the browser.
 * @param props.onSubmitExam - Submits the attempt.
 * @param props.onTimeUp - Called when the countdown expires.
 * @param props.currentQuestionType - Type of the visible question, used to enable essay shortcuts.
 * @param props.essayQuestions - Essay questions available for quick navigation.
 * @param props.onEssayQuestionClick - Jumps to an essay question.
 * @param props.essayAnswers - Current essay answers keyed by question ID.
 * @param props.sections - Exam sections shown in the switcher.
 * @param props.currentSectionId - Active section ID.
 * @param props.onSectionChange - Switches to another section.
 * @param props.questions - All questions, used to resolve section contents and types.
 * @param props.answers - Current answers keyed by question ID.
 * @param props.isFullscreen - Raises the header above fullscreen overlays.
 * @returns The exam header.
 */
export default function ExamHeader({
  examTitle,
  currentQuestionIndex,
  totalQuestions,
  answeredCount,
  durationMins,
  startedAt,
  status,
  isSubmitting,
  onEnterFullscreen,
  onSubmitExam,
  onTimeUp,
  currentQuestionType,
  essayQuestions = [],
  onEssayQuestionClick,
  essayAnswers = {},
  sections = [],
  currentSectionId,
  onSectionChange,
  questions = [],
  answers = {},
  isFullscreen = false,
}: ExamHeaderProps) {
  const isEssaySection = currentQuestionType === QType.ESSAY;
  const currentEssayIndex =
    isEssaySection && essayQuestions.length > 0
      ? essayQuestions.findIndex((eq) => eq.index === currentQuestionIndex)
      : -1;

  const currentSectionQuestions = questions.filter((q) => q.sectionId === currentSectionId);
  const currentSectionType =
    currentSectionQuestions.length > 0 ? currentSectionQuestions[0].type : null;

  // Sort a copy so the caller's section array is not mutated.
  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  const dropdownValue =
    currentSectionId || (sortedSections.length > 0 ? sortedSections[0]?.id : '') || '';

  return (
    <div
      className={`bg-secondary border-b border-border shadow-md sticky top-0 flex-shrink-0 ${isFullscreen ? 'z-[100]' : 'z-40'}`}
    >
      <div className="bg-muted border-b border-border">
        <div className="max-w-[1920px] mx-auto px-4 py-1">
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 rounded-full"
                style={{ width: `${(answeredCount / totalQuestions) * 100}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-foreground bg-secondary px-2 py-0.5 rounded-full border border-border whitespace-nowrap">
              {answeredCount}/{totalQuestions}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-[1920px] mx-auto px-4 py-2">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-lg md:text-xl font-bold text-foreground">{examTitle}</h1>
              <div className="px-2 py-1 bg-primary/10 text-primary rounded text-xs font-semibold border border-border">
                Q {currentQuestionIndex + 1} / {totalQuestions}
              </div>
              {/* Section Navigation Buttons */}
              {sections.length > 0 && onSectionChange && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {sortedSections
                    .filter((section) => {
                      // Only show sections that have at least one question
                      if (section.questionIds && section.questionIds.length > 0) {
                        const sectionQuestions = questions.filter((q) =>
                          section.questionIds!.includes(q.id),
                        );
                        return sectionQuestions.length > 0;
                      }
                      const sectionQuestions = questions.filter((q) => q.sectionId === section.id);
                      return sectionQuestions.length > 0;
                    })
                    .map((section) => {
                      let sectionQuestions: typeof questions = [];
                      if (section.questionIds && section.questionIds.length > 0) {
                        sectionQuestions = questions.filter((q) =>
                          section.questionIds!.includes(q.id),
                        );
                      } else {
                        sectionQuestions = questions.filter((q) => q.sectionId === section.id);
                      }
                      const sectionType =
                        sectionQuestions.length > 0 ? sectionQuestions[0].type : null;
                      const sectionLabel =
                        sectionType === QType.MCQ
                          ? 'MCQ'
                          : sectionType === QType.CODING
                            ? 'Coding'
                            : sectionType === QType.SQL
                              ? 'SQL'
                              : sectionType === QType.FILL
                                ? 'Fill in the blank'
                                : sectionType === QType.ESSAY
                                  ? 'Essay'
                                  : section.title;
                      const isActive = currentSectionId === section.id;

                      const getButtonStyles = () => {
                        if (isActive) {
                          if (sectionType === QType.MCQ) {
                            return 'bg-primary text-white border-primary shadow-sm';
                          } else if (sectionType === QType.CODING) {
                            return 'bg-primary text-white border-primary/60 shadow-sm';
                          } else if (sectionType === QType.SQL) {
                            return 'bg-indigo-600 text-white border-indigo-700 shadow-sm';
                          } else if (sectionType === QType.ESSAY) {
                            return 'bg-purple-600 text-white border-purple-700 shadow-sm';
                          }
                          return 'bg-gray-600 text-white border-gray-700 shadow-sm';
                        } else {
                          return 'bg-secondary text-foreground border-border hover:border-gray-400 hover:bg-muted';
                        }
                      };

                      return (
                        <button
                          key={section.id}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (onSectionChange && section.id) {
                              onSectionChange(section.id);
                            }
                          }}
                          className={`px-3 py-1 rounded text-xs font-bold border transition-all shadow-sm hover:shadow cursor-pointer ${getButtonStyles()}`}
                          type="button"
                        >
                          {sectionLabel}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="flex-1 flex justify-center">
              <div className="scale-90 origin-center">
                <ExamTimer
                  durationMins={durationMins}
                  startedAt={startedAt}
                  onTimeUp={onTimeUp}
                  status={status}
                  isFullscreen={isFullscreen}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!isFullscreen && (
                <button
                  onClick={onEnterFullscreen}
                  type="button"
                  className="border border-gray-400 bg-secondary text-foreground hover:bg-muted hover:border-gray-500 px-3 py-1.5 rounded font-semibold transition-all shadow-sm flex items-center justify-center text-sm"
                  style={{ color: '#1f2937', backgroundColor: '#ffffff', borderColor: '#9ca3af' }}
                >
                  <Maximize className="w-3.5 h-3.5 mr-1.5" />
                  Fullscreen
                </button>
              )}

              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSubmitExam();
                }}
                disabled={isSubmitting}
                type="button"
                className="bg-red-600 hover:bg-red-700 text-white border-0 shadow-sm hover:shadow transition-all font-semibold px-3 py-1.5 rounded flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed min-w-[120px] relative text-sm"
                style={{
                  visibility: isSubmitting ? 'visible' : 'visible',
                  pointerEvents: isSubmitting ? 'none' : 'auto',
                }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                    Submit
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
