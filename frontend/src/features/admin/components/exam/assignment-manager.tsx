'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Users, Loader2, CheckCircle2, X, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Modal from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';

type Assignment = {
  id: string;
  assignToAll: boolean;
  cohortYear: number | null;
  cohortDepartment: string | null;
  cohortSection: string | null;
  studentIds: string[] | null;
  createdAt?: string; // Optional since it may not exist in the schema
};

interface AssignmentManagerProps {
  examId: string;
  examStatus: string;
  onUpdate?: () => void;
}

const assignExamSchema = z
  .object({
    assignToAll: z.boolean(),
    cohortYear: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => {
        if (val === '' || val === null || val === undefined) return undefined;
        const num = typeof val === 'string' ? Number(val) : val;
        return isNaN(num) ? undefined : num;
      })
      .pipe(z.number().int().min(1).max(6).optional()),
    cohortDepartment: z.string().max(50).optional(),
    cohortSection: z.string().max(10).optional(),
  })
  .refine(
    (data) => {
      const hasCohort = data.cohortYear || data.cohortDepartment || data.cohortSection;
      return data.assignToAll === true || hasCohort;
    },
    {
      message: 'Assignment requires setting "Assign to All" or providing cohort details',
      path: ['assignToAll'],
    },
  )
  .refine(
    (data) => {
      const hasCohort = data.cohortYear || data.cohortDepartment || data.cohortSection;
      if (data.assignToAll === true) {
        return !hasCohort;
      }
      return true;
    },
    {
      message: 'Cannot use "Assign to All" with cohort assignment methods',
      path: ['assignToAll'],
    },
  );

type AssignmentFormData = z.input<typeof assignExamSchema>;

/**
 * Manages exam assignments to all students or to a cohort.
 *
 * @param props - Component props.
 * @param props.examId - Exam being assigned.
 * @param props.examStatus - Current exam status; published exams are read-only.
 * @param props.onUpdate - Optional callback fired after assignments change.
 * @returns The assignment management panel.
 */
export default function AssignmentManager({
  examId,
  examStatus,
  onUpdate,
}: AssignmentManagerProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]); // fetchAssignments is stable and doesn't need to be in deps

  const fetchAssignments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/admin/exams/${examId}`);
      setAssignments(res.data.assignments || []);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      setError(error.response?.data?.error?.message || 'Failed to fetch assignments.');
    } finally {
      setIsLoading(false);
    }
  };

  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const handleDelete = async (assignment: Assignment) => {
    const confirmed = await confirm({
      title: 'Remove Assignment',
      message: 'Are you sure you want to remove this assignment?',
      confirmText: 'Remove',
      cancelText: 'Cancel',
      variant: 'warning',
    });
    if (!confirmed) {
      return;
    }
    try {
      await api.delete(`/admin/exams/${examId}/assignments/${assignment.id}`);
      setSuccessMessage('Assignment removed successfully');
      fetchAssignments();
      if (onUpdate) onUpdate();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to remove assignment');
    }
  };

  const formatAssignment = (assignment: Assignment): string => {
    if (assignment.assignToAll) {
      return 'All Students';
    }
    if (assignment.cohortYear && assignment.cohortDepartment && assignment.cohortSection) {
      return `Cohort: Year ${assignment.cohortYear}, ${assignment.cohortDepartment}, Section ${assignment.cohortSection}`;
    }
    if (assignment.studentIds && Array.isArray(assignment.studentIds)) {
      return `${assignment.studentIds.length} specific student(s)`;
    }
    return 'Unknown assignment';
  };

  return (
    <div className="p-6 bg-secondary border border-border rounded-lg shadow-md">
      <div className="flex flex-col md:flex-row justify-between md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold font-alan-sans text-foreground">Manage Assignments</h2>
          <p className="text-sm text-foreground/70 mt-1">
            Assign this exam to specific students, cohorts, or all students
          </p>
        </div>
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          disabled={examStatus === 'PUBLISHED'}
          title={
            examStatus === 'PUBLISHED' ? 'Cannot modify assignments after exam is published' : ''
          }
        >
          <Users className="w-4 h-4 mr-2" />
          Create Assignment
        </Button>
      </div>

      {examStatus === 'PUBLISHED' && (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md text-yellow-800 mb-4">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5" />
            <p className="text-sm">
              This exam is published. Assignments cannot be modified. Create a new assignment before
              publishing.
            </p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-primary/10 border border-primary/20 rounded-md text-primary mb-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            <p className="text-sm font-medium">{successMessage}</p>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="flex justify-center items-center p-8 text-foreground/70">
          <Loader2 className="w-6 h-6 animate-spin mr-3" />
          <span>Loading assignments...</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-800 mb-4">
          <p className="font-medium">Error:</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      )}

      {!isLoading && !error && (
        <div className="space-y-3">
          {assignments.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-primary/20 rounded-lg">
              <p className="text-foreground/60 text-lg mb-2">No assignments yet</p>
              <p className="text-foreground/50 text-sm">
                Create an assignment to make this exam available to students
              </p>
            </div>
          ) : (
            assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex items-center justify-between p-4 bg-primary/5 rounded-lg border border-border hover:border-ring transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-4 h-4 text-foreground/60" />
                    <p className="font-medium text-foreground">{formatAssignment(assignment)}</p>
                  </div>
                  {assignment.createdAt && (
                    <p className="text-xs text-foreground/60">
                      Created: {new Date(assignment.createdAt).toLocaleString()}
                    </p>
                  )}
                </div>
                {examStatus !== 'PUBLISHED' && (
                  <button
                    onClick={() => handleDelete(assignment)}
                    className="p-2 hover:bg-primary/10 rounded-md hover:text-red-600 transition-colors"
                    title="Remove Assignment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <CreateAssignmentModal
        examId={examId}
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSuccess={() => {
          fetchAssignments();
          if (onUpdate) onUpdate();
          setSuccessMessage('Assignment created successfully!');
          setTimeout(() => setSuccessMessage(null), 3000);
        }}
      />
    </div>
  );
}

function CreateAssignmentModal({
  examId,
  open,
  onOpenChange,
  onSuccess,
}: {
  examId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [assignmentType, setAssignmentType] = useState<'all' | 'cohort'>('all');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    reset,
  } = useForm<AssignmentFormData>({
    resolver: zodResolver(assignExamSchema),
    defaultValues: {
      assignToAll: false,
      cohortYear: undefined,
      cohortDepartment: '',
      cohortSection: '',
    },
  });

  useEffect(() => {
    if (assignmentType === 'all') {
      setValue('assignToAll', true);
      setValue('cohortYear', undefined);
      setValue('cohortDepartment', '');
      setValue('cohortSection', '');
    } else if (assignmentType === 'cohort') {
      setValue('assignToAll', false);
    }
  }, [assignmentType, setValue]);

  const onSubmit = async (data: AssignmentFormData) => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      const validatedData = assignExamSchema.parse(data);

      const payload: Record<string, unknown> = {
        assignToAll: validatedData.assignToAll || false,
      };

      if (validatedData.assignToAll) {
      } else if (assignmentType === 'cohort') {
        if (validatedData.cohortYear) payload.cohortYear = validatedData.cohortYear;
        if (validatedData.cohortDepartment)
          payload.cohortDepartment = validatedData.cohortDepartment;
        if (validatedData.cohortSection) payload.cohortSection = validatedData.cohortSection;
      }

      await api.post(`/admin/exams/${examId}/assign`, payload);
      onSuccess();
      onOpenChange(false);
      reset();
      setAssignmentType('all');
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error('Error creating assignment:', err);
      setApiError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to create assignment. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Create Assignment">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-foreground mb-3">
            Assignment Type <span className="text-red-500">*</span>
          </label>
          <div className="space-y-2">
            <label className="flex items-center gap-3 p-3 border border-border rounded-md cursor-pointer hover:bg-primary/5">
              <input
                type="radio"
                value="all"
                checked={assignmentType === 'all'}
                onChange={(e) => setAssignmentType(e.target.value as 'all')}
                className="h-4 w-4 text-foreground focus:ring-primary/50"
              />
              <div>
                <p className="font-medium text-foreground">Assign to All Students</p>
                <p className="text-xs text-foreground/60">
                  Make this exam available to all students in the system
                </p>
              </div>
            </label>
            <label className="flex items-center gap-3 p-3 border border-border rounded-md cursor-pointer hover:bg-primary/5">
              <input
                type="radio"
                value="cohort"
                checked={assignmentType === 'cohort'}
                onChange={(e) => setAssignmentType(e.target.value as 'cohort')}
                className="h-4 w-4 text-foreground focus:ring-primary/50"
              />
              <div>
                <p className="font-medium text-foreground">Assign by Cohort</p>
                <p className="text-xs text-foreground/60">
                  Assign to students based on year, department, and section
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Cohort Fields */}
        {assignmentType === 'cohort' && (
          <div className="space-y-4 p-4 bg-primary/5 rounded-md border border-border">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">Year</label>
                <Input
                  type="number"
                  min="1"
                  max="6"
                  {...register('cohortYear')}
                  placeholder="e.g. 1"
                />
                {errors.cohortYear && (
                  <p className="mt-1 text-sm text-red-500">{errors.cohortYear.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">
                  Department
                </label>
                <Input {...register('cohortDepartment')} placeholder="e.g. CSE" />
                {errors.cohortDepartment && (
                  <p className="mt-1 text-sm text-red-500">{errors.cohortDepartment.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">Section</label>
                <Input {...register('cohortSection')} placeholder="e.g. A" />
                {errors.cohortSection && (
                  <p className="mt-1 text-sm text-red-500">{errors.cohortSection.message}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-foreground/60">
              Leave fields empty to include all (e.g. Set Year=1 and leave Department empty for All
              Year 1 students)
            </p>
          </div>
        )}

        {errors.assignToAll && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-800 text-sm">
            <strong>Validation Error:</strong> {errors.assignToAll.message}
          </div>
        )}

        {apiError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-800 text-sm">
            <strong>Error:</strong> {apiError}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button
            type="button"
            className="!bg-secondary !border !border-border !text-foreground hover:!bg-muted hover:!text-foreground"
            onClick={() => {
              onOpenChange(false);
              reset();
              setAssignmentType('all');
            }}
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
                <Users className="w-4 h-4 mr-2" />
                Create Assignment
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
