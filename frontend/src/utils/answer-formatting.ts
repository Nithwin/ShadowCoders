import { QType } from '@/types';
import { type Question } from '@/types/exam';

/** Answer value as entered in the exam UI. */
export type AnswerData = {
  chosenOptionIds?: string[];
  code?: string;
  language?: string;
  textAnswer?: string;
  text?: string;
  [key: string]: unknown;
};

/** Answer payload accepted by the responses endpoint. */
export type FormattedAnswer = {
  chosenOptionIds?: string[];
  code?: string;
  language?: string;
  textAnswer?: string;
} | null;

/**
 * Normalizes a UI answer into the payload expected by the responses endpoint.
 *
 * @param question - Question the answer belongs to.
 * @param answerData - Raw answer from the UI.
 * @returns The API payload, or `null` for missing answers or unsupported types.
 */
export function formatAnswerForSubmission(
  question: Question,
  answerData?: AnswerData,
): FormattedAnswer {
  if (!answerData) return null;

  if (question.type === QType.MCQ) {
    const chosenOptionIds = answerData.chosenOptionIds || [];
    return { chosenOptionIds };
  } else if (question.type === QType.CODING) {
    const code = answerData.code || '';
    const language = answerData.language || 'javascript';
    return {
      code: code.trim(),
      language: language,
    };
  } else if (question.type === QType.ESSAY) {
    const textAnswer = answerData.textAnswer || answerData.text || '';
    return {
      textAnswer: textAnswer.trim(),
    };
  }

  return null;
}

/**
 * Normalizes an answer for localStorage and initial form state.
 *
 * @param question - Question the answer belongs to.
 * @param existingAnswer - Previously stored answer.
 * @returns The normalized answer, or `null` when no answer exists.
 */
export function formatAnswerForStorage(
  question: Question,
  existingAnswer?: AnswerData,
): AnswerData | null {
  if (!existingAnswer) return null;

  if (question.type === QType.MCQ) {
    return {
      chosenOptionIds: existingAnswer.chosenOptionIds || [],
    };
  } else if (question.type === QType.CODING) {
    return {
      code: existingAnswer.code || '',
      language: existingAnswer.language || 'javascript',
    };
  } else if (question.type === QType.ESSAY) {
    return {
      textAnswer: existingAnswer.textAnswer || existingAnswer.text || '',
    };
  }

  return existingAnswer;
}
