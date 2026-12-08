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
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-foreground">Manage sections</h2>
          <p className="mt-1 max-w-2xl text-[12px] text-muted-foreground">
            Build the exam section by section, then assign questions to each section.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-medium text-primary">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" />
              {timingMode === 'OVERALL_ONLY'
                ? 'Overall timing'
                : timingMode === 'PER_SECTION_ONLY'
                  ? 'Per-section timing'
                  : 'Overall and section timing'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              {sectionLockPolicy === 'NONE'
                ? 'Sections unlocked'
                : sectionLockPolicy === 'LOCK_ON_COMPLETE'
                  ? 'Lock on complete'
                  : 'Linear, no backtrack'}
            </span>
          </div>
        </div>
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="h-9 rounded-lg px-3.5 text-[12px]"
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Create section
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl bg-card p-10 text-muted-foreground">
          <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-primary" />
          <span className="text-[12px]">Loading sections...</span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl bg-destructive/10 px-4 py-3 text-[12px] text-destructive">
          <p className="font-semibold">Could not load sections</p>
          <p className="mt-0.5 opacity-90">{error}</p>
        </div>
      ) : null}

      {missingDurationCount > 0 ? (
        <div className="rounded-xl bg-warning/10 px-4 py-3 text-[12px] text-warning">
          {missingDurationCount} section{missingDurationCount !== 1 ? 's are' : ' is'} missing a
          duration while section timing is enabled.
        </div>
      ) : null}

      {!isLoading && !error ? (
        sections.length === 0 ? (
          <div className="rounded-2xl bg-card px-6 py-12 text-center">
            <p className="text-[14px] font-semibold text-foreground">No sections yet</p>
            <p className="mx-auto mt-1 max-w-md text-[12px] text-muted-foreground">
              Start with a section such as Grammar MCQ, Technical MCQ, Easy Coding, or Advanced
              Coding.
            </p>
            <Button
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-4 h-9 rounded-lg px-3.5 text-[12px]"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add first section
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {sortedSections.map((section) => (
              <div
                key={section.id}
                draggable
                onDragStart={() => setDraggingSectionId(section.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDropReorder(section.id)}
                className={`flex flex-col rounded-2xl bg-card p-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-all ${
                  isReordering ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="cursor-grab rounded p-1.5 text-muted-foreground active:cursor-grabbing"
                      title="Drag to reorder section"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </button>
                    <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      Order {section.order}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSection(section.id, 'up')}
                      disabled={isReordering || sortedSections[0]?.id === section.id}
                      className="rounded-lg bg-[#24343c] p-1.5 text-white transition-colors hover:bg-[#1b272d] disabled:opacity-40"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(section.id, 'down')}
                      disabled={
                        isReordering || sortedSections[sortedSections.length - 1]?.id === section.id
                      }
                      className="rounded-lg bg-[#24343c] p-1.5 text-white transition-colors hover:bg-[#1b272d] disabled:opacity-40"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-3 font-heading text-xl font-semibold text-foreground">
                  {section.title}
                </h3>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                  <span className="font-medium text-primary">
                    {section.questions.length} question
                    {section.questions.length !== 1 ? 's' : ''}
                  </span>
                  <span className="text-muted-foreground">
                    {timingMode === 'OVERALL_ONLY'
                      ? 'Section timing disabled'
                      : section.durationMins
                        ? `${section.durationMins} min`
                        : 'Timing not set'}
                  </span>
                </div>

                <div className="mt-3 min-h-[72px] flex-1">
                  {section.questions.length > 0 ? (
                    <div className="max-h-32 space-y-1 overflow-y-auto">
                      {section.questions.map((sectionQuestion) => (
                        <div
                          key={sectionQuestion.questionId}
                          className="flex items-center justify-between gap-2 rounded-lg bg-background/70 px-2.5 py-1.5 text-[12px]"
                        >
                          <span className="min-w-0 flex-1 truncate text-foreground/80">
                            {sectionQuestion.order}.{' '}
                            {sectionQuestion.question.prompt || 'Untitled question'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveQuestion(section.id, sectionQuestion.questionId)
                            }
                            className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            title="Remove from section"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground/70">
                      No questions assigned yet.
                    </p>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setSelectedSection(section)}
                    className="inline-flex h-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
                    title="Manage questions"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSection(section)}
                    className="inline-flex h-8 items-center justify-center rounded-lg bg-[#3b4b55] text-white transition-colors hover:bg-[#2f3d46]"
                    title="Edit section"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(section.id)}
                    className="inline-flex h-8 items-center justify-center rounded-lg bg-destructive text-destructive-foreground transition-colors hover:bg-destructive/90"
                    title="Delete section"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {editingSection ? (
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
      ) : null}

      <CreateSectionModal
        examId={examId}
        timingMode={timingMode}
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSuccess={fetchSections}
        defaultOrder={sections.length + 1}
      />

      {selectedSection ? (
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
      ) : null}
    </div>
  );
}
