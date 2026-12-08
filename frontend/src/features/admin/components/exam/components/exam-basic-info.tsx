import { type UseFormRegister, type FieldErrors } from 'react-hook-form';
import { FileText } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { type ExamFormInput } from '@/features/admin/components/exam/exam-form';

interface ExamBasicInfoProps {
  register: UseFormRegister<ExamFormInput>;
  errors: FieldErrors<ExamFormInput>;
}

/**
 * Basic exam information fields (title and description).
 *
 * @param props - Component props.
 * @returns The basic information field group.
 */
export function ExamBasicInfo({ register, errors }: ExamBasicInfoProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <FileText className="h-5 w-5 text-primary" />
        <div>
          <h3 className="font-heading text-xl font-semibold text-foreground">Basic info</h3>
          <p className="text-[11px] text-muted-foreground">Title and description.</p>
        </div>
      </div>

      <div>
        <label htmlFor="title" className="mb-2 block text-[12px] font-medium text-foreground">
          Exam title <span className="text-destructive">*</span>
        </label>
        <Input
          id="title"
          {...register('title')}
          placeholder="e.g. Midterm assessment — Data Structures"
          className="w-full"
        />
        {errors.title ? (
          <p className="mt-1.5 text-[12px] text-destructive">{errors.title.message}</p>
        ) : null}
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Choose a clear, descriptive title students will recognize.
        </p>
      </div>

      <div>
        <label htmlFor="description" className="mb-2 block text-[12px] font-medium text-foreground">
          Description
        </label>
        <textarea
          id="description"
          rows={4}
          {...register('description')}
          className="flex w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          placeholder="Optional description or instructions for students."
        />
        {errors.description ? (
          <p className="mt-1.5 text-[12px] text-destructive">{errors.description.message}</p>
        ) : null}
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Add instructions, topics covered, or other important information.
        </p>
      </div>
    </div>
  );
}
