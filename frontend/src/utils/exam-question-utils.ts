import { QType } from '@/types';
import { type Question, type Attempt } from '@/types/exam';

/**
 * Filters questions to those visible in the selected section.
 *
 * Coding sections intentionally include both `CODING` and `SQL` questions.
 *
 * @param questions - All questions in the attempt.
 * @param currentSectionId - Selected section id, if any.
 * @param currentSectionType - Question type associated with the section.
 * @returns Questions shown for the section, or all questions when no section is
 * selected.
 */
export function getFilteredQuestions(
  questions: Question[],
  currentSectionId: string | undefined,
  currentSectionType: QType | undefined,
): Question[] {
  if (currentSectionId && currentSectionType) {
    // Special handling for Coding questions - show both CODING and SQL
    if (currentSectionType === QType.CODING || currentSectionType === QType.SQL) {
      return questions.filter(
        (q) =>
          q.sectionId === currentSectionId && (q.type === QType.CODING || q.type === QType.SQL),
      );
    }
    return questions.filter(
      (q) => q.sectionId === currentSectionId && q.type === currentSectionType,
    );
  }
  return questions;
}

/**
 * Finds essay questions within the filtered list and maps them to their index
 * in the full question array.
 *
 * @param filteredQuestions - Questions visible in the current section.
 * @param allQuestions - All questions in the attempt.
 * @returns Essay question ids and their indexes in `allQuestions`.
 */
export function getEssayQuestions(
  filteredQuestions: Question[],
  allQuestions: Question[],
): Array<{ id: string; index: number }> {
  return filteredQuestions
    .map((q) => {
      const originalIndex = allQuestions.findIndex((origQ) => origQ.id === q.id);
      return { id: q.id, index: originalIndex, type: q.type };
    })
    .filter((q) => q.type === QType.ESSAY)
    .map((q) => ({ id: q.id, index: q.index }));
}

/**
 * Resolves the question type used by a section.
 *
 * @param currentSectionId - Selected section id.
 * @param attempt - Attempt containing the exam sections.
 * @param questions - Questions loaded for the attempt.
 * @returns The type of the first question in the section, or `undefined` when
 * it cannot be determined.
 */
export function getCurrentSectionType(
  currentSectionId: string | undefined,
  attempt: Attempt | null,
  questions: Question[],
): QType | undefined {
  if (!currentSectionId || !attempt?.exam.sections) return undefined;

  const currentSection = attempt.exam.sections.find((s) => s.id === currentSectionId);
  if (!currentSection) return undefined;

  return questions.find((q) => q.sectionId === currentSectionId)?.type;
}
