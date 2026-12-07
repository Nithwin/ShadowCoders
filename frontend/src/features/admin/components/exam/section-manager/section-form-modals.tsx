'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import Modal from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { createSectionSchema, type Section, type SectionFormData } from './section-schema';

interface CreateSectionModalProps {
  examId: string;
  timingMode: 'OVERALL_ONLY' | 'PER_SECTION_ONLY' | 'BOTH';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  defaultOrder: number;
}

/**
 * Modal for creating a new exam section.
 *
 * @param props - Component props.
 * @param props.examId - Exam the section belongs to.
 * @param props.timingMode - Controls whether section duration is editable.
 * @param props.open - Whether the modal is visible.
 * @param props.onOpenChange - Called when visibility changes.
 * @param props.onSuccess - Called after the section is created.
 * @param props.defaultOrder - Initial order value for the form.
 * @returns The create-section modal.
 */
export function CreateSectionModal({
  examId,
  timingMode,
  open,
  onOpenChange,
  onSuccess,
  defaultOrder,
}: CreateSectionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SectionFormData>({
    resolver: zodResolver(createSectionSchema),
    defaultValues: {
      title: '',
      order: defaultOrder,
      durationMins: undefined,
    },
  });

  const onSubmit = async (data: SectionFormData) => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const validatedData = createSectionSchema.parse(data);
      await api.post(`/admin/exams/${examId}/sections`, validatedData);
      onSuccess();
      onOpenChange(false);
      reset();
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error('Error creating section:', err);
      setApiError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to create section. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Create Section">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Section Title <span className="text-red-500">*</span>
          </label>
          <Input {...register('title')} placeholder="e.g., Part 1: Multiple Choice" />
          {errors.title && <p className="mt-1 text-sm text-red-500">{errors.title.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Order <span className="text-red-500">*</span>
          </label>
          <Input type="number" min="1" {...register('order')} />
          {errors.order && <p className="mt-1 text-sm text-red-500">{errors.order.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Duration (minutes, Optional)
          </label>
          <Input
            type="number"
            min="1"
            {...register('durationMins')}
            placeholder="e.g. 30"
            disabled={timingMode === 'OVERALL_ONLY'}
          />
          {timingMode === 'OVERALL_ONLY' && (
            <p className="mt-1 text-xs text-foreground/60">
              Section timing is disabled in Overall Only mode.
            </p>
          )}
          {errors.durationMins && (
            <p className="mt-1 text-sm text-red-500">{errors.durationMins.message}</p>
          )}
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                Create Section
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface EditSectionModalProps {
  section: Section;
  timingMode: 'OVERALL_ONLY' | 'PER_SECTION_ONLY' | 'BOTH';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Modal for editing an existing exam section.
 *
 * @param props - Component props.
 * @param props.section - Section being edited.
 * @param props.timingMode - Controls whether section duration is editable.
 * @param props.open - Whether the modal is visible.
 * @param props.onOpenChange - Called when visibility changes.
 * @param props.onSuccess - Called after the section is updated.
 * @returns The edit-section modal.
 */
export function EditSectionModal({
  section,
  timingMode,
  open,
  onOpenChange,
  onSuccess,
}: EditSectionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SectionFormData>({
    resolver: zodResolver(createSectionSchema),
    defaultValues: {
      title: section.title,
      order: section.order,
      durationMins: section.durationMins || undefined,
    },
  });

  const onSubmit = async (data: SectionFormData) => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const validatedData = createSectionSchema.parse(data);
      await api.put(`/admin/sections/${section.id}`, validatedData);
      onSuccess();
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error('Error updating section:', err);
      setApiError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to update section. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Edit Section">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Section Title <span className="text-red-500">*</span>
          </label>
          <Input {...register('title')} />
          {errors.title && <p className="mt-1 text-sm text-red-500">{errors.title.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Order <span className="text-red-500">*</span>
          </label>
          <Input type="number" min="1" {...register('order')} />
          {errors.order && <p className="mt-1 text-sm text-red-500">{errors.order.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Duration (minutes, Optional)
          </label>
          <Input
            type="number"
            min="1"
            {...register('durationMins')}
            disabled={timingMode === 'OVERALL_ONLY'}
          />
          {timingMode === 'OVERALL_ONLY' && (
            <p className="mt-1 text-xs text-foreground/60">
              Section timing is disabled in Overall Only mode.
            </p>
          )}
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
