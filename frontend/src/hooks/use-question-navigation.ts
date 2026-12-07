import { type Question, type Attempt } from '@/types/exam';
import { getCurrentSectionType, getFilteredQuestions } from '@/utils/exam-question-utils';
import {
  getQuestionsInSection,
  isQuestionAnswered,
  type AnswerMap,
} from '@/utils/exam-answer-utils';

/**
 * Provides next/previous navigation and section-lock enforcement for an exam.
 *
 * Section locking only applies when the exam uses `LOCK_ON_COMPLETE` or
 * `LINEAR_NO_BACKTRACK`; students can only advance one section at a time and
 * only after completing the current section.
 *
 * @param questions - Questions in display order.
 * @param currentQuestionIndex - Index of the current question.
 * @param setCurrentQuestionIndex - Setter for the current question index.
 * @param selectedSectionId - Section selected by the student, if any.
 * @param attempt - Attempt being taken.
 * @param answers - Current answer map used for completion checks.
 * @returns Handlers for keyboard-style navigation and direct question clicks.
 */
export function useQuestionNavigation(
  questions: Question[],
  currentQuestionIndex: number,
  setCurrentQuestionIndex: (index: number) => void,
  selectedSectionId: string | null,
  attempt: Attempt | null,
  answers: AnswerMap,
) {
  const canEnterSection = (targetSectionId?: string): boolean => {
    if (!targetSectionId || !attempt?.exam?.sections?.length) return true;

    const policy = attempt.exam.sectionLockPolicy;
    if (policy !== 'LOCK_ON_COMPLETE' && policy !== 'LINEAR_NO_BACKTRACK') {
      return true;
    }

    const sortedSections = [...attempt.exam.sections].sort((a, b) => a.order - b.order);
    const currentQuestion = questions[currentQuestionIndex];
    const effectiveCurrentSectionId = selectedSectionId || currentQuestion?.sectionId;
    const currentSection = sortedSections.find((s) => s.id === effectiveCurrentSectionId);
    const targetSectionIndex = sortedSections.findIndex((s) => s.id === targetSectionId);

    if (!currentSection || targetSectionIndex === -1) return true;

    const currentSectionIndex = sortedSections.findIndex((s) => s.id === currentSection.id);
    if (targetSectionIndex < currentSectionIndex) return false;

    if (targetSectionIndex === currentSectionIndex) return true;

    if (targetSectionIndex !== currentSectionIndex + 1) {
      return false;
    }

    const currentSectionQuestions = getQuestionsInSection(questions, currentSection);
    return currentSectionQuestions.every((q) => isQuestionAnswered(q, answers[q.id]));
  };

  const navigateQuestion = (direction: 'next' | 'prev') => {
    if (!attempt) return;

    const currentQ = questions[currentQuestionIndex];
    if (!currentQ) return;

    const currentSectionIdToUse = selectedSectionId || currentQ.sectionId;
    const currentSectionType = getCurrentSectionType(currentSectionIdToUse, attempt, questions);
    const filtered = getFilteredQuestions(questions, currentSectionIdToUse, currentSectionType);

    const currentFilteredIndex = filtered.findIndex((q) => q.id === currentQ.id);

    if (direction === 'next') {
      if (currentFilteredIndex < filtered.length - 1) {
        const nextFilteredQuestion = filtered[currentFilteredIndex + 1];
        const nextIndex = questions.findIndex((q) => q.id === nextFilteredQuestion.id);
        if (nextIndex !== -1) {
          setCurrentQuestionIndex(nextIndex);
        }
      }
    } else {
      if (currentFilteredIndex > 0) {
        const prevFilteredQuestion = filtered[currentFilteredIndex - 1];
        const prevIndex = questions.findIndex((q) => q.id === prevFilteredQuestion.id);
        if (prevIndex !== -1) {
          setCurrentQuestionIndex(prevIndex);
        }
      }
    }
  };

  const handleQuestionClick = (index: number) => {
    const targetQuestion = questions[index];
    if (!targetQuestion) return;

    if (!canEnterSection(targetQuestion.sectionId)) {
      return;
    }

    setCurrentQuestionIndex(index);
  };

  return {
    navigateQuestion,
    handleQuestionClick,
  };
}
