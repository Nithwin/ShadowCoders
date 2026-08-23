import { api } from '@/lib/api';
import { Attempt, Question } from '@/types/exam';

export async function fetchAttemptData(attemptId: string) {
  const res = await api.get(`/student/attempts/${attemptId}`);
  return res.data as Attempt;
}

export async function fetchQuestionsData(attemptId: string, attemptData: Attempt): Promise<Question[]> {
  // Build a map of questionId to sectionId from exam sections
  const questionToSectionMap = new Map<string, string>();
  if (attemptData.exam?.sections) {
    attemptData.exam.sections.forEach((section) => {
      section.sectionQuestions?.forEach((sq) => {
        questionToSectionMap.set(sq.questionId, section.id);
      });
    });
  }

  const rawQuestions = attemptData.exam?.questions || [];

  const fetchedQuestions = rawQuestions.map((q: any) => {
    let parsedOptions = q.options;
    if (typeof q.options === 'string') {
      try {
        parsedOptions = JSON.parse(q.options);
      } catch (e) {
        parsedOptions = [];
      }
    }

    let parsedTestcases = q.testcases;
    if (typeof q.testcases === 'string') {
      try {
        parsedTestcases = JSON.parse(q.testcases);
      } catch (e) {
        parsedTestcases = [];
      }
    }

    return {
      ...q,
      options: parsedOptions,
      testcases: parsedTestcases,
      sectionId: questionToSectionMap.get(q.id),
    };
  }) as Question[];

  fetchedQuestions.sort((a, b) => (a.order || 0) - (b.order || 0));
  return fetchedQuestions;
}

export function mergeAnswersFromResponses(
  localStorageAnswers: Record<string, { [key: string]: unknown }>,
  responses: Attempt['responses']
): Record<string, { [key: string]: unknown }> {
  const mergedAnswers = { ...localStorageAnswers };

  responses?.forEach((r: any) => {
    const questionAnswer: Record<string, unknown> = {};

    if (r.chosenOptionIds) {
      if (typeof r.chosenOptionIds === 'string') {
        try {
          questionAnswer.chosenOptionIds = JSON.parse(r.chosenOptionIds);
        } catch (e) {
          questionAnswer.chosenOptionIds = [];
        }
      } else if (Array.isArray(r.chosenOptionIds)) {
        questionAnswer.chosenOptionIds = r.chosenOptionIds;
      }
    }

    if (r.code !== undefined && r.code !== null) {
      questionAnswer.code = r.code;
    }
    if (r.language !== undefined && r.language !== null) {
      questionAnswer.language = r.language;
    }
    if (r.textAnswer !== undefined && r.textAnswer !== null) {
      questionAnswer.textAnswer = r.textAnswer;
      questionAnswer.text = r.textAnswer;
    }

    // Fallback if r.answer object is directly provided
    if (r.answer && typeof r.answer === 'object' && Object.keys(r.answer).length > 0) {
      Object.assign(questionAnswer, r.answer);
    }

    if (Object.keys(questionAnswer).length > 0) {
      mergedAnswers[r.questionId] = {
        ...(mergedAnswers[r.questionId] || {}),
        ...questionAnswer,
      };
    }
  });

  return mergedAnswers;
}
