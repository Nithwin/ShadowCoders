'use client';

import { QType } from '@/types';
import { type Question } from '@/types/exam';
import ExamContentArea from '@/features/student/components/exam/exam-content-area';
import QuestionNavigation from '@/features/student/components/exam/question-navigation';
import { ReportQuestionButton } from '@/features/student/components/report-question-button';

type AnswerMap = Record<
  string,
  {
    chosenOptionIds?: string[];
    code?: string;
    textAnswer?: string;
    [key: string]: unknown;
  }
>;

interface SectionSummary {
  id: string;
  title: string;
  order: number;
  questionIds?: string[];
}

interface AttemptQuestionAreaProps {
  isDynamicMode: boolean;
  questions: Question[];
  sections: SectionSummary[];
  filteredQuestions: Question[];
  currentQuestion?: Question;
  currentQuestionIndex: number;
  answers: AnswerMap;
  selectedSectionId: string | null;
  attemptId: string;
  examId: string;
  isSubmitting: boolean;
  isFetchingNext: boolean;
  showFullscreenRequirement: boolean;
  allowedLanguages?: string[] | null;
  reportedQuestions: Set<string>;
  onQuestionClick: (index: number) => void;
  onSectionChange: (sectionId: string) => void;
  onAnswerChange: (questionId: string, answer: AnswerMap[string]) => void;
  onNavigateQuestion: (direction: 'next' | 'prev') => void;
  onSubmitExam: () => void;
  onReportQuestion: (questionId: string) => void;
}

/**
 * Main exam workspace: the question-number sidebar (hidden for adaptive exams)
 * and the active question renderer with its report action.
 *
 * @param props - Component props.
 * @param props.isDynamicMode - Hides the sidebar for adaptive exams.
 * @param props.questions - All questions in the attempt.
 * @param props.sections - Sections used by the sidebar and section switcher.
 * @param props.filteredQuestions - Questions belonging to the active section.
 * @param props.currentQuestion - Question currently being answered.
 * @param props.currentQuestionIndex - Index of the current question.
 * @param props.answers - Current answer map.
 * @param props.selectedSectionId - Active section ID.
 * @param props.attemptId - Attempt identifier.
 * @param props.examId - Exam identifier used when reporting a question.
 * @param props.isSubmitting - Disables the question UI while submitting.
 * @param props.isFetchingNext - Disables navigation while an adaptive question loads.
 * @param props.showFullscreenRequirement - Dims and locks the workspace behind the fullscreen gate.
 * @param props.allowedLanguages - Languages allowed for coding questions.
 * @param props.reportedQuestions - Questions the student has already reported.
 * @param props.onQuestionClick - Jumps to a question by index.
 * @param props.onSectionChange - Switches the active section.
 * @param props.onAnswerChange - Persists an answer.
 * @param props.onNavigateQuestion - Moves to the next or previous question.
 * @param props.onSubmitExam - Submits the attempt.
 * @param props.onReportQuestion - Marks a question as reported.
 * @returns The question workspace.
 */
export function AttemptQuestionArea({
  isDynamicMode,
  questions,
  sections,
  filteredQuestions,
  currentQuestion,
  currentQuestionIndex,
  answers,
  selectedSectionId,
  attemptId,
  examId,
  isSubmitting,
  isFetchingNext,
  showFullscreenRequirement,
  allowedLanguages,
  reportedQuestions,
  onQuestionClick,
  onSectionChange,
  onAnswerChange,
  onNavigateQuestion,
  onSubmitExam,
  onReportQuestion,
}: AttemptQuestionAreaProps) {
  return (
    <div
      className={`flex-1 flex overflow-hidden ${showFullscreenRequirement ? 'pointer-events-none opacity-50' : ''}`}
    >
      {!isDynamicMode && (
        <QuestionNavigation
          questions={questions}
          sections={sections}
          currentQuestionIndex={currentQuestionIndex}
          currentSectionId={selectedSectionId || currentQuestion?.sectionId}
          answers={answers}
          onQuestionClick={onQuestionClick}
          onSectionClick={onSectionChange}
          showQuestionNumbers={true}
          currentQuestionType={currentQuestion?.type}
          filteredQuestions={filteredQuestions}
        />
      )}

      <div
        className={`flex-1 flex flex-col overflow-hidden ${[QType.CODING, QType.ESSAY, QType.MCQ, QType.SQL].includes(currentQuestion?.type as QType) ? '' : 'p-6'}`}
      >
        {currentQuestion && (
          <div className="relative h-full flex flex-col">
            <ExamContentArea
              currentQuestion={currentQuestion}
              questions={questions}
              currentQuestionIndex={currentQuestionIndex}
              answers={answers}
              attemptId={attemptId}
              isSubmitting={isSubmitting || isFetchingNext}
              onAnswerChange={onAnswerChange}
              onNavigateQuestion={onNavigateQuestion}
              onSubmitExam={onSubmitExam}
              allowedLanguages={allowedLanguages}
              reportButton={
                <ReportQuestionButton
                  questionId={currentQuestion.id}
                  examId={examId}
                  isReported={reportedQuestions.has(currentQuestion.id)}
                  onReported={() => onReportQuestion(currentQuestion.id)}
                />
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
