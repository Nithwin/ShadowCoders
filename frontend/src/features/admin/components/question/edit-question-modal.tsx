'use client';

import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { QType } from '@/types';
import { Eye, Loader2, Save } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Modal from '@/components/ui/modal';
import { api } from '@/lib/api';
import ViewQuestionModal from './view-question-modal';
import {
  EditCodingFields,
  EditEssayFields,
  EditMcqFields,
  normalizeKeywordList,
} from './edit-question-modal/edit-question-fields';

const mcqQuestionSchema = z.object({
  type: z.literal(QType.MCQ),
  prompt: z.string().min(1, 'Prompt is required'),
  points: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === 'string' ? Number(val) : val;
      if (isNaN(num)) throw new Error('Points must be a valid number');
      return num;
    })
    .pipe(z.number().positive('Points must be positive')),
  options: z
    .array(
      z.object({
        id: z.string(),
        text: z.string().min(1, 'Option text is required'),
      }),
    )
    .min(2, 'At least 2 options required')
    .max(8, 'Maximum 8 options allowed'),
  correctOptionIds: z.array(z.string()).min(1, 'At least one correct answer required'),
});

const codingQuestionSchema = z.object({
  type: z.literal(QType.CODING),
  prompt: z.string().min(1, 'Prompt is required'),
  points: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === 'string' ? Number(val) : val;
      if (isNaN(num)) throw new Error('Points must be a valid number');
      return num;
    })
    .pipe(z.number().positive('Points must be positive')),
  starterCode: z.string().optional(),
  config: z
    .object({
      ddl: z.string().optional(),
      forbiddenKeywords: z.string().optional(),
    })
    .optional(),
  testcases: z
    .array(
      z.object({
        input: z.string().min(1, 'Input is required'),
        expectedOutput: z.string().min(1, 'Expected output is required'),
        isHidden: z.boolean().default(false),
        timeoutMs: z.number().int().positive().default(2000),
      }),
    )
    .min(1, 'At least one test case required'),
});

const fillQuestionSchema = z.object({
  type: z.literal(QType.FILL),
  prompt: z.string().min(1, 'Prompt is required'),
  points: z
    .union([z.number(), z.string()])
    .transform((val) => Number(val))
    .pipe(z.number().positive('Points must be positive')),
  acceptedAnswers: z.string().min(1, 'At least one accepted answer is required'),
  caseSensitive: z.boolean().optional(),
});

const sqlQuestionSchema = z.object({
  type: z.literal(QType.SQL),
  prompt: z.string().min(1, 'Prompt is required'),
  points: z
    .union([z.number(), z.string()])
    .transform((val) => Number(val))
    .pipe(z.number().positive('Points must be positive')),
  starterCode: z.string().optional(),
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

const essayQuestionSchema = z.object({
  type: z.literal(QType.ESSAY),
  prompt: z.string().min(1, 'Prompt is required'),
  points: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === 'string' ? Number(val) : val;
      if (isNaN(num)) throw new Error('Points must be a valid number');
      return num;
    })
    .pipe(z.number().positive('Points must be positive')),
  wordLimit: z
    .union([z.number(), z.string()])
    .optional()
    .transform((val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      const num = typeof val === 'string' ? Number(val) : val;
      return isNaN(num) ? undefined : num;
    })
    .pipe(z.number().int().positive().optional()),
});

const questionSchema = z.discriminatedUnion('type', [
  mcqQuestionSchema,
  codingQuestionSchema,
  sqlQuestionSchema,
  fillQuestionSchema,
  essayQuestionSchema,
]);

type QuestionFormData = z.input<typeof questionSchema>;

interface EditQuestionModalProps {
  question: {
    id: string;
    type: QType;
    prompt: string | null;
    points: number;
    options?: Array<{ id: string; text: string }>;
    correctOptionIds?: string[];
    testcases?: Array<{
      input: string;
      expectedOutput: string;
      isHidden: boolean;
      timeoutMs: number;
    }>;
    starterCode?: string | null;
    wordLimit?: number | null;
    config?: any;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Modal for editing an existing MCQ, coding or essay question.
 *
 * @param props - Component props.
 * @param props.question - Question being edited.
 * @param props.open - Whether the modal is visible.
 * @param props.onOpenChange - Called when visibility changes.
 * @param props.onSuccess - Called after the question is saved.
 * @returns The edit-question modal.
 */
export default function EditQuestionModal({
  question,
  open,
  onOpenChange,
  onSuccess,
}: EditQuestionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<QuestionFormData>({
    resolver: zodResolver(questionSchema),
    defaultValues: {
      type: question.type as any,
      prompt: question.prompt || '',
      points: question.points,
      ...(question.type === QType.MCQ && {
        options: question.options || [],
        correctOptionIds: question.correctOptionIds || [],
      }),
      ...((question.type === QType.CODING || question.type === QType.SQL) && {
        starterCode: question.starterCode || '',
        testcases: question.testcases || [],
        config: question.config || {},
      }),
      ...(question.type === QType.FILL && {
        acceptedAnswers: Array.isArray(question.config?.acceptedAnswers)
          ? question.config.acceptedAnswers.join('\n')
          : '',
        caseSensitive: Boolean(question.config?.caseSensitive),
      }),
      ...(question.type === QType.ESSAY && {
        wordLimit: question.wordLimit || undefined,
      }),
    },
  });

  const questionType = watch('type');
  const previewQuestion = (() => {
    const config = { ...(watch('config') || {}) } as Record<string, unknown>;
    if (questionType === QType.FILL) {
      config.acceptedAnswers = (watch('acceptedAnswers') || '')
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
      config.caseSensitive = Boolean(watch('caseSensitive'));
    }
    return {
      id: question.id,
      order: 1,
      type: questionType,
      prompt: watch('prompt') || '',
      points: Number(watch('points')) || 0,
      options: watch('options') || [],
      correctOptionIds: watch('correctOptionIds') || [],
      starterCode: watch('starterCode') || '',
      testcases: watch('testcases') || [],
      wordLimit: watch('wordLimit') || undefined,
      config,
    } as any;
  })();
  const watchedStarterCode = watch('starterCode') || '';
  const watchedForbiddenKeywords = watch('config.forbiddenKeywords') || '';
  const selectedForbiddenKeywords = useMemo(
    () => new Set(normalizeKeywordList(watchedForbiddenKeywords).map((k) => k.toLowerCase())),
    [watchedForbiddenKeywords],
  );

  const {
    fields: optionFields,
    append: appendOption,
    remove: removeOption,
  } = useFieldArray({
    control,
    name: 'options',
  });

  const {
    fields: testcaseFields,
    append: appendTestcase,
    remove: removeTestcase,
  } = useFieldArray({
    control,
    name: 'testcases',
  });

  const correctOptionIds = watch('correctOptionIds') || [];

  const toggleCorrectOption = (optionId: string) => {
    const current = correctOptionIds || [];
    const newCorrectOptions = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    setValue('correctOptionIds', newCorrectOptions, { shouldValidate: true });
  };

  const toggleForbiddenKeyword = (keyword: string) => {
    const current = normalizeKeywordList(watch('config.forbiddenKeywords'));
    const currentLower = new Set(current.map((item) => item.toLowerCase()));

    const updated = currentLower.has(keyword.toLowerCase())
      ? current.filter((item) => item.toLowerCase() !== keyword.toLowerCase())
      : [...current, keyword];

    setValue('config.forbiddenKeywords', updated.join(', '), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  useEffect(() => {
    if (open && question) {
      let testcases = question.testcases || [];
      if (typeof testcases === 'string') {
        try {
          testcases = JSON.parse(testcases);
        } catch (e) {
          console.error('Failed to parse testcases:', e);
          testcases = [];
        }
      }

      if (!Array.isArray(testcases)) {
        testcases = [];
      }

      testcases = testcases.map((tc: Record<string, unknown>) => ({
        input: String(tc.input || ''),
        expectedOutput: String(tc.expectedOutput || ''),
        isHidden: tc.isHidden !== undefined ? Boolean(tc.isHidden) : false,
        timeoutMs: tc.timeoutMs ? Number(tc.timeoutMs) : 2000,
      }));

      const options = Array.isArray(question.options) ? question.options : [];
      const correctOptionIds = Array.isArray(question.correctOptionIds)
        ? question.correctOptionIds
        : [];

      reset({
        type: question.type as any,
        prompt: question.prompt || '',
        points: question.points,
        ...(question.type === QType.MCQ && {
          options: options,
          correctOptionIds: correctOptionIds,
        }),
        ...((question.type === QType.CODING || question.type === QType.SQL) && {
          starterCode: question.starterCode || '',
          testcases: testcases,
          config: question.config || {},
        }),
        ...(question.type === QType.FILL && {
          acceptedAnswers: Array.isArray(question.config?.acceptedAnswers)
            ? question.config.acceptedAnswers.join('\n')
            : '',
          caseSensitive: Boolean(question.config?.caseSensitive),
        }),
        ...(question.type === QType.ESSAY && {
          wordLimit: question.wordLimit || undefined,
        }),
      } as QuestionFormData);
      setApiError(null);
    }
  }, [open, question, reset]);

  const onSubmit = async (data: QuestionFormData) => {
    setIsSubmitting(true);
    setApiError(null);

    try {
      const validatedData = questionSchema.parse(data);

      const updateData: Record<string, unknown> = {
        prompt: validatedData.prompt,
        points: validatedData.points,
      };

      if (validatedData.type === QType.MCQ) {
        updateData.options = validatedData.options || [];
        updateData.correctOptionIds = validatedData.correctOptionIds || [];
      } else if (validatedData.type === QType.CODING || validatedData.type === QType.SQL) {
        updateData.starterCode = validatedData.starterCode || null;

        const config: Record<string, string> = {};
        if (validatedData.config?.ddl?.trim()) {
          config.ddl = validatedData.config.ddl.trim();
        }
        if (validatedData.config?.forbiddenKeywords?.trim()) {
          config.forbiddenKeywords = validatedData.config.forbiddenKeywords.trim();
        }
        updateData.config = config;

        if (
          validatedData.testcases &&
          Array.isArray(validatedData.testcases) &&
          validatedData.testcases.length > 0
        ) {
          updateData.testcases = validatedData.testcases
            .filter(
              (tc) =>
                tc &&
                tc.input &&
                tc.expectedOutput &&
                String(tc.input).trim() &&
                String(tc.expectedOutput).trim(),
            )
            .map((tc) => ({
              input: String(tc.input || '').trim(),
              expectedOutput: String(tc.expectedOutput || '').trim(),
              isHidden: tc.isHidden !== undefined ? Boolean(tc.isHidden) : false,
              timeoutMs: tc.timeoutMs ? Number(tc.timeoutMs) : 2000,
            }));

          if (Array.isArray(updateData.testcases) && updateData.testcases.length === 0) {
            throw new Error(
              'Coding question must have at least one valid test case with both input and expected output',
            );
          }
        } else {
          console.error('❌ No testcases found in form data or testcases array is empty!', {
            testcases: validatedData.testcases,
            testcasesType: typeof validatedData.testcases,
            testcasesIsArray: Array.isArray(validatedData.testcases),
            testcasesLength: Array.isArray(validatedData.testcases)
              ? validatedData.testcases.length
              : 'not an array',
            fullData: validatedData,
          });
          throw new Error(
            'Coding question must have at least one test case. Please add test cases before saving.',
          );
        }
      } else if (validatedData.type === QType.FILL) {
        updateData.config = {
          acceptedAnswers: validatedData.acceptedAnswers
            .split(/[\n,]/)
            .map((item) => item.trim())
            .filter(Boolean),
          caseSensitive: Boolean(validatedData.caseSensitive),
        };
      } else if (validatedData.type === QType.ESSAY) {
        if (validatedData.wordLimit) {
          updateData.wordLimit = validatedData.wordLimit;
        }
      }

      await api.put(`/admin/questions/${question.id}`, updateData);

      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      console.error('Error updating question:', err);

      let errorMessage = 'Failed to update question. Please try again.';

      if (err.response?.data?.error?.message) {
        errorMessage = err.response.data.error.message;
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.message) {
        errorMessage = err.message;
      }

      setApiError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Edit question"
      size="full"
      maxHeight="90vh"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto pr-2 pb-20">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="md:col-span-3">
                <label className="block text-sm font-semibold text-foreground mb-2">
                  Question Type
                </label>
                <div className="w-full rounded-lg bg-muted/50 px-3 py-2 font-medium text-foreground">
                  {questionType}
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">
                  Points <span className="text-destructive">*</span>
                </label>
                <Input type="number" min="1" {...register('points')} placeholder="10" />
                {errors.points && (
                  <p className="mt-1 text-sm text-destructive">{errors.points.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Question Prompt <span className="text-destructive">*</span>
              </label>
              <textarea
                {...register('prompt')}
                rows={4}
                className="flex min-h-[100px] w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                placeholder="Enter the question prompt..."
              />
              {errors.prompt && (
                <p className="mt-1 text-sm text-destructive">{errors.prompt.message}</p>
              )}
            </div>

            {questionType === QType.MCQ && (
              <EditMcqFields
                register={register}
                errors={errors}
                watch={watch}
                optionFields={optionFields}
                correctOptionIds={correctOptionIds}
                onToggleCorrect={toggleCorrectOption}
                onAppendOption={() => appendOption({ id: `opt${Date.now()}`, text: '' })}
                onRemoveOption={removeOption}
              />
            )}

            {(questionType === QType.CODING || questionType === QType.SQL) && (
              <EditCodingFields
                register={register}
                errors={errors}
                watch={watch}
                starterCode={watchedStarterCode}
                selectedForbiddenKeywords={selectedForbiddenKeywords}
                testcaseFields={testcaseFields}
                onToggleForbiddenKeyword={toggleForbiddenKeyword}
                onAppendTestcase={() =>
                  appendTestcase({
                    input: '',
                    expectedOutput: '',
                    isHidden: false,
                    timeoutMs: 2000,
                  })
                }
                onRemoveTestcase={removeTestcase}
              />
            )}

            {questionType === QType.FILL && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">
                    Accepted answers <span className="text-destructive">*</span>
                  </label>
                  <textarea
                    rows={4}
                    {...register('acceptedAnswers')}
                    className="flex w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    placeholder="One accepted answer per line"
                  />
                  {'acceptedAnswers' in errors && errors.acceptedAnswers ? (
                    <p className="mt-1 text-sm text-destructive">
                      {errors.acceptedAnswers.message}
                    </p>
                  ) : null}
                </div>
                <label className="flex items-center gap-2 text-[12px] font-medium text-foreground">
                  <input
                    type="checkbox"
                    {...register('caseSensitive')}
                    className="h-3.5 w-3.5 accent-[var(--primary)]"
                  />
                  Answers are case-sensitive
                </label>
              </div>
            )}

            {questionType === QType.ESSAY && (
              <EditEssayFields register={register} errors={errors} />
            )}

            {apiError && (
              <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                <strong>Error:</strong> {apiError}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-shrink-0 flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            onClick={() => setShowPreview(true)}
            className="h-9 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white hover:bg-[#1b272d]"
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            Preview
          </Button>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="h-9 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground hover:bg-muted/70"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-9 min-w-[120px] rounded-lg px-3.5 text-[12px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save changes
              </>
            )}
          </Button>
        </div>
      </form>
      <ViewQuestionModal
        question={previewQuestion}
        open={showPreview}
        onOpenChange={setShowPreview}
      />
    </Modal>
  );
}
