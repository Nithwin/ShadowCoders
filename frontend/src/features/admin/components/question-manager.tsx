'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { QType } from '@/types';
import { Loader2, Wand2, Plus, Trash2 } from 'lucide-react';
import GenerateAiQuestionsModal from '@/features/admin/components/generate-ai-questions-modal';
import ManualAiGenerationModal from '@/features/admin/components/manual-ai-generation-modal';
import ManualQuestionForm from '@/features/admin/components/question/manual-question-form';
import EditQuestionModal from '@/features/admin/components/question/edit-question-modal';
import ViewQuestionModal from '@/features/admin/components/question/view-question-modal';
import { Button } from '@/components/ui/button';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';
import type { Question } from './question-manager/types';
import QuestionStatsSummary from './question-manager/question-stats-summary';
import QuestionList from './question-manager/question-list';

interface QuestionManagerProps {
  examId: string;
}

/**
 * Manages the question bank for an exam: fetches and normalizes questions,
 * supports AI/manual creation, editing, deletion and bulk points updates.
 *
 * @param props - Component props.
 * @param props.examId - Exam whose questions are managed.
 * @returns The question management panel.
 */
export default function QuestionManager({ examId }: QuestionManagerProps) {
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isManualAiModalOpen, setIsManualAiModalOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [viewingQuestion, setViewingQuestion] = useState<Question | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchQuestions = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/admin/exams/${examId}/questions`);
      const normalizedQuestions: Question[] = res.data.map(
        (
          q: Question & {
            testcases?: Array<{
              input: string;
              expectedOutput: string;
              isHidden?: boolean;
              timeoutMs?: number;
            }>;
          },
        ) => {
          if (q.type === QType.CODING && q.testcases) {
            return {
              ...q,
              testcases: q.testcases.map((tc) => ({
                input: tc.input,
                expectedOutput: tc.expectedOutput,
                isHidden: tc.isHidden ?? false,
                timeoutMs: tc.timeoutMs ?? 2000,
              })),
            };
          }
          return q;
        },
      );
      setQuestions(normalizedQuestions);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch questions.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (examId) {
      fetchQuestions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const handleDelete = async (questionId: string) => {
    const confirmed = await confirm({
      title: 'Delete Question',
      message: 'Are you sure you want to delete this question?',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!confirmed) {
      return;
    }
    try {
      await api.delete(`/admin/questions/${questionId}`);
      toast.success('Question deleted successfully!');
      fetchQuestions();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to delete question.');
    }
  };

  const handleManualQuestionSuccess = () => {
    fetchQuestions();
    setIsManualModalOpen(false);
  };

  const handleQuestionEditSuccess = () => {
    fetchQuestions();
    setEditingQuestion(null);
  };

  const handleQuestionsGenerated = async (
    newQuestions: Array<Record<string, unknown>>,
  ): Promise<void> => {
    if (!newQuestions || newQuestions.length === 0) {
      setError('No questions were generated. Please try again.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const formattedQuestions = newQuestions.map((q, index) => {
        const baseQuestion = {
          type: q.type,
          prompt: q.prompt,
          points: Number(q.points || 10),
          order: questions.length + index + 1,
        };

        const questionType =
          q.type === 'MCQ' || q.type === QType.MCQ
            ? QType.MCQ
            : q.type === 'CODING' || q.type === QType.CODING
              ? QType.CODING
              : q.type === 'ESSAY' || q.type === QType.ESSAY
                ? QType.ESSAY
                : q.type;

        if (questionType === QType.MCQ) {
          return {
            ...baseQuestion,
            type: QType.MCQ,
            options: q.options || [],
            correctOptionIds: q.correctOptionIds || [],
          };
        } else if (questionType === QType.CODING) {
          let testcases = q.testcases || [];

          if (Array.isArray(testcases) && testcases.length > 0) {
            const formattedTestcases = testcases.map((tc: Record<string, unknown>) => {
              const testcase = {
                input: String(tc.input || ''),
                expectedOutput: String(tc.expectedOutput || ''),
                isHidden: tc.isHidden !== undefined ? Boolean(tc.isHidden) : false,
                timeoutMs: tc.timeoutMs ? Number(tc.timeoutMs) : 2000,
              };

              if (!testcase.input || !testcase.expectedOutput) {
                console.warn('Test case has empty input or output:', testcase);
              }

              return testcase;
            });

            testcases = formattedTestcases;
          } else {
            console.error('⚠️ CRITICAL: Coding question has no testcases!', {
              question: q,
              testcases: q.testcases,
              testcasesType: typeof q.testcases,
              testcasesIsArray: Array.isArray(q.testcases),
            });
          }

          return {
            ...baseQuestion,
            type: QType.CODING,
            starterCode: q.starterCode || null,
            testcases: Array.isArray(testcases) && testcases.length > 0 ? testcases : [],
          };
        } else if (questionType === QType.ESSAY) {
          return {
            ...baseQuestion,
            type: QType.ESSAY,
            wordLimit: q.wordLimit ? Number(q.wordLimit) : undefined,
          };
        } else if (questionType === QType.FILL) {
          return {
            ...baseQuestion,
            type: QType.FILL,
            clozeTemplate: String(q.clozeTemplate || ''),
            blanks: Array.isArray(q.blanks) ? q.blanks : [],
            clozeConfig: typeof q.clozeConfig === 'object' ? q.clozeConfig : {},
          };
        }

        return baseQuestion;
      });

      const codingQuestions = formattedQuestions.filter(
        (q): q is typeof q & { type: QType.CODING; testcases: unknown[] } =>
          (q.type === 'CODING' || q.type === QType.CODING) && 'testcases' in q,
      );
      codingQuestions.forEach((q, idx) => {
        if (!q.testcases || !Array.isArray(q.testcases) || q.testcases.length === 0) {
          console.error(`Coding question ${idx} has no testcases:`, q);
        }
      });

      await api.post(`/admin/exams/${examId}/questions`, {
        questions: formattedQuestions,
      });

      await fetchQuestions();

      setIsAiModalOpen(false);
      setIsManualAiModalOpen(false);

      setError(null);
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            error?: { message?: string };
            message?: string;
          };
        };
      };
      console.error('Error saving questions:', err);
      const errorMessage =
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        (error as { message?: string }).message ||
        'Failed to save questions. Please try again.';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterType, setFilterType] = useState<string>('ALL');
  const [bulkPoints, setBulkPoints] = useState<string>('');
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const filteredQuestions = questions.filter((q) => {
    if (filterType === 'ALL') return true;
    return q.type === filterType;
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = new Set(filteredQuestions.map((q) => q.id));
      setSelectedIds(allIds);
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = async () => {
    const confirmed = await confirm({
      title: 'Delete Selected Questions',
      message: `Are you sure you want to delete ${selectedIds.size} questions? This action cannot be undone.`,
      confirmText: 'Delete All',
      cancelText: 'Cancel',
      variant: 'danger',
    });

    if (!confirmed) return;

    setIsSaving(true);
    try {
      await Promise.all(Array.from(selectedIds).map((id) => api.delete(`/admin/questions/${id}`)));
      toast.success(`Successfully deleted ${selectedIds.size} questions.`);
      setSelectedIds(new Set());
      await fetchQuestions();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete some questions. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkUpdatePoints = async () => {
    const points = Number(bulkPoints);
    if (isNaN(points) || points <= 0) {
      toast.error('Please enter a valid positive number for points.');
      return;
    }

    setIsBulkUpdating(true);
    try {
      await Promise.all(
        Array.from(selectedIds).map((id) => api.put(`/admin/questions/${id}`, { points })),
      );
      toast.success(`Updated points for ${selectedIds.size} questions.`);
      setBulkPoints('');
      setSelectedIds(new Set());
      await fetchQuestions();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update points. Please try again.');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  return (
    <>
      <GenerateAiQuestionsModal
        open={isAiModalOpen}
        onOpenChange={setIsAiModalOpen}
        onQuestionsGenerated={handleQuestionsGenerated}
      />
      <ManualAiGenerationModal
        open={isManualAiModalOpen}
        onOpenChange={setIsManualAiModalOpen}
        onQuestionsGenerated={handleQuestionsGenerated}
      />
      <ManualQuestionForm
        examId={examId}
        open={isManualModalOpen}
        onOpenChange={setIsManualModalOpen}
        onSuccess={handleManualQuestionSuccess}
        defaultOrder={questions.length + 1}
      />
      {editingQuestion && (
        <EditQuestionModal
          question={editingQuestion}
          open={!!editingQuestion}
          onOpenChange={(open) => !open && setEditingQuestion(null)}
          onSuccess={handleQuestionEditSuccess}
        />
      )}
      {viewingQuestion && (
        <ViewQuestionModal
          question={viewingQuestion}
          open={!!viewingQuestion}
          onOpenChange={(open) => !open && setViewingQuestion(null)}
        />
      )}

      <div className="space-y-5">
        <div className="flex flex-col gap-4 mb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-semibold text-foreground">
              Manage questions
            </h2>
            <QuestionStatsSummary questions={questions} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => setIsAiModalOpen(true)}
              disabled={isSaving}
              className="h-9 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
            >
              <Wand2 className="mr-1.5 h-3.5 w-3.5" />
              Generate with AI
            </Button>
            <Button
              onClick={() => setIsManualAiModalOpen(true)}
              disabled={isSaving}
              className="h-9 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
            >
              <Wand2 className="mr-1.5 h-3.5 w-3.5" />
              Generate with prompt
            </Button>
            <Button
              onClick={() => setIsManualModalOpen(true)}
              disabled={isSaving}
              className="h-9 rounded-lg px-3.5 text-[12px]"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add question
            </Button>
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 transition-all ${
            selectedIds.size > 0 ? 'bg-muted/60' : 'bg-card'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground/70">Filter:</span>
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setSelectedIds(new Set());
              }}
              className="h-9 cursor-pointer rounded-lg border border-border bg-background px-3 text-[12px] text-foreground focus:border-primary focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value={QType.MCQ}>Multiple Choice</option>
              <option value={QType.CODING}>Coding</option>
              <option value={QType.ESSAY}>Essay</option>
              <option value={QType.LISTENING}>Listening</option>
              <option value={QType.SPEAKING}>Speaking</option>
            </select>
          </div>

          {selectedIds.size > 0 && (
            <>
              <div className="h-8 w-px bg-primary/20 mx-2" />

              <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2 duration-300">
                <span className="text-sm font-medium text-foreground/70 hidden sm:inline">
                  Bulk Points:
                </span>
                <input
                  type="number"
                  min="1"
                  placeholder="Pts"
                  value={bulkPoints}
                  onChange={(e) => setBulkPoints(e.target.value)}
                  className="h-9 w-24 rounded-lg border border-border bg-background px-3 text-[12px] focus:border-primary focus:outline-none"
                />
                <Button
                  size="sm"
                  onClick={handleBulkUpdatePoints}
                  disabled={isBulkUpdating || !bulkPoints}
                  className="h-9 rounded-lg px-3 text-[12px]"
                >
                  {isBulkUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Set points'}
                </Button>
              </div>

              <div className="flex-1" />

              <Button
                size="sm"
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={isSaving}
                className="h-9 rounded-lg px-3 text-[12px]"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete selected ({selectedIds.size})
              </Button>
            </>
          )}
        </div>

        <QuestionList
          questions={filteredQuestions}
          selectedIds={selectedIds}
          isLoading={isLoading}
          isSaving={isSaving}
          error={error}
          filterType={filterType}
          onSelectAll={handleSelectAll}
          onToggleSelect={handleToggleSelect}
          onView={setViewingQuestion}
          onEdit={setEditingQuestion}
          onDelete={handleDelete}
        />
      </div>
    </>
  );
}
