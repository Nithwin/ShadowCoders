import { z } from 'zod';
import { QType } from '@/types';

const pointsSchema = z
  .union([z.number(), z.string()])
  .transform((val) => {
    const num = typeof val === 'string' ? Number(val) : val;
    if (isNaN(num)) throw new Error('Points must be a valid number');
    return num;
  })
  .pipe(z.number().positive('Points must be positive'));

const optionalPositiveInt = z
  .union([z.number(), z.string()])
  .optional()
  .transform((val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    const num = typeof val === 'string' ? Number(val) : val;
    return isNaN(num) ? undefined : num;
  })
  .pipe(z.number().int().positive().optional());

const optionsSchema = z
  .array(
    z.object({
      id: z.string(),
      text: z.string().min(1, 'Option text is required'),
    }),
  )
  .min(2, 'At least 2 options required')
  .max(8, 'Maximum 8 options allowed');

const correctOptionIdsSchema = z.array(z.string()).min(1, 'At least one correct answer required');

/** Zod schema for manually creating a multiple-choice question. */
export const mcqQuestionSchema = z.object({
  type: z.literal(QType.MCQ),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  options: optionsSchema,
  correctOptionIds: correctOptionIdsSchema,
});

/** Zod schema for manually creating a coding question, including test cases. */
export const codingQuestionSchema = z.object({
  type: z.literal(QType.CODING),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  starterCode: z.string().optional(),
  language: z.string().optional(),
  config: z
    .object({
      ddl: z.string().optional(),
      forbiddenKeywords: z.string().optional(),
    })
    .optional(),
  testcases: z
    .array(
      z.object({
        input: z.string(),
        expectedOutput: z.string().min(1, 'Expected output is required'),
        isHidden: z.boolean().default(false),
        timeoutMs: z.number().int().positive().default(2000),
      }),
    )
    .min(1, 'At least one test case required'),
});

/** Zod schema for manually creating a fill-in-the-blank question. */
export const fillQuestionSchema = z.object({
  type: z.literal(QType.FILL),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  acceptedAnswers: z.string().min(1, 'At least one accepted answer is required'),
  caseSensitive: z.boolean().optional(),
});

/** Zod schema for manually creating a SQL question. */
export const sqlQuestionSchema = z.object({
  type: z.literal(QType.SQL),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  starterCode: z.string().optional(),
  language: z.literal('sql'),
  config: z
    .object({
      ddl: z.string().min(1, 'SQL schema is required'),
      forbiddenKeywords: z.string().optional(),
    })
    .optional(),
  testcases: z
    .array(
      z.object({
        input: z.string(),
        expectedOutput: z.string().min(1, 'Expected output is required'),
        isHidden: z.boolean().default(false),
        timeoutMs: z.number().int().positive().default(2000),
      }),
    )
    .min(1, 'At least one test case required'),
});

/** Zod schema for manually creating an essay question. */
export const essayQuestionSchema = z.object({
  type: z.literal(QType.ESSAY),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  wordLimit: optionalPositiveInt,
});

/** Zod schema for manually creating a listening question with audio. */
export const listeningQuestionSchema = z.object({
  type: z.literal(QType.LISTENING),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  options: optionsSchema,
  correctOptionIds: correctOptionIdsSchema,
  mediaAssetId: z.string().min(1, 'Audio file is required'),
  maxListenCount: optionalPositiveInt,
});

/** Zod schema for manually creating a speaking question. */
export const speakingQuestionSchema = z.object({
  type: z.literal(QType.SPEAKING),
  prompt: z.string().min(1, 'Prompt is required'),
  points: pointsSchema,
  maxDurationSec: optionalPositiveInt,
  maxReattempts: z
    .union([z.number(), z.string()])
    .optional()
    .transform((val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      const num = typeof val === 'string' ? Number(val) : val;
      return isNaN(num) ? undefined : num;
    })
    .pipe(z.number().int().nonnegative().optional()),
});

/** Discriminated union covering every question type the manual form supports. */
export const questionFormSchema = z.discriminatedUnion('type', [
  mcqQuestionSchema,
  codingQuestionSchema,
  sqlQuestionSchema,
  fillQuestionSchema,
  essayQuestionSchema,
  listeningQuestionSchema,
  speakingQuestionSchema,
]);

/** Raw form values accepted by the manual question form before validation. */
export type QuestionFormInput = z.input<typeof questionFormSchema>;

/** Keywords offered as quick toggles when restricting coding submissions. */
export const RESTRICTED_KEYWORD_OPTIONS = [
  'sort',
  'reverse',
  'split',
  'eval',
  'exec',
  'system',
  'subprocess',
  'fetch',
  'axios',
  'requests',
];

/**
 * Splits a comma-separated keyword string into trimmed, non-empty entries.
 *
 * @param value - Raw comma-separated keyword input.
 * @returns The normalized keyword list.
 */
export const normalizeKeywordList = (value?: string) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
