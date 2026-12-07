import { useState, useEffect, useMemo } from 'react';
import { type Question, type Attempt } from '@/types/exam';
import { QType } from '@/types';
import {
  getQuestionsInSection,
  isSectionCompleted,
  type AnswerMap,
} from '@/utils/exam-answer-utils';

/**
 * Manages the active exam section and resolves which questions belong to each
 * section.
 *
 * Section membership is inferred in three ways, in priority order: the explicit
 * `sectionQuestions` relationship, the question's `sectionId`, and finally the
 * question type suggested by the section title.
 *
 * @param attempt - Attempt being taken.
 * @param questions - Questions in display order.
 * @param currentQuestionIndex - Index of the current question.
 * @param setCurrentQuestionIndex - Setter for the current question index.
 * @param answers - Current answer map used for lock checks.
 * @returns The selected section, section summaries, and the section-change
 * handler.
 */
export function useSectionNavigation(
  attempt: Attempt | null,
  questions: Question[],
  currentQuestionIndex: number,
  setCurrentQuestionIndex: (index: number) => void,
  answers: AnswerMap,
) {
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);

  useEffect(() => {
    if (questions.length > 0 && !selectedSectionId) {
      const firstQuestion = questions[0];
      if (firstQuestion.sectionId) {
        setSelectedSectionId(firstQuestion.sectionId);
      }
    }
  }, [questions, selectedSectionId]);

  useEffect(() => {
    if (questions.length > 0 && currentQuestionIndex < questions.length) {
      const currentQ = questions[currentQuestionIndex];
      if (currentQ?.sectionId && currentQ.sectionId !== selectedSectionId) {
        setSelectedSectionId(currentQ.sectionId);
      }
    }
  }, [currentQuestionIndex, questions.length, selectedSectionId]);

  useEffect(() => {
    if (selectedSectionId && questions.length > 0 && currentQuestionIndex < questions.length) {
      const currentQ = questions[currentQuestionIndex];
      if (currentQ && currentQ.sectionId !== selectedSectionId) {
        const sectionQuestions = questions.filter((q) => q.sectionId === selectedSectionId);
        if (sectionQuestions.length > 0) {
          const firstQuestion = sectionQuestions[0];
          const targetIndex = questions.findIndex((q) => q.id === firstQuestion.id);
          if (targetIndex !== -1 && targetIndex !== currentQuestionIndex) {
            setCurrentQuestionIndex(targetIndex);
          }
        }
      }
    }
  }, [selectedSectionId, questions, currentQuestionIndex, setCurrentQuestionIndex]);

  const sectionsWithQuestions = useMemo(() => {
    return (
      attempt?.exam.sections?.map((section) => {
        let questionIds: string[] = [];

        if (section.sectionQuestions && section.sectionQuestions.length > 0) {
          questionIds = section.sectionQuestions.map((sq) => sq.questionId);
        } else {
          const sectionQuestions = questions.filter((q) => q.sectionId === section.id);
          if (sectionQuestions.length > 0) {
            questionIds = sectionQuestions.map((q) => q.id);
          } else {
            const sectionTitle = section.title.toLowerCase();
            let targetType: QType | null = null;

            if (sectionTitle.includes('coding') || sectionTitle.includes('code')) {
              targetType = QType.CODING;
            } else if (
              sectionTitle.includes('mcq') ||
              sectionTitle.includes('multiple choice') ||
              sectionTitle.includes('choice')
            ) {
              targetType = QType.MCQ;
            } else if (sectionTitle.includes('essay') || sectionTitle.includes('written')) {
              targetType = QType.ESSAY;
            }

            if (targetType) {
              questionIds = questions.filter((q) => q.type === targetType).map((q) => q.id);
            }
          }
        }

        return {
          id: section.id,
          title: section.title,
          order: section.order,
          questionIds,
        };
      }) || []
    );
  }, [attempt?.exam.sections, questions]);

  const handleSectionChange = (sectionId: string) => {
    if (!sectionId) return;

    const section = attempt?.exam?.sections?.find((s) => s.id === sectionId);
    if (!section) return;

    const policy = attempt?.exam?.sectionLockPolicy;
    const sortedSections = [...(attempt?.exam?.sections || [])].sort((a, b) => a.order - b.order);
    const currentQuestion = questions[currentQuestionIndex];
    const effectiveCurrentSectionId = selectedSectionId || currentQuestion?.sectionId;
    const currentSection = sortedSections.find((s) => s.id === effectiveCurrentSectionId);

    if ((policy === 'LINEAR_NO_BACKTRACK' || policy === 'LOCK_ON_COMPLETE') && currentSection) {
      const targetIndex = sortedSections.findIndex((s) => s.id === sectionId);
      const currentIndex = sortedSections.findIndex((s) => s.id === currentSection.id);

      if (targetIndex < currentIndex) {
        return;
      }

      // Only allow moving to next section in sequence, and only after completing current section.
      if (targetIndex > currentIndex) {
        if (targetIndex !== currentIndex + 1) {
          return;
        }
        if (!isSectionCompleted(questions, currentSection, answers)) {
          return;
        }
      }
    }

    let sectionQuestions = getQuestionsInSection(questions, section);

    if (sectionQuestions.length === 0) {
      sectionQuestions = questions.filter((q) => q.sectionId === sectionId);
      if (sectionQuestions.length === 0) {
        sectionQuestions = questions.filter((q) => String(q.sectionId) === String(sectionId));
      }
    }

    if (sectionQuestions.length === 0) {
      const sectionTitle = section.title.toLowerCase();
      let targetType: QType | null = null;

      if (sectionTitle.includes('coding') || sectionTitle.includes('code')) {
        targetType = QType.CODING;
      } else if (
        sectionTitle.includes('mcq') ||
        sectionTitle.includes('multiple choice') ||
        sectionTitle.includes('choice')
      ) {
        targetType = QType.MCQ;
      } else if (sectionTitle.includes('essay') || sectionTitle.includes('written')) {
        targetType = QType.ESSAY;
      }

      if (targetType) {
        sectionQuestions = questions.filter((q) => q.type === targetType);
      }
    }

    if (sectionQuestions.length === 0) return;

    const firstQuestion = sectionQuestions[0];
    const targetIndex = questions.findIndex((q) => q.id === firstQuestion.id);

    if (targetIndex !== -1) {
      setSelectedSectionId(sectionId);
      setCurrentQuestionIndex(targetIndex);
    }
  };

  return {
    selectedSectionId,
    setSelectedSectionId,
    sectionsWithQuestions,
    handleSectionChange,
  };
}
