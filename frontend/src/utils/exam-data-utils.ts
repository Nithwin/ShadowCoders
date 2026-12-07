import { api } from '@/lib/api';
import { type Attempt, type Question } from '@/types/exam';

/**
 * Fetches an attempt and its exam metadata.
 *
 * @param attemptId - Attempt to load.
 * @returns The attempt as returned by the API.
 */
export async function fetchAttemptData(attemptId: string) {
  const res = await api.get(`/student/attempts/${attemptId}`);
  return res.data as Attempt;
}

/**
 * Fetches the questions for an in-progress attempt in the student's randomized
 * order.
 *
 * Questions are fetched individually so the server can enforce order and
 * access, then annotated with their section id and sorted by display order.
 *
 * @param attemptId - Attempt being loaded.
 * @param attemptData - Attempt metadata containing the order map and sections.
 * @returns Questions in display order.
 */
export async function fetchQuestionsData(
  attemptId: string,
  attemptData: Attempt,
): Promise<Question[]> {
  // Build a map of questionId to sectionId from exam sections
  const questionToSectionMap = new Map<string, string>();
  if (attemptData.exam.sections) {
    attemptData.exam.sections.forEach((section) => {
      section.sectionQuestions.forEach((sq) => {
        questionToSectionMap.set(sq.questionId, section.id);
      });
    });
  }

  const questionIds =
    attemptData.orderMap ||
    attemptData.exam.questions.map((q: { id: string; order: number }) => q.id);

  const questionPromises = questionIds.map((questionId: string) =>
    api.get(`/student/attempts/${attemptId}/question/${questionId}`),
  );

  const questionResponses = await Promise.all(questionPromises);
  const fetchedQuestions = questionResponses.map((res) => ({
    ...res.data,
    sectionId: questionToSectionMap.get(res.data.id),
  })) as Question[];

  fetchedQuestions.sort((a, b) => (a.order || 0) - (b.order || 0));
  return fetchedQuestions;
}

/**
 * Merges locally cached answers with answers stored on the server.
 *
 * Server answers win when both sources contain an answer for the same question.
 *
 * @param localStorageAnswers - Answers loaded from localStorage.
 * @param responses - Responses returned with the attempt.
 * @returns Combined answer map.
 */
export function mergeAnswersFromResponses(
  localStorageAnswers: Record<string, { [key: string]: unknown }>,
  responses: Attempt['responses'],
): Record<string, { [key: string]: unknown }> {
  const mergedAnswers = { ...localStorageAnswers };

  responses?.forEach((r) => {
    if (r.answer && typeof r.answer === 'object' && Object.keys(r.answer).length > 0) {
      mergedAnswers[r.questionId] = r.answer;
    }
  });

  return mergedAnswers;
}
