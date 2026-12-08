'use client';

import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { QType } from '@/types';
import { Eye, Loader2, Save, Info, Upload, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Modal from '@/components/ui/modal';
import { AdminAPI } from '@/lib/api-admin';
import {
  questionFormSchema,
  normalizeKeywordList,
  type QuestionFormInput,
} from './manual-question-form/question-form-schemas';
import OptionListField from './manual-question-form/option-list-field';
import CodingQuestionFields from './manual-question-form/coding-question-fields';
import ViewQuestionModal from './view-question-modal';

interface ManualQuestionFormProps {
  examId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  defaultOrder?: number;
}

/**
 * Modal form for authoring a single question by hand. Supports MCQ, coding,
 * essay, listening and speaking question types with their type-specific fields.
 *
 * @param props - Component props.
 * @param props.examId - Exam the question is added to.
 * @param props.open - Whether the modal is visible.
 * @param props.onOpenChange - Called when visibility changes.
 * @param props.onSuccess - Called after the question is created.
 * @param props.defaultOrder - Order assigned to the new question.
 * @returns The manual question form modal.
 */
export default function ManualQuestionForm({
  examId,
  open,
  onOpenChange,
  onSuccess,
  defaultOrder = 1,
}: ManualQuestionFormProps) {
  const [questionType, setQuestionType] = useState<QType>(QType.MCQ);
  const [apiError, setApiError] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioAssetId, setAudioAssetId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    control,
    reset,
    watch,
    setValue,
  } = useForm<QuestionFormInput>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: {
      type: QType.MCQ,
      prompt: '',
      points: 10,
      options: [
        { id: 'opt1', text: '' },
        { id: 'opt2', text: '' },
        { id: 'opt3', text: '' },
        { id: 'opt4', text: '' },
      ],
      correctOptionIds: [],
    },
  });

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

  watch('options');
  const watchedCorrectOptions = watch('correctOptionIds') || [];
  const watchedStarterCode = watch('starterCode') || '';
  const watchedLanguage = watch('language');
  const watchedForbiddenKeywords = watch('config.forbiddenKeywords') || '';
  const selectedForbiddenKeywords = useMemo(
    () => new Set(normalizeKeywordList(watchedForbiddenKeywords).map((k) => k.toLowerCase())),
    [watchedForbiddenKeywords],
  );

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
      id: 'preview',
      order: defaultOrder,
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

  const handleTypeChange = (newType: QType) => {
    setQuestionType(newType);
    setAudioFile(null);
    setAudioAssetId(null);
    reset({
      type: newType as string as any,
      prompt: '',
      points: newType === QType.ESSAY ? ('' as unknown as number) : 10,
      ...(newType === QType.MCQ && {
        options: [
          { id: 'opt1', text: '' },
          { id: 'opt2', text: '' },
          { id: 'opt3', text: '' },
          { id: 'opt4', text: '' },
        ],
        correctOptionIds: [],
      }),
      ...((newType === QType.CODING || newType === QType.SQL) && {
        starterCode: '',
        language: newType === QType.SQL ? 'sql' : '',
        testcases: [{ input: '', expectedOutput: '', isHidden: false, timeoutMs: 2000 }],
      }),
      ...(newType === QType.FILL && {
        acceptedAnswers: '',
        caseSensitive: false,
      }),
      ...(newType === QType.ESSAY && {
        wordLimit: undefined,
      }),
      ...(newType === QType.LISTENING && {
        options: [
          { id: 'opt1', text: '' },
          { id: 'opt2', text: '' },
          { id: 'opt3', text: '' },
          { id: 'opt4', text: '' },
        ],
        correctOptionIds: [],
        mediaAssetId: '',
        maxListenCount: undefined,
      }),
      ...(newType === QType.SPEAKING && {
        maxDurationSec: undefined,
        maxReattempts: undefined,
      }),
    } as QuestionFormInput);
  };

  const handleAudioUpload = async (file: File) => {
    setUploadingAudio(true);
    setApiError(null);
    try {
      const formData = new FormData();
      formData.append('assetFile', file);
      formData.append('kind', 'AUDIO');

      const asset = await AdminAPI.uploadAsset(formData);
      setAudioAssetId(asset.id);
      setValue('mediaAssetId', asset.id);
      setAudioFile(file);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      setApiError(
        error?.response?.data?.message || error?.message || 'Failed to upload audio file',
      );
    } finally {
      setUploadingAudio(false);
    }
  };

  const toggleCorrectOption = (optionId: string) => {
    const current = watchedCorrectOptions || [];
    const newCorrectOptions = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    setValue('correctOptionIds', newCorrectOptions, { shouldValidate: true });
  };

  const onSubmit = async (data: QuestionFormInput) => {
    setApiError(null);
    try {
      const validatedData = questionFormSchema.parse(data);

      const questionData: Record<string, unknown> = {
        type: validatedData.type,
        prompt: validatedData.prompt,
        points: validatedData.points,
        order: defaultOrder,
      };

      if (validatedData.type === QType.MCQ) {
        questionData.options = validatedData.options;
        questionData.correctOptionIds = validatedData.correctOptionIds || [];
      } else if (validatedData.type === QType.CODING || validatedData.type === QType.SQL) {
        questionData.starterCode = validatedData.starterCode || '';
        if (validatedData.language) {
          questionData.language = validatedData.language;
        }
        const config: Record<string, string> = {};
        if (validatedData.config?.ddl) {
          config.ddl = validatedData.config.ddl;
        }
        if (validatedData.config?.forbiddenKeywords) {
          config.forbiddenKeywords = validatedData.config.forbiddenKeywords;
        }
        if (Object.keys(config).length > 0) {
          questionData.config = config;
        }
        if (
          validatedData.testcases &&
          Array.isArray(validatedData.testcases) &&
          validatedData.testcases.length > 0
        ) {
          questionData.testcases = validatedData.testcases.map((tc) => ({
            input: String(tc.input || ''),
            expectedOutput: String(tc.expectedOutput || ''),
            isHidden: tc.isHidden !== undefined ? Boolean(tc.isHidden) : false,
            timeoutMs: tc.timeoutMs ? Number(tc.timeoutMs) : 2000,
          }));
        } else {
          console.error('Coding question must have at least one testcase');
          setApiError('Coding question must have at least one test case');
          return;
        }
      } else if (validatedData.type === QType.FILL) {
        const accepted = validatedData.acceptedAnswers
          .split(/[\n,]/)
          .map((item) => item.trim())
          .filter(Boolean);
        if (accepted.length === 0) {
          setApiError('Add at least one accepted answer.');
          return;
        }
        questionData.config = {
          acceptedAnswers: accepted,
          caseSensitive: Boolean(validatedData.caseSensitive),
        };
      } else if (validatedData.type === QType.ESSAY) {
        if (validatedData.wordLimit) {
          questionData.wordLimit = validatedData.wordLimit;
        }
      } else if (validatedData.type === QType.LISTENING) {
        questionData.options = validatedData.options;
        questionData.correctOptionIds = validatedData.correctOptionIds || [];
        questionData.mediaAssetId = validatedData.mediaAssetId;
        if (validatedData.maxListenCount) {
          questionData.config = { maxListenCount: validatedData.maxListenCount };
        }
      } else if (validatedData.type === QType.SPEAKING) {
        if (validatedData.maxDurationSec) {
          questionData.maxDurationSec = validatedData.maxDurationSec;
        }
        if (validatedData.maxReattempts !== undefined) {
          questionData.config = { maxReattempts: validatedData.maxReattempts };
        }
      }

      const { api } = await import('@/lib/api');
      await api.post(`/admin/exams/${examId}/questions`, {
        questions: [questionData],
      });

      onSuccess();
      onOpenChange(false);
      reset();
      setQuestionType(QType.MCQ);
      setAudioFile(null);
      setAudioAssetId(null);
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            error?: { message?: string };
            message?: string;
          };
        };
      };
      console.error(err);
      setApiError(
        error?.response?.data?.error?.message ||
          error?.response?.data?.message ||
          'Failed to create question',
      );
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Add question" size="xl">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Question Type <span className="text-destructive">*</span>
          </label>
          <select
            value={questionType}
            onChange={(e) => handleTypeChange(e.target.value as QType)}
            className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <option value={QType.MCQ}>Multiple Choice (MCQ)</option>
            <option value={QType.CODING}>Coding</option>
            <option value={QType.SQL}>SQL</option>
            <option value={QType.FILL}>Fill in the blank</option>
            <option value={QType.ESSAY}>Essay</option>
            <option value={QType.LISTENING}>Listening</option>
            <option value={QType.SPEAKING}>Speaking</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Points <span className="text-destructive">*</span>
          </label>
          <Input
            type="number"
            min="1"
            {...register('points')}
            placeholder="e.g. 10"
            className="w-full"
          />
          {errors.points && (
            <p className="mt-1.5 text-sm text-destructive">{errors.points.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Question Prompt <span className="text-destructive">*</span>
          </label>
          <textarea
            rows={4}
            {...register('prompt')}
            className="flex w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-none"
            placeholder="Enter your question here..."
          />
          {errors.prompt && (
            <p className="mt-1.5 text-sm text-destructive">{errors.prompt?.message}</p>
          )}
        </div>

        {questionType === QType.MCQ && (
          <OptionListField
            fields={optionFields}
            register={register}
            selectedOptionIds={watchedCorrectOptions}
            errors={errors}
            onToggle={toggleCorrectOption}
            onRemove={removeOption}
            onAppend={() => appendOption({ id: `opt${Date.now()}`, text: '' })}
          />
        )}

        {(questionType === QType.CODING || questionType === QType.SQL) && (
          <CodingQuestionFields
            register={register}
            errors={errors}
            starterCode={watchedStarterCode}
            language={watchedLanguage}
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
                <p className="mt-1 text-sm text-destructive">{errors.acceptedAnswers.message}</p>
              ) : null}
              <p className="mt-1 text-[11px] text-muted-foreground">
                Separate multiple accepted answers with commas or new lines.
              </p>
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
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              Word Limit (Optional)
            </label>
            <Input
              type="number"
              min="1"
              {...register('wordLimit')}
              placeholder="e.g. 500"
              className="w-full"
            />
          </div>
        )}

        {questionType === QType.LISTENING && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Audio File <span className="text-destructive">*</span>
              </label>
              {!audioAssetId ? (
                <div className="bg-muted/40 rounded-lg p-6 text-center">
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleAudioUpload(file);
                    }}
                    className="hidden"
                    id="audio-upload"
                    disabled={uploadingAudio}
                  />
                  <label
                    htmlFor="audio-upload"
                    className={`cursor-pointer flex flex-col items-center gap-2 ${uploadingAudio ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <Upload className="w-8 h-8 text-foreground/60" />
                    <span className="text-sm text-foreground/80">
                      {uploadingAudio ? 'Uploading...' : 'Click to upload audio file'}
                    </span>
                  </label>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 bg-background rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-primary font-medium">
                      {audioFile?.name || 'Audio uploaded'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioFile(null);
                      setAudioAssetId(null);
                      setValue('mediaAssetId', '');
                    }}
                    className="text-destructive hover:text-destructive"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <input
                type="hidden"
                {...register('mediaAssetId' as any)}
                value={audioAssetId || ''}
              />
              {questionType === QType.LISTENING &&
                'mediaAssetId' in errors &&
                errors.mediaAssetId && (
                  <p className="mt-1.5 text-sm text-destructive">
                    {(errors.mediaAssetId as { message?: string }).message}
                  </p>
                )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Max Listen Count (Optional)
              </label>
              <Input
                type="number"
                min="1"
                {...register('maxListenCount')}
                placeholder="e.g. 3 (leave empty for unlimited)"
                className="w-full"
              />
              <p className="mt-1 text-xs text-foreground/60">
                Maximum number of times students can listen to the audio
              </p>
            </div>

            <OptionListField
              fields={optionFields}
              register={register}
              selectedOptionIds={watchedCorrectOptions}
              errors={errors}
              onToggle={toggleCorrectOption}
              onRemove={removeOption}
              onAppend={() => appendOption({ id: `opt${Date.now()}`, text: '' })}
            />
          </div>
        )}

        {questionType === QType.SPEAKING && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Max Recording Duration (seconds) (Optional)
              </label>
              <Input
                type="number"
                min="1"
                {...register('maxDurationSec')}
                placeholder="e.g. 60"
                className="w-full"
              />
              <p className="mt-1 text-xs text-foreground/60">
                Maximum duration for student audio recording
              </p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Max Reattempts (Optional)
              </label>
              <Input
                type="number"
                min="0"
                {...register('maxReattempts')}
                placeholder="e.g. 2 (leave empty for unlimited)"
                className="w-full"
              />
              <p className="mt-1 text-xs text-foreground/60">
                Maximum number of times students can re-record their answer
              </p>
            </div>
          </div>
        )}

        {apiError && (
          <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4" />
              <p>{apiError}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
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
            onClick={() => {
              onOpenChange(false);
              reset();
              setQuestionType(QType.MCQ);
            }}
            className="h-9 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground hover:bg-muted/70"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-9 min-w-[110px] rounded-lg px-3.5 text-[12px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Add question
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
