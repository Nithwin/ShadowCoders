'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { type Exam } from '@/types';
import QuestionManager from '@/features/admin/components/question-manager';
import SectionManager from '@/features/admin/components/exam/section-manager';
import ExamForm, {
  toDateTimeLocal,
  type ExamForm as ExamFormType,
} from '@/features/admin/components/exam/exam-form';
import ExamTabs, { type ExamManageTabId } from '@/features/admin/components/exam/exam-tabs';
import AssignmentManager from '@/features/admin/components/exam/assignment-manager';
import { ExamGenerationModal } from '@/features/admin/components/exam/exam-generation-modal';
import { FeedbackBanner } from '@/features/admin/components/exam/exam-feedback-banner';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';

/**
 * Manage-exam workspace. Hosts the exam settings form plus sections, questions
 * and assignment views.
 *
 * @returns The manage-exam page.
 */
export default function EditExamPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const examId = params?.examId as string;
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const [examData, setExamData] = useState<Exam | null>(null);
  const [isLoadingExam, setIsLoadingExam] = useState(true);
  const [activeTab, setActiveTab] = useState<ExamManageTabId>('settings');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isGenerationModalOpen, setIsGenerationModalOpen] = useState(false);

  useEffect(() => {
    const tab = searchParams?.get('tab');
    if (tab === 'questions' || tab === 'assignments' || tab === 'settings' || tab === 'sections') {
      setActiveTab(tab);
    }
  }, [searchParams]);

  /**
   * Switches tabs and records the choice in the URL so a refresh restores it.
   *
   * @param tab - Tab to activate.
   */
  const handleTabChange = (tab: ExamManageTabId) => {
    setActiveTab(tab);
    const nextParams = new URLSearchParams(searchParams?.toString());
    nextParams.set('tab', tab);
    router.replace(`/admin/exams/${examId}/edit?${nextParams.toString()}`, { scroll: false });
  };

  /**
   * Loads the exam and its related collections from the API.
   *
   * @param showLoading - Whether to show the full loading state.
   */
  const fetchExamData = useCallback(
    async (showLoading = true) => {
      if (showLoading) setIsLoadingExam(true);
      setApiError(null);
      try {
        const response = await api.get(`/admin/exams/${examId}`);
        setExamData(response.data as Exam);
      } catch (err: unknown) {
        const error = err as { response?: { data?: { error?: { message?: string } } } };
        console.error(err);
        setApiError(
          error.response?.data?.error?.message ||
            'Failed to load exam data. Please refresh the page.',
        );
      } finally {
        if (showLoading) setIsLoadingExam(false);
      }
    },
    [examId],
  );

  useEffect(() => {
    if (!examId) return;
    fetchExamData();
  }, [examId, fetchExamData]);

  /**
   * Persists exam settings and surfaces API failures in the page banner.
   *
   * @param data - Validated exam form payload.
   */
  const handleFormSubmit = async (data: ExamFormType) => {
    if (examData?.status === 'PUBLISHED') {
      const confirmed = await confirm({
        title: 'Edit published exam',
        message:
          'This exam may have active attempts. Changing the settings can affect students who are taking or have already taken it. Continue?',
        confirmText: 'Save changes',
        cancelText: 'Cancel',
        variant: 'warning',
      });

      if (!confirmed) {
        const cancellation = new Error('CANCELLED');
        (cancellation as Error & { isCancellation?: boolean }).isCancellation = true;
        throw cancellation;
      }
    }

    setIsSubmitting(true);
    setApiError(null);
    setSuccessMessage(null);
    try {
      await api.put(`/admin/exams/${examId}`, data);
      setSuccessMessage('Exam settings saved successfully.');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchExamData(false);
    } catch (err: unknown) {
      if (err instanceof Error && (err as Error & { isCancellation?: boolean }).isCancellation) {
        throw err;
      }

      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error(err);
      setApiError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to update exam. Please try again.',
      );
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Opens the dynamic question generation dialog when the exam supports it.
   */
  const handleOpenGenerationModal = () => {
    if (!examData) return;
    if (examData.mode !== 'DYNAMIC') {
      toast.error('Regeneration is only available for dynamic exams.');
      return;
    }
    setIsGenerationModalOpen(true);
  };

  /**
   * Triggers question generation for a dynamic exam.
   *
   * @param prompt - Optional custom prompt supplied by the user.
   */
  const handleConfirmGeneration = async (prompt: string) => {
    setIsRegenerating(true);
    try {
      await api.post(`/admin/exams/${examId}/generate`, { prompt });
      toast.success('Generation started. Questions will appear in the pool shortly.');
      setIsGenerationModalOpen(false);
    } catch (err: unknown) {
      console.error(err);
      toast.error('Failed to trigger generation.');
    } finally {
      setIsRegenerating(false);
    }
  };

  if (isLoadingExam) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2.5 text-[13px] text-muted-foreground">Loading exam...</span>
      </div>
    );
  }

  if (!examData) {
    return (
      <FeedbackBanner tone="error" title="Exam unavailable">
        {apiError || 'This exam could not be loaded.'}
      </FeedbackBanner>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <ExamTabs activeTab={activeTab} onTabChange={handleTabChange} />
        </div>
        {examData.mode === 'DYNAMIC' ? (
          <button
            type="button"
            onClick={handleOpenGenerationModal}
            disabled={isRegenerating}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[12px] font-medium text-foreground transition-colors hover:bg-background disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRegenerating && 'animate-spin')} />
            {isRegenerating ? 'Generating...' : 'Regenerate questions'}
          </button>
        ) : null}
      </div>

      {successMessage ? <FeedbackBanner tone="success">{successMessage}</FeedbackBanner> : null}

      {apiError ? (
        <FeedbackBanner tone="error" title="Something went wrong">
          {apiError}
        </FeedbackBanner>
      ) : null}

      {examData.status === 'PUBLISHED' ? (
        <FeedbackBanner tone="warning" title="Editing a published exam">
          Changes to settings, questions, or assignments can affect active attempts. Proceed with
          caution.
        </FeedbackBanner>
      ) : null}

      {activeTab === 'settings' ? (
        <ExamForm
          defaultValues={{
            title: examData.title,
            description: examData.description || '',
            startAt: toDateTimeLocal(examData.startAt),
            endAt: toDateTimeLocal(examData.endAt),
            durationMins: examData.durationMins,
            timingMode: examData.timingMode,
            sectionLockPolicy: examData.sectionLockPolicy,
            randomizeQuestions: examData.randomizeQuestions,
            negativeMarkPerWrong: examData.negativeMarkPerWrong?.toString(),
            maxAttempts: examData.maxAttempts ?? 1,
            maxTabSwitches: examData.maxTabSwitches ?? 1,
            allowedLanguages: Array.isArray(examData.allowedLanguages)
              ? examData.allowedLanguages
              : [],
            enableProctoring: examData.enableProctoring ?? false,
            releaseResults: examData.releaseResults ?? true,
            mode: examData.mode ?? 'STANDARD',
            dynamicQuestionCount: examData.dynamicQuestionCount ?? 5,
            dynamicTopics: Array.isArray(examData.dynamicTopics) ? examData.dynamicTopics : [],
          }}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
          submitLabel="Save changes"
          showRandomize
          showNegativeMarking
        />
      ) : null}

      {activeTab === 'questions' ? <QuestionManager examId={examId} /> : null}

      {activeTab === 'sections' ? (
        <SectionManager
          examId={examId}
          questions={Array.isArray((examData as any).questions) ? (examData as any).questions : []}
          timingMode={examData.timingMode}
          sectionLockPolicy={examData.sectionLockPolicy}
        />
      ) : null}

      {activeTab === 'assignments' ? (
        <AssignmentManager
          examId={examId}
          examStatus={examData.status}
          onUpdate={() => fetchExamData(false)}
        />
      ) : null}

      <ExamGenerationModal
        open={isGenerationModalOpen}
        onOpenChange={setIsGenerationModalOpen}
        questionCount={examData.dynamicQuestionCount ?? 5}
        isGenerating={isRegenerating}
        onGenerate={handleConfirmGeneration}
      />
    </div>
  );
}
