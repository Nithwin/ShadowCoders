import { z } from 'zod';

/** Exam section including its ordered question assignments. */
export type Section = {
  id: string;
  title: string;
  description: string | null;
  order: number;
  durationMins: number | null;
  questions: Array<{
    questionId: string;
    order: number;
    question: {
      id: string;
      type: string;
      prompt: string | null;
      points: number;
      order: number;
    };
  }>;
};

/** Question that can be assigned to a section. */
export type Question = {
  id: string;
  type: string;
  prompt: string | null;
  points: number;
  order: number;
};

/**
 * Validates and normalizes the create/edit section form. Order must be a
 * positive integer and duration is optional.
 */
export const createSectionSchema = z.object({
  title: z.string().min(3, 'Section title must be at least 3 characters'),
  order: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === 'string' ? Number(val) : val;
      if (isNaN(num)) throw new Error('Order must be a valid number');
      return num;
    })
    .pipe(z.number().int().min(1, 'Order must be 1 or greater')),
  description: z.string().optional(),
  durationMins: z
    .union([z.number(), z.string()])
    .optional()
    .transform((val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      const num = typeof val === 'string' ? Number(val) : val;
      return isNaN(num) ? undefined : num;
    })
    .pipe(z.number().int().positive().optional()),
});

/** Raw form values accepted by the section form before schema transforms. */
export type SectionFormData = z.input<typeof createSectionSchema>;
