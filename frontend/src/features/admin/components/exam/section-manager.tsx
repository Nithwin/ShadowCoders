'use client';

import { useState, useEffect, useMemo } from 'react';
import { api } from '@/lib/api';
import {
  Edit,
  Trash2,
  Loader2,
  X,
  Plus,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Clock3,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';
import { type Question, type Section } from './section-manager/section-schema';
import { CreateSectionModal, EditSectionModal } from './section-manager/section-form-modals';
import ManageSectionQuestionsModal from './section-manager/manage-section-questions-modal';

interface SectionManagerProps {
  examId: string;
  questions: Question[];
  timingMode?: 'OVERALL_ONLY' | 'PER_SECTION_ONLY' | 'BOTH';
  sectionLockPolicy?: 'NONE' | 'LOCK_ON_COMPLETE' | 'LINEAR_NO_BACKTRACK';
}

/**
 * Lets an admin create, reorder, edit and delete exam sections and assign
 * questions to each section.
 *
 * @param props - Component props.
 * @param props.examId - Exam whose sections are managed.
 * @param props.questions - Questions available for assignment.
 * @param props.timingMode - Exam timing mode, used to show section-duration hints.
 * @param props.sectionLockPolicy - Exam section lock policy, displayed as a badge.
 * @returns The section management panel.
 */
export default function SectionManager({
  examId,
  questions,
  timingMode = 'OVERALL_ONLY',
  sectionLockPolicy = 'NONE',
}: SectionManagerProps) {
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();
  const [sections, setSections] = useState<Section[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [selectedSection, setSelectedSection] = useState<Section | null>(null);
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(null);

  const sortedSections = useMemo(() => [...sections].sort((a, b) => a.order - b.order), [sections]);

  const missingDurationCount = useMemo(() => {
    if (timingMode !== 'PER_SECTION_ONLY' && timingMode !== 'BOTH') return 0;
    return sortedSections.filter((s) => !s.durationMins || s.durationMins <= 0).length;
  }, [sortedSections, timingMode]);

  const fetchSections = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/admin/exams/${examId}/sections`);
      setSections(res.data);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      setError(error.response?.data?.error?.message || 'Failed to fetch sections.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (examId) {
      fetchSections();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  useEffect(() => {
    const sectionQuestionIds = new Set(
      sections.flatMap((s) => s.questions.map((q) => q.questionId)),
    );
    const uniqueQuestions = questions.filter(
      (q, index, arr) => arr.findIndex((a) => a.id === q.id) === index,
    );
    const available = uniqueQuestions.filter((q) => !sectionQuestionIds.has(q.id));
    setAvailableQuestions(available);
  }, [sections, questions]);

  const persistSectionOrder = async (nextSections: Section[]) => {
    setIsReordering(true);
    try {
      const sorted = [...nextSections].sort((a, b) => a.order - b.order);
      await Promise.all(
        sorted.map((section, idx) =>
          api.put(`/admin/sections/${section.id}`, {
            title: section.title,
            description: section.description || undefined,
            durationMins: section.durationMins || undefined,
            order: idx + 1,
          }),
        ),
      );
      toast.success('Section order updated');
      fetchSections();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      toast.error(error.response?.data?.error?.message || 'Failed to reorder sections');
      fetchSections();
    } finally {
      setIsReordering(false);
      setDraggingSectionId(null);
    }
  };

  const moveSection = (sectionId: string, direction: 'up' | 'down') => {
    const list = [...sortedSections];
    const currentIndex = list.findIndex((s) => s.id === sectionId);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const [moved] = list.splice(currentIndex, 1);
    list.splice(targetIndex, 0, moved);

    const reordered = list.map((section, idx) => ({ ...section, order: idx + 1 }));
    setSections(reordered);
    persistSectionOrder(reordered);
  };

  const handleDropReorder = (targetSectionId: string) => {
    if (!draggingSectionId || draggingSectionId === targetSectionId) return;
    const list = [...sortedSections];
    const fromIndex = list.findIndex((s) => s.id === draggingSectionId);
    const toIndex = list.findIndex((s) => s.id === targetSectionId);
    if (fromIndex < 0 || toIndex < 0) return;

    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    const reordered = list.map((section, idx) => ({ ...section, order: idx + 1 }));
    setSections(reordered);
    persistSectionOrder(reordered);
  };

  const handleDelete = async (sectionId: string) => {
    const confirmed = await confirm({
      title: 'Delete Section',
      message:
        'Are you sure you want to delete this section? This will remove all question assignments from this section.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!confirmed) {
      return;
    }
    try {
      await api.delete(`/admin/sections/${sectionId}`);
      toast.success('Section deleted successfully!');
      fetchSections();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to delete section.');
    }
  };

  const handleRemoveQuestion = async (sectionId: string, questionId: string) => {
    try {
      await api.delete(`/admin/sections/${sectionId}/questions/${questionId}`);
      toast.success('Question removed from section successfully!');
      fetchSections();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(
        error.response?.data?.error?.message || 'Failed to remove question from section.',
      );
    }
  };

  return (
    <div className="p-6 bg-secondary border border-border rounded-lg shadow-md">
      <div className="flex flex-col md:flex-row justify-between md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold font-alan-sans text-foreground">Manage Sections</h2>
          <p className="text-sm text-foreground/70 mt-1">
            Build your exam section-wise: create custom sections and assign questions to each
            section.
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-foreground px-2 py-1 rounded-full border border-border">
              <Clock3 className="w-3 h-3" />
              Timing:{' '}
              {timingMode === 'OVERALL_ONLY'
                ? 'Overall Only'
                : timingMode === 'PER_SECTION_ONLY'
                  ? 'Per Section'
                  : 'Both'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-foreground px-2 py-1 rounded-full border border-border">
              <Lock className="w-3 h-3" />
              Lock:{' '}
              {sectionLockPolicy === 'NONE'
                ? 'Unlocked'
                : sectionLockPolicy === 'LOCK_ON_COMPLETE'
                  ? 'Lock on Complete'
                  : 'Linear No Backtrack'}
            </span>
          </div>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Create Section
        </Button>
      </div>

      {isLoading && (
        <div className="flex justify-center items-center p-8 text-foreground/70">
          <Loader2 className="w-6 h-6 animate-spin mr-3" />
          <span>Loading sections...</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-800 mb-4">
          <p className="font-medium">Error:</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      )}

      {missingDurationCount > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-amber-800 mb-4 text-sm">
          {missingDurationCount} section{missingDurationCount !== 1 ? 's are' : ' is'} missing
          duration while section timing is enabled.
        </div>
      )}

      {!isLoading && !error && (
        <div className="space-y-4">
          {sections.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-primary/20 rounded-lg">
              <p className="text-foreground/60 text-lg mb-2">No sections created yet</p>
              <p className="text-foreground/50 text-sm">
                Start by creating a section like Grammar MCQ, Technical MCQ, Easy Coding, or
                Advanced Coding.
              </p>
              <Button onClick={() => setIsCreateModalOpen(true)} className="mt-4">
                <Plus className="w-4 h-4 mr-2" />
                Add First Section
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {sortedSections.map((section) => (
                <div
                  key={section.id}
                  draggable
                  onDragStart={() => setDraggingSectionId(section.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropReorder(section.id)}
                  className={`border border-border rounded-lg p-4 bg-primary/5 hover:bg-primary/10 transition-colors ${isReordering ? 'opacity-70' : ''}`}
                >
                  <div className="flex flex-col h-full">
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="p-1 rounded border border-border bg-secondary text-foreground/70 cursor-grab active:cursor-grabbing"
                            title="Drag to reorder section"
                          >
                            <GripVertical className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-semibold bg-primary/20 text-foreground px-2 py-1 rounded-full">
                            Order {section.order}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSection(section.id, 'up')}
                            disabled={isReordering || sortedSections[0]?.id === section.id}
                            className="p-1 rounded border border-border bg-secondary text-foreground disabled:opacity-40"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(section.id, 'down')}
                            disabled={
                              isReordering ||
                              sortedSections[sortedSections.length - 1]?.id === section.id
                            }
                            className="p-1 rounded border border-border bg-secondary text-foreground disabled:opacity-40"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-semibold text-foreground">{section.title}</h3>
                      </div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-xs bg-primary/20 text-foreground px-2 py-1 rounded-full">
                          {section.questions.length} question
                          {section.questions.length !== 1 ? 's' : ''}
                        </span>
                        <span className="text-xs text-foreground/70 border border-border bg-secondary px-2 py-1 rounded-full">
                          {timingMode === 'OVERALL_ONLY'
                            ? 'Section timing disabled'
                            : section.durationMins
                              ? `${section.durationMins} mins`
                              : 'Timing not set'}
                        </span>
                      </div>
                      {section.questions.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-primary/10">
                          <p className="text-xs font-medium text-foreground/60 mb-2">Questions:</p>
                          <div className="space-y-1 max-h-32 overflow-y-auto">
                            {section.questions.map((sq) => (
                              <div
                                key={sq.questionId}
                                className="flex items-center justify-between p-2 bg-primary/5 rounded text-sm"
                              >
                                <span className="text-foreground/80 truncate flex-1">
                                  {sq.order}. {sq.question.prompt || 'Untitled Question'}
                                </span>
                                <button
                                  onClick={() => handleRemoveQuestion(section.id, sq.questionId)}
                                  className="text-red-600 hover:text-red-700 p-1 ml-2 flex-shrink-0"
                                  title="Remove from section"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-primary/10">
                      <div className="grid grid-cols-3 gap-2">
                        <Button
                          onClick={() => setSelectedSection(section)}
                          className="bg-secondary border border-border text-foreground hover:bg-primary/10"
                          title="Manage Questions"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                        <Button
                          onClick={() => setEditingSection(section)}
                          className="bg-secondary border border-border text-foreground hover:bg-primary/10"
                          title="Edit Section"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          onClick={() => handleDelete(section.id)}
                          className="bg-secondary border border-red-200 text-red-600 hover:bg-red-50"
                          title="Delete Section"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editingSection && (
        <EditSectionModal
          section={editingSection}
          timingMode={timingMode}
          open={!!editingSection}
          onOpenChange={(open) => !open && setEditingSection(null)}
          onSuccess={() => {
            fetchSections();
            setEditingSection(null);
          }}
        />
      )}

      <CreateSectionModal
        examId={examId}
        timingMode={timingMode}
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSuccess={fetchSections}
        defaultOrder={sections.length + 1}
      />

      {selectedSection && (
        <ManageSectionQuestionsModal
          section={selectedSection}
          availableQuestions={availableQuestions}
          open={!!selectedSection}
          onOpenChange={(open) => !open && setSelectedSection(null)}
          onSuccess={() => {
            fetchSections();
            setSelectedSection(null);
          }}
        />
      )}
    </div>
  );
}
