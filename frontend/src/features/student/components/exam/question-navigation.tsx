'use client';

import { QType } from '@/types';

interface Question {
  id: string;
  type: QType;
  points: number;
  sectionId?: string;
}

interface Section {
  id: string;
  title: string;
  order: number;
  questionIds?: string[];
}

interface QuestionNavigationProps {
  questions: Question[];
  sections?: Section[];
  currentQuestionIndex: number;
  answers: Record<
    string,
    {
      chosenOptionIds?: string[];
      code?: string;
      textAnswer?: string;
      [key: string]: unknown;
    }
  >;
  onQuestionClick: (index: number) => void;
  onSectionClick?: (sectionId: string) => void;
  showQuestionNumbers?: boolean;
  currentQuestionType?: string;
  currentSectionId?: string;
  filteredQuestions?: Question[];
}

/**
 * Sidebar with numbered shortcuts for the current section. Completion state is
 * derived from the saved answer: green when fully answered, orange for coding
 * answers that exist but have not passed every test case.
 *
 * @param props - Component props.
 * @param props.questions - All questions in the attempt.
 * @param props.sections - Sections available for resolving the active section.
 * @param props.currentQuestionIndex - Index of the visible question.
 * @param props.answers - Answers keyed by question ID, used for completion state.
 * @param props.onQuestionClick - Jumps to a question by its index in `questions`.
 * @param props.onSectionClick - Optional section selection callback.
 * @param props.showQuestionNumbers - Hides the number grid when false.
 * @param props.currentQuestionType - Known type of the active section.
 * @param props.currentSectionId - Active section ID.
 * @param props.filteredQuestions - Pre-filtered questions, when the caller already resolved them.
 * @returns The question number sidebar.
 */
export default function QuestionNavigation({
  questions,
  sections,
  currentQuestionIndex,
  answers,
  onQuestionClick,
  onSectionClick,
  showQuestionNumbers = true,
  currentQuestionType,
  currentSectionId,
  filteredQuestions,
}: QuestionNavigationProps) {
  // Resolve the section type from whichever source the API populated: the
  // passed-in prop, the section's question IDs, each question's sectionId, or
  // finally the section title.
  const currentSection = currentSectionId
    ? sections?.find((s) => s.id === currentSectionId)
    : undefined;

  let currentSectionType: QType | undefined = currentQuestionType as QType | undefined;

  if (!currentSectionType && currentSection) {
    if (currentSection.questionIds && currentSection.questionIds.length > 0) {
      const questionIds = currentSection.questionIds;
      const sectionQuestion = questions.find((q) => questionIds.includes(q.id));
      if (sectionQuestion) {
        currentSectionType = sectionQuestion.type;
      }
    }

    if (!currentSectionType) {
      const sectionQuestion = questions.find((q) => q.sectionId === currentSectionId);
      if (sectionQuestion) {
        currentSectionType = sectionQuestion.type;
      }
    }

    if (!currentSectionType) {
      const sectionTitle = currentSection.title.toLowerCase();
      if (sectionTitle.includes('coding') || sectionTitle.includes('code')) {
        currentSectionType = QType.CODING;
      } else if (
        sectionTitle.includes('mcq') ||
        sectionTitle.includes('multiple choice') ||
        sectionTitle.includes('choice')
      ) {
        currentSectionType = QType.MCQ;
      } else if (sectionTitle.includes('essay') || sectionTitle.includes('written')) {
        currentSectionType = QType.ESSAY;
      } else if (
        sectionTitle.includes('sql') ||
        sectionTitle.includes('database') ||
        sectionTitle.includes('query')
      ) {
        currentSectionType = QType.SQL;
      }
    }
  }

  // Mirror the section switcher's fallback order so the sidebar always shows
  // the same questions as the active section.
  let questionsToShow: Question[] = [];

  if (currentSectionId && currentSection) {
    if (currentSection.questionIds && currentSection.questionIds.length > 0) {
      const questionIds = currentSection.questionIds;
      questionsToShow = questions.filter((q) => questionIds.includes(q.id));
    }

    if (questionsToShow.length === 0) {
      questionsToShow = questions.filter((q) => q.sectionId === currentSectionId);
    }

    if (questionsToShow.length === 0 && currentSectionType) {
      if (currentSectionType === QType.CODING || currentSectionType === QType.SQL) {
        questionsToShow = questions.filter((q) => q.type === QType.CODING || q.type === QType.SQL);
      } else {
        questionsToShow = questions.filter((q) => q.type === currentSectionType);
      }
    }
  } else if (currentSectionType) {
    if (currentSectionType === QType.CODING || currentSectionType === QType.SQL) {
      questionsToShow = questions.filter((q) => q.type === QType.CODING || q.type === QType.SQL);
    } else {
      questionsToShow = questions.filter((q) => q.type === currentSectionType);
    }
  } else {
    questionsToShow = questions;
  }

  const getOriginalIndex = (question: Question) => {
    return questions.findIndex((q) => q.id === question.id);
  };

  return (
    <div className="w-28 bg-secondary border-r border-border p-2 flex flex-col flex-shrink-0 shadow-lg">
      {showQuestionNumbers && questionsToShow.length > 0 && (
        <div className="flex-1 overflow-y-auto">
          <h4 className="text-[10px] font-bold text-foreground uppercase tracking-wide mb-2 text-center">
            {currentSectionType === QType.MCQ
              ? 'MCQ Qs'
              : currentSectionType === QType.CODING || currentSectionType === QType.SQL
                ? 'Code Qs'
                : currentSectionType === QType.ESSAY
                  ? 'Essay Qs'
                  : 'Questions'}
          </h4>
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-1.5 justify-items-center">
            {questionsToShow.map((q, localIndex) => {
              const originalIndex = getOriginalIndex(q);
              const isCurrent = originalIndex === currentQuestionIndex;
              const answer = answers[q.id];
              const displayNumber = localIndex + 1;

              const isMCQ = q.type === QType.MCQ;
              const isCoding = q.type === QType.CODING || q.type === QType.SQL;

              let isCompleted = false;
              let isPartiallyCompleted = false;

              if (isMCQ) {
                isCompleted = !!(
                  answer &&
                  answer.chosenOptionIds &&
                  answer.chosenOptionIds.length > 0
                );
              } else if (isCoding) {
                // Coding is only "completed" once every test case passes.
                const hasCode = !!(answer && answer.code && answer.code.trim().length > 0);
                const passed = (answer as any)?.passed;
                const total = (answer as any)?.total;

                if (hasCode) {
                  if (
                    passed !== undefined &&
                    total !== undefined &&
                    total > 0 &&
                    passed === total
                  ) {
                    isCompleted = true;
                  } else {
                    isPartiallyCompleted = true;
                  }
                }
              } else if (q.type === QType.ESSAY) {
                isCompleted = !!(
                  answer &&
                  answer.textAnswer &&
                  answer.textAnswer.trim().length > 0
                );
              }

              return (
                <button
                  key={q.id}
                  onClick={() => onQuestionClick(originalIndex)}
                  className={`
                    w-8 h-8 rounded-full font-bold text-xs transition-all duration-200 shadow-sm
                    flex items-center justify-center flex-shrink-0
                    ${
                      isCurrent
                        ? 'bg-primary text-white border-2 border-primary scale-110 shadow-md ring-1 ring-blue-300'
                        : isCompleted
                          ? 'bg-primary text-white border-2 border-primary/60 hover:bg-primary hover:scale-105 hover:shadow-sm'
                          : isPartiallyCompleted
                            ? 'bg-orange-100 text-orange-600 border-2 border-orange-300 hover:bg-orange-200 hover:scale-105'
                            : 'bg-secondary text-foreground border border-border hover:bg-muted hover:border-gray-400 hover:scale-105'
                    }
                  `}
                  title={`Question ${displayNumber}: ${q.type === QType.MCQ ? 'MCQ' : q.type === QType.CODING ? 'Coding' : q.type === QType.SQL ? 'SQL' : q.type === QType.FILL ? 'Fill in the blank' : 'Essay'}`}
                >
                  {displayNumber}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
