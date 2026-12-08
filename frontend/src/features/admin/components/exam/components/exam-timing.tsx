import { type UseFormRegister, type FieldErrors, type UseFormWatch } from 'react-hook-form';
import { Clock, Info } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { type ExamFormInput } from '@/features/admin/components/exam/exam-form';
import { TimingMode, SectionLockPolicy } from '@/types';

interface ExamTimingProps {
  register: UseFormRegister<ExamFormInput>;
  errors: FieldErrors<ExamFormInput>;
  watch: UseFormWatch<ExamFormInput>;
}

/**
 * Timing fields for the exam schedule, duration and section lock policy.
 *
 * @param props - Component props.
 * @returns The timing field group.
 */
export function ExamTiming({ register, errors, watch }: ExamTimingProps) {
  const startAt = watch('startAt');
  const endAt = watch('endAt');
  const timingMode = watch('timingMode');
  const dateOrderInvalid = startAt && endAt && new Date(startAt) >= new Date(endAt);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Clock className="h-5 w-5 text-primary" />
        <div>
          <h3 className="font-heading text-xl font-semibold text-foreground">Schedule & timing</h3>
          <p className="text-[11px] text-muted-foreground">Dates, duration, and timing mode.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="startAt" className="mb-2 block text-[12px] font-medium text-foreground">
            Start time <span className="text-destructive">*</span>
          </label>
          <Input
            id="startAt"
            type="datetime-local"
            {...register('startAt')}
            step="60"
            className="w-full"
          />
          {errors.startAt ? (
            <p className="mt-1.5 text-[12px] text-destructive">{errors.startAt.message}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="endAt" className="mb-2 block text-[12px] font-medium text-foreground">
            End time <span className="text-destructive">*</span>
          </label>
          <Input
            id="endAt"
            type="datetime-local"
            {...register('endAt')}
            step="60"
            className="w-full"
          />
          {errors.endAt ? (
            <p className="mt-1.5 text-[12px] text-destructive">{errors.endAt.message}</p>
          ) : null}
        </div>
      </div>

      {dateOrderInvalid ? (
        <div className="flex items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-destructive">
          <Info className="h-3.5 w-3.5 shrink-0" />
          <p className="text-[12px]">Start time must be before the end time.</p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {timingMode === TimingMode.OVERALL_ONLY ? (
          <div>
            <label
              htmlFor="durationMins"
              className="mb-2 block text-[12px] font-medium text-foreground"
            >
              Overall duration <span className="text-destructive">*</span>
            </label>
            <Input
              id="durationMins"
              type="number"
              min={1}
              {...register('durationMins')}
              className="w-full"
              placeholder="e.g. 60"
            />
            {errors.durationMins ? (
              <p className="mt-1.5 text-[12px] text-destructive">{errors.durationMins.message}</p>
            ) : null}
          </div>
        ) : (
          <div>
            <span className="mb-2 block text-[12px] font-medium text-foreground">
              Overall duration
            </span>
            <div className="flex h-10 items-center rounded-lg bg-muted/50 px-3 text-[12px] text-muted-foreground">
              Calculated from section durations
            </div>
            <input type="hidden" {...register('durationMins')} />
          </div>
        )}

        <div>
          <label
            htmlFor="timingMode"
            className="mb-2 block text-[12px] font-medium text-foreground"
          >
            Timing mode <span className="text-destructive">*</span>
          </label>
          <select
            id="timingMode"
            {...register('timingMode')}
            className="flex h-10 w-full rounded-lg border border-border bg-background px-3 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <option value={TimingMode.OVERALL_ONLY}>Overall only</option>
            <option value={TimingMode.BOTH}>Both</option>
          </select>
          {errors.timingMode ? (
            <p className="mt-1.5 text-[12px] text-destructive">{errors.timingMode.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="sectionLockPolicy"
            className="mb-2 block text-[12px] font-medium text-foreground"
          >
            Section lock policy <span className="text-destructive">*</span>
          </label>
          <select
            id="sectionLockPolicy"
            {...register('sectionLockPolicy')}
            className="flex h-10 w-full rounded-lg border border-border bg-background px-3 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <option value={SectionLockPolicy.NONE}>None</option>
            <option value={SectionLockPolicy.LOCK_ON_COMPLETE}>Lock on complete</option>
            <option value={SectionLockPolicy.LINEAR_NO_BACKTRACK}>Linear (no backtrack)</option>
          </select>
          {errors.sectionLockPolicy ? (
            <p className="mt-1.5 text-[12px] text-destructive">
              {errors.sectionLockPolicy.message}
            </p>
          ) : null}
        </div>
      </div>

      {timingMode === TimingMode.BOTH ? (
        <div className="flex items-start gap-2 rounded-xl bg-warning/10 px-3 py-2.5 text-warning">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p className="text-[11px] leading-relaxed">
            Set each section duration in the <strong>Sections</strong> tab. The total timer is
            calculated automatically.
          </p>
        </div>
      ) : null}
    </div>
  );
}
