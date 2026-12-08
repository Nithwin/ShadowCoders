'use client';

import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, useEffect } from 'react';
import { TimingMode, SectionLockPolicy } from '@/types';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FeedbackBanner } from '@/features/admin/components/exam/exam-feedback-banner';

/**
 * Programming languages selectable as allowed languages for coding questions.
 */
export const AVAILABLE_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python 3' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'csharp', label: 'C#' },
  { value: 'sql', label: 'SQL (SQLite)' },
];

/**
 * Zod schema for exam settings. Normalizes dates to ISO strings and enforces
 * start-before-end plus dynamic-mode requirements.
 */
export const examFormSchema = z
  .object({
    title: z.string().min(3, 'Title must be at least 3 characters'),
    description: z.string().optional(),
    startAt: z
      .string()
      .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid start date-time')
      .transform((v) => new Date(v).toISOString()),
    endAt: z
      .string()
      .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid end date-time')
      .transform((v) => new Date(v).toISOString()),
    durationMins: z.coerce.number().int().min(1, 'Duration must be positive'),
    timingMode: z.nativeEnum(TimingMode),
    sectionLockPolicy: z.nativeEnum(SectionLockPolicy),
    randomizeQuestions: z.boolean().optional(),
    negativeMarkPerWrong: z
      .union([z.string(), z.number()])
      .optional()
      .transform((val) => (val === '' || val === undefined ? undefined : Number(val)))
      .refine((val) => val === undefined || !isNaN(val), 'Invalid number'),
    maxAttempts: z
      .union([z.string(), z.number()])
      .optional()
      .transform((val) => (val === '' || val === undefined ? undefined : Number(val)))
      .refine(
        (val) => val === undefined || (!isNaN(val) && Number.isInteger(val) && val >= 0),
        'Must be a non-negative integer (0 for unlimited)',
      ),
    maxTabSwitches: z
      .union([z.string(), z.number(), z.null()])
      .optional()
      .transform((val) => {
        if (val === null) return null;
        return val === '' || val === undefined ? undefined : Number(val);
      })
      .refine(
        (val) =>
          val === undefined || val === null || (!isNaN(val) && Number.isInteger(val) && val >= 0),
        'Must be a non-negative integer (0 for unlimited)',
      ),
    allowedLanguages: z.array(z.string()).optional(),
    releaseResults: z.boolean().optional(),
    enableProctoring: z.boolean().optional(),
    mode: z.enum(['STANDARD', 'DYNAMIC']).default('STANDARD'),
    dynamicQuestionCount: z.coerce.number().int().optional(),
    generationPrompt: z.string().optional(),
    dynamicTopics: z.array(z.string()).optional(),
  })
  .refine((data) => new Date(data.startAt) < new Date(data.endAt), {
    message: 'Start time must be before end time',
    path: ['startAt'],
  })
  .refine(
    (data) => {
      if (data.mode !== 'DYNAMIC') return true;
      const hasCount =
        typeof data.dynamicQuestionCount === 'number' && data.dynamicQuestionCount >= 1;
      const hasTopics = Array.isArray(data.dynamicTopics) && data.dynamicTopics.length > 0;
      return hasCount && hasTopics;
    },
    {
      message: 'Dynamic mode requires questions per student and at least one topic.',
      path: ['dynamicTopics'],
    },
  );

/** Raw exam form values accepted before schema transformation. */
export type ExamFormInput = z.input<typeof examFormSchema>;
/** Validated exam payload produced by the schema. */
export type ExamForm = z.output<typeof examFormSchema>;

/**
 * Formats a date for an `<input type="datetime-local">` value in local time.
 *
 * @param date - Date to format.
 * @returns A `YYYY-MM-DDTHH:mm` string.
 */
export function localDateTimeValue(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/**
 * Converts an ISO date string into a local datetime-input value.
 *
 * @param isoString - ISO timestamp to convert.
 * @returns A `YYYY-MM-DDTHH:mm` string, or an empty string for invalid input.
 */
export function toDateTimeLocal(isoString: string): string {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '';
  const dateWithoutTimezone = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return dateWithoutTimezone.toISOString().slice(0, 16);
}

interface ExamFormProps {
  defaultValues?: Partial<ExamFormInput>;
  onSubmit: (data: ExamForm) => Promise<void>;
  isSubmitting?: boolean;
  apiError?: string | null;
  submitLabel?: string;
  showRandomize?: boolean;
  showNegativeMarking?: boolean;
}

import { ExamBasicInfo } from '@/features/admin/components/exam/components/exam-basic-info';
import { ExamTiming } from '@/features/admin/components/exam/components/exam-timing';
import { ExamSecurity } from '@/features/admin/components/exam/components/exam-security';
import { ExamSettings } from '@/features/admin/components/exam/components/exam-settings';
import {
  ExamFormTabs,
  type TabId,
} from '@/features/admin/components/exam/components/exam-form-tabs';

const STEP_ORDER: TabId[] = ['basic', 'timing', 'settings', 'security'];

/**
 * Tabbed exam configuration form. Validates each section, tracks completion and
 * only enables submission when every tab is valid.
 *
 * @param props - Component props.
 * @param props.defaultValues - Initial form values when editing an exam.
 * @param props.onSubmit - Persists the validated exam payload.
 * @param props.isSubmitting - Whether a save is in progress.
 * @param props.apiError - Error message supplied by the parent.
 * @param props.submitLabel - Label for the final submit button.
 * @param props.showRandomize - Whether to show randomization options.
 * @param props.showNegativeMarking - Whether to show negative marking.
 * @returns The exam form.
 */
export default function ExamForm({
  defaultValues,
  onSubmit,
  isSubmitting = false,
  apiError: externalApiError = null,
  submitLabel = 'Save',
  showRandomize = true,
  showNegativeMarking = true,
}: ExamFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('basic');

  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(
    new Set(defaultValues?.title ? ['basic', 'timing', 'settings', 'security'] : ['basic']),
  );

  const displayError = externalApiError || apiError;

  const normalizedTimingMode =
    defaultValues?.timingMode === TimingMode.PER_SECTION_ONLY
      ? TimingMode.BOTH
      : (defaultValues?.timingMode ?? TimingMode.OVERALL_ONLY);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    clearErrors,
  } = useForm<ExamFormInput>({
    resolver: zodResolver(examFormSchema),
    defaultValues: {
      timingMode: normalizedTimingMode,
      sectionLockPolicy: SectionLockPolicy.NONE,
      durationMins: 60,
      startAt: localDateTimeValue(new Date()),
      endAt: localDateTimeValue(new Date(Date.now() + 2 * 60 * 60 * 1000)),
      randomizeQuestions: false,
      maxAttempts: 1,
      maxTabSwitches: 1,
      releaseResults: true,
      allowedLanguages: defaultValues?.allowedLanguages || [],
      ...defaultValues,
    },
  });

  const mode = watch('mode');

  useEffect(() => {
    if (mode === 'STANDARD') {
      clearErrors(['dynamicQuestionCount', 'dynamicTopics']);
    }
  }, [mode, clearErrors]);

  const handleFormSubmit = async (raw: ExamFormInput) => {
    setApiError(null);
    setSuccessMessage(null);
    try {
      const normalizedRaw = {
        ...raw,
        timingMode:
          raw.timingMode === TimingMode.PER_SECTION_ONLY ? TimingMode.BOTH : raw.timingMode,
      };
      const data = examFormSchema.parse(normalizedRaw) as ExamForm;
      await onSubmit(data);
      setSuccessMessage('Saved successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      if (err instanceof Error && (err as any).isCancellation) {
        return;
      }

      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error(err);
      setApiError(
        error?.response?.data?.error?.message ||
          error?.response?.data?.message ||
          'Failed to save exam',
      );
    }
  };

  const tabErrors = {
    basic: !!(errors.title || errors.description),
    timing: !!(
      errors.startAt ||
      errors.endAt ||
      errors.durationMins ||
      errors.timingMode ||
      errors.sectionLockPolicy
    ),
    settings: !!(
      errors.randomizeQuestions ||
      errors.negativeMarkPerWrong ||
      errors.allowedLanguages ||
      errors.releaseResults ||
      (watch('mode') === 'DYNAMIC' && (errors.dynamicQuestionCount || errors.dynamicTopics))
    ),
    security: !!(errors.maxAttempts || errors.maxTabSwitches),
  };

  const tabCompleted = {
    basic: !!watch('title') && !tabErrors.basic,
    timing: !!watch('startAt') && !!watch('endAt') && !tabErrors.timing,
    settings: !tabErrors.settings,
    security: !tabErrors.security,
  };

  const hasSettingsErrors = tabErrors.settings;
  const allTabsValid =
    !tabErrors.basic && !tabErrors.timing && !hasSettingsErrors && !tabErrors.security;
  const canSubmit = allTabsValid && !!watch('title') && !!watch('startAt') && !!watch('endAt');

  const handleTabChange = (tab: TabId) => {
    setVisitedTabs((prev) => new Set([...prev, tab]));
    setActiveTab(tab);
  };

  /**
   * Moves the form to the previous or next step and marks it as visited.
   *
   * @param direction - Negative for previous, positive for next.
   */
  const goToAdjacentStep = (direction: -1 | 1) => {
    const index = STEP_ORDER.indexOf(activeTab);
    const nextStep = STEP_ORDER[index + direction];
    if (!nextStep) return;
    setVisitedTabs((prev) => new Set([...prev, nextStep]));
    setActiveTab(nextStep);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <ExamFormTabs
          activeTab={activeTab}
          onTabChange={handleTabChange}
          errors={tabErrors}
          completed={tabCompleted}
          visitedTabs={visitedTabs}
        />

        <div className="space-y-3">
          <div className="rounded-xl border border-border bg-card p-5">
            {activeTab === 'basic' && <ExamBasicInfo register={register} errors={errors} />}

            {activeTab === 'timing' && (
              <ExamTiming register={register} errors={errors} watch={watch} />
            )}

            {activeTab === 'settings' && (
              <ExamSettings
                register={register}
                errors={errors}
                watch={watch}
                setValue={setValue}
                showRandomize={showRandomize}
                showNegativeMarking={showNegativeMarking}
              />
            )}

            {activeTab === 'security' && (
              <ExamSecurity register={register} errors={errors} watch={watch} setValue={setValue} />
            )}
          </div>

          {successMessage ? <FeedbackBanner tone="success">{successMessage}</FeedbackBanner> : null}

          {displayError ? (
            <FeedbackBanner tone="error" title="Could not save changes">
              {displayError}
            </FeedbackBanner>
          ) : null}

          {!canSubmit && activeTab === 'security' ? (
            <FeedbackBanner tone="warning" title="Form incomplete">
              <ul className="space-y-0.5">
                {tabErrors.basic ? <li>Check basic info. A title is required.</li> : null}
                {tabErrors.timing ? <li>Check the schedule and duration values.</li> : null}
                {tabErrors.settings ? <li>Check the settings and dynamic topics.</li> : null}
                {tabErrors.security ? <li>Check the security limits.</li> : null}
                {Object.entries(errors).length > 0 ? (
                  <li className="pt-1 opacity-80">
                    {Object.entries(errors)
                      .map(([key, value]) => `${key}: ${value?.message || 'Invalid input'}`)
                      .join(' · ')}
                  </li>
                ) : null}
              </ul>
            </FeedbackBanner>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <div>
              {activeTab !== 'basic' ? (
                <Button
                  type="button"
                  onClick={() => goToAdjacentStep(-1)}
                  variant="outline"
                  className="h-9 min-w-[110px] rounded-lg px-3 text-[12px]"
                >
                  Previous
                </Button>
              ) : null}
            </div>

            {activeTab === 'security' ? (
              <Button
                type="submit"
                disabled={isSubmitting || !canSubmit}
                className="h-9 min-w-[140px] rounded-lg px-3.5 text-[12px]"
                title={!canSubmit ? 'Fill in all required fields first' : undefined}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                    {submitLabel}
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => goToAdjacentStep(1)}
                className="h-9 min-w-[110px] rounded-lg px-3 text-[12px]"
              >
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
