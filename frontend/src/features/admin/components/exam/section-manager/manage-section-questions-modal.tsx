'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { api } from '@/lib/api';
import Modal from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { Question, Section } from './section-schema';

interface ManageSectionQuestionsModalProps {
  section: Section;
  availableQuestions: Question[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Modal for searching, filtering and assigning questions to a section. Selected
 * questions are saved in the order they appear in the selection list.
 *
 * @param props - Component props.
 * @param props.section - Section whose questions are being managed.
 * @param props.availableQuestions - Questions not yet assigned elsewhere.
 * @param props.open - Whether the modal is visible.
 * @param props.onOpenChange - Called when visibility changes.
 * @param props.onSuccess - Called after the assignment is saved.
 * @returns The manage-questions modal.
 */
export default function ManageSectionQuestionsModal({
  section,
  availableQuestions,
  open,
  onOpenChange,
  onSuccess,
}: ManageSectionQuestionsModalProps) {
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | string>('ALL');
  const [assignmentFilter, setAssignmentFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>(
    'ALL',
  );

  useEffect(() => {
    const existingIds = section.questions.map((q) => q.questionId);
    setSelectedQuestionIds(existingIds);
  }, [section]);

  const handleToggleQuestion = (questionId: string) => {
    setSelectedQuestionIds((prev) => {
      if (prev.includes(questionId)) {
        return prev.filter((id) => id !== questionId);
      } else {
        return [...prev, questionId];
      }
    });
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const questions = selectedQuestionIds.map((questionId, index) => ({
        questionId,
        order: index + 1,
      }));

      await api.post(`/admin/sections/${section.id}/questions`, {
        questions,
      });

      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error('Error updating section questions:', err);
      setApiError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to update section questions. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const allQuestions = useMemo(() => {
    const merged = [...availableQuestions, ...section.questions.map((sq) => sq.question)];
    const seen = new Set<string>();
    const unique: Question[] = [];
    for (const q of merged) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        unique.push(q);
      }
    }
    return unique;
  }, [availableQuestions, section.questions]);

  const questionTypes = useMemo(() => {
    return ['ALL', ...Array.from(new Set(allQuestions.map((q) => q.type)))];
  }, [allQuestions]);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allQuestions.filter((question) => {
      const inSection = section.questions.some((sq) => sq.questionId === question.id);
      const text = `${question.prompt || ''} ${question.type}`.toLowerCase();

      if (typeFilter !== 'ALL' && question.type !== typeFilter) return false;
      if (assignmentFilter === 'ASSIGNED' && !inSection) return false;
      if (assignmentFilter === 'UNASSIGNED' && inSection) return false;
      if (query && !text.includes(query)) return false;
      return true;
    });
  }, [allQuestions, searchQuery, typeFilter, assignmentFilter, section.questions]);

  const visibleQuestionIds = filteredQuestions.map((q) => q.id);
  const visibleSelectedCount = visibleQuestionIds.filter((id) =>
    selectedQuestionIds.includes(id),
  ).length;

  const selectAllVisible = () => {
    setSelectedQuestionIds((prev) => {
      const set = new Set(prev);
      visibleQuestionIds.forEach((id) => set.add(id));
      return Array.from(set);
    });
  };

  const clearVisibleSelection = () => {
    setSelectedQuestionIds((prev) => prev.filter((id) => !visibleQuestionIds.includes(id)));
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={`Manage Questions - ${section.title}`}>
      <div className="space-y-4">
        <div>
          <p className="text-sm text-foreground/70 mb-3">
            Search, filter, and bulk-select questions for this section. The save order follows your
            current selected list order.
          </p>
          <div className="space-y-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-foreground/50 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  placeholder="Search by prompt or type"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-10 rounded-md border border-border bg-primary/10 px-3 text-sm text-foreground"
              >
                {questionTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                value={assignmentFilter}
                onChange={(e) =>
                  setAssignmentFilter(e.target.value as 'ALL' | 'ASSIGNED' | 'UNASSIGNED')
                }
                className="h-10 rounded-md border border-border bg-primary/10 px-3 text-sm text-foreground"
              >
                <option value="ALL">All</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="UNASSIGNED">Unassigned</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllVisible}
                className="px-2.5 py-1 rounded border border-border bg-secondary text-foreground hover:bg-primary/10"
              >
                Select all visible
              </button>
              <button
                type="button"
                onClick={clearVisibleSelection}
                className="px-2.5 py-1 rounded border border-border bg-secondary text-foreground hover:bg-primary/10"
              >
                Clear visible
              </button>
              <span className="px-2.5 py-1 rounded-full bg-primary/10 border border-border text-foreground">
                Selected {selectedQuestionIds.length} total ({visibleSelectedCount} visible)
              </span>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto space-y-2 border border-border rounded-md p-3">
            {filteredQuestions.length === 0 ? (
              <p className="text-sm text-foreground/60 text-center py-4">
                No questions matched your filters.
              </p>
            ) : (
              filteredQuestions.map((question) => {
                const isSelected = selectedQuestionIds.includes(question.id);
                const isInSection = section.questions.some((sq) => sq.questionId === question.id);
                return (
                  <div
                    key={question.id}
                    onClick={() => handleToggleQuestion(question.id)}
                    className={`flex items-center gap-3 p-2 bg-primary/5 rounded border cursor-pointer transition-colors ${isSelected ? 'border-primary/40 bg-primary/10' : 'border-primary/10 hover:bg-primary/10'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleQuestion(question.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4 rounded border-primary/20 text-foreground focus:ring-primary/50"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {question.prompt || 'Untitled Question'}
                      </p>
                      <div className="flex gap-2 mt-1">
                        <span className="text-xs bg-primary/20 text-foreground px-2 py-0.5 rounded">
                          {question.type}
                        </span>
                        <span className="text-xs text-foreground/60 border border-border bg-secondary px-2 py-0.5 rounded">
                          {question.points} pts
                        </span>
                        {isInSection && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded">
                            In Section
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {apiError && (
          <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            <strong>Error:</strong> {apiError}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button
            type="button"
            className="bg-secondary border border-border text-foreground hover:bg-muted"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Questions'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
