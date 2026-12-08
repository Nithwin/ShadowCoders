import { Edit, Eye, Loader2, Trash2 } from 'lucide-react';
import { QType } from '@/types';
import type { Question } from './types';

interface QuestionListProps {
  questions: Question[];
  selectedIds: Set<string>;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  filterType: string;
  onSelectAll: (checked: boolean) => void;
  onToggleSelect: (id: string) => void;
  onView: (question: Question) => void;
  onEdit: (question: Question) => void;
  onDelete: (id: string) => void;
}

/**
 * Renders the question list with selection checkboxes and per-row view, edit
 * and delete actions.
 *
 * @param props - Component props.
 * @param props.questions - Questions to display after filtering.
 * @param props.selectedIds - Currently selected question ids.
 * @param props.isLoading - Whether questions are loading.
 * @param props.isSaving - Whether a bulk operation is running.
 * @param props.error - Fetch or save error message.
 * @param props.filterType - Active type filter, used for the empty-state copy.
 * @param props.onSelectAll - Selects or clears all visible questions.
 * @param props.onToggleSelect - Toggles a single question's selection.
 * @param props.onView - Opens the view modal.
 * @param props.onEdit - Opens the edit modal.
 * @param props.onDelete - Deletes a question.
 * @returns The question list panel.
 */
export default function QuestionList({
  questions,
  selectedIds,
  isLoading,
  isSaving,
  error,
  filterType,
  onSelectAll,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
}: QuestionListProps) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
      {isSaving && (
        <div className="flex items-center justify-center p-8 text-muted-foreground">
          <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-primary" />
          <span className="text-[12px]">Processing...</span>
        </div>
      )}
      {isLoading && !isSaving && (
        <div className="flex items-center justify-center p-8 text-muted-foreground">
          <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-primary" />
          <span className="text-[12px]">Loading questions...</span>
        </div>
      )}
      {error && (
        <div className="m-4 rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
          <p className="text-[12px] font-semibold">Could not load questions</p>
          <p className="mt-0.5 text-[12px] opacity-90">{error}</p>
        </div>
      )}

      {!isLoading && !error && !isSaving && (
        <>
          {questions.length > 0 && (
            <div className="grid grid-cols-[auto_auto_1fr_auto] gap-4 bg-background/60 p-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <div className="flex items-center pl-2">
                <input
                  type="checkbox"
                  checked={questions.length > 0 && selectedIds.size === questions.length}
                  onChange={(e) => onSelectAll(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--primary)]"
                />
              </div>
              <div className="w-8 text-center">#</div>
              <div>Question</div>
              <div className="pr-12 text-right">Points</div>
            </div>
          )}

          <div className="divide-y divide-border/60">
            {questions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[14px] font-semibold text-foreground">No questions found</p>
                <p className="mx-auto mt-1 max-w-sm text-[12px] text-muted-foreground">
                  {filterType !== 'ALL'
                    ? 'Try changing the filter or add new questions.'
                    : 'Add questions manually or generate them with AI to get started.'}
                </p>
              </div>
            ) : (
              questions.map((q, index) => (
                <div
                  key={q.id}
                  className={`grid grid-cols-[auto_auto_1fr_auto] items-center gap-4 px-4 py-3 transition-colors hover:bg-background/40 ${
                    selectedIds.has(q.id) ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="pl-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(q.id)}
                      onChange={() => onToggleSelect(q.id)}
                      className="h-3.5 w-3.5 accent-[var(--primary)]"
                    />
                  </div>

                  <div className="w-8 text-center text-[12px] font-medium text-muted-foreground">
                    {index + 1}
                  </div>

                  <div className="min-w-0 pr-4">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold ${
                          q.type === QType.MCQ
                            ? 'bg-primary text-primary-foreground'
                            : q.type === QType.CODING
                              ? 'bg-primary text-primary-foreground'
                              : q.type === QType.ESSAY
                                ? 'bg-warning text-warning-foreground'
                                : 'bg-[#24343c] text-white'
                        }`}
                      >
                        {q.type}
                      </span>
                    </div>
                    <p
                      className="line-clamp-2 text-[13px] font-medium text-foreground"
                      title={q.prompt || ''}
                    >
                      {q.prompt || 'Untitled question'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-16 text-right text-[12px] font-medium text-foreground">
                      {q.points} pts
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onView(q)}
                        title="View question"
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(q)}
                        title="Edit question"
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(q.id)}
                        title="Delete question"
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
