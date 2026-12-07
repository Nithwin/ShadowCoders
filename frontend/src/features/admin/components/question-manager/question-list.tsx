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
    <div className="border-t border-primary/10">
      {isSaving && (
        <div className="flex justify-center items-center p-8 text-foreground/70">
          <Loader2 className="w-6 h-6 animate-spin mr-3" />
          <span>Processing...</span>
        </div>
      )}
      {isLoading && !isSaving && (
        <div className="flex justify-center items-center p-8 text-foreground/70">
          <Loader2 className="w-6 h-6 animate-spin mr-3" />
          <span>Loading questions...</span>
        </div>
      )}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-800 m-4">
          <p className="font-medium">Error:</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      )}

      {!isLoading && !error && !isSaving && (
        <>
          {questions.length > 0 && (
            <div className="grid grid-cols-[auto_auto_1fr_auto] gap-4 p-3 border-b border-primary/10 bg-primary/5 text-xs font-semibold text-foreground/70 uppercase tracking-wider">
              <div className="flex items-center pl-2">
                <input
                  type="checkbox"
                  checked={questions.length > 0 && selectedIds.size === questions.length}
                  onChange={(e) => onSelectAll(e.target.checked)}
                  className="h-4 w-4 rounded border-primary/30 text-accent focus:ring-accent/50"
                />
              </div>
              <div className="w-8 text-center">#</div>
              <div>Question</div>
              <div className="text-right pr-12">Points</div>
            </div>
          )}

          <div className="divide-y divide-primary/10">
            {questions.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-primary/20 rounded-lg m-4">
                <p className="text-foreground/60 text-lg mb-2">No questions found</p>
                <p className="text-foreground/50 text-sm">
                  {filterType !== 'ALL'
                    ? 'Try changing the filter or add new questions'
                    : 'Get started by adding questions manually or generating them with AI'}
                </p>
              </div>
            ) : (
              questions.map((q, index) => (
                <div
                  key={q.id}
                  className={`grid grid-cols-[auto_auto_1fr_auto] gap-4 p-4 hover:bg-primary/5 transition-colors items-center ${
                    selectedIds.has(q.id) ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="pl-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(q.id)}
                      onChange={() => onToggleSelect(q.id)}
                      className="h-4 w-4 rounded border-primary/30 text-accent focus:ring-accent/50"
                    />
                  </div>

                  <div className="w-8 text-center text-sm font-medium text-foreground/60">
                    {index + 1}
                  </div>

                  <div className="min-w-0 pr-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                          q.type === QType.MCQ
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : q.type === QType.CODING
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : q.type === QType.ESSAY
                                ? 'bg-orange-50 text-orange-700 border-orange-200'
                                : 'bg-muted text-foreground border-border'
                        }`}
                      >
                        {q.type}
                      </span>
                    </div>
                    <p
                      className="text-sm font-medium text-foreground line-clamp-2"
                      title={q.prompt || ''}
                    >
                      {q.prompt || 'Untitled Question'}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-sm font-medium text-foreground w-16 text-right">
                      {q.points} pts
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onView(q)}
                        title="View Question"
                        className="p-2 hover:bg-primary/10 rounded-md hover:text-blue-600 transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onEdit(q)}
                        title="Edit Question"
                        className="p-2 hover:bg-primary/10 rounded-md hover:text-green-600 transition-colors"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDelete(q.id)}
                        title="Delete Question"
                        className="p-2 hover:bg-primary/10 rounded-md hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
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
