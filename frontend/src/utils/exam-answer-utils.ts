import { type Question } from '@/types/exam';
import { QType } from '@/types';

/** Answer data shaped as it is stored locally and sent to the API. */
export type StoredAnswer = {
  chosenOptionIds?: string[];
  code?: string;
  language?: string;
  textAnswer?: string;
  text?: string;
  [key: string]: unknown;
};

/** Answer map keyed by question id. */
export type AnswerMap = Record<string, StoredAnswer>;

/**
 * Determines whether an answer contains user input for the given question.
 *
 * @param question - Question the answer belongs to.
 * @param answer - Answer value from the local answer map.
 * @returns `true` when the answer is considered complete.
 */
export function isQuestionAnswered(question: Question, answer: StoredAnswer | undefined): boolean {
  if (!answer) return false;

  if (question.type === QType.MCQ) {
    return Array.isArray(answer.chosenOptionIds) && answer.chosenOptionIds.length > 0;
  }

  if (question.type === QType.CODING || question.type === QType.SQL) {
    return typeof answer.code === 'string' && answer.code.trim().length > 0;
  }

  if (question.type === QType.ESSAY) {
    return typeof answer.textAnswer === 'string' && answer.textAnswer.trim().length > 0;
  }

  return false;
}

/**
 * Resolves the questions that belong to an exam section.
 *
 * Prefers the explicit `sectionQuestions` relationship and falls back to the
 * question's `sectionId` when that relationship is absent.
 *
 * @param questions - All questions loaded for the attempt.
 * @param section - Section definition from the exam.
 * @returns Questions belonging to the section, in their original order.
 */
export function getQuestionsInSection(
  questions: Question[],
  section: {
    id: string;
    sectionQuestions?: Array<{ questionId: string; order?: number }>;
  },
): Question[] {
  const sectionQuestionIds = section.sectionQuestions?.map((sq) => sq.questionId) || [];
  if (sectionQuestionIds.length > 0) {
    return questions.filter((q) => sectionQuestionIds.includes(q.id));
  }

  return questions.filter((q) => q.sectionId === section.id);
}

/**
 * Checks whether every question in a section has a complete answer.
 *
 * @param questions - All questions loaded for the attempt.
 * @param section - Section definition from the exam.
 * @param answers - Current answer map.
 * @returns `true` when the section has no questions or all are answered.
 */
export function isSectionCompleted(
  questions: Question[],
  section: {
    id: string;
    sectionQuestions?: Array<{ questionId: string; order?: number }>;
  },
  answers: AnswerMap,
): boolean {
  const sectionQuestions = getQuestionsInSection(questions, section);
  if (sectionQuestions.length === 0) return true;
  return sectionQuestions.every((q) => isQuestionAnswered(q, answers[q.id]));
}
