import {
  type UseFormRegister,
  type FieldErrors,
  type UseFormWatch,
  type UseFormSetValue,
} from 'react-hook-form';
import { Shield } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { type ExamFormInput } from '@/features/admin/components/exam/exam-form';

interface ExamSecurityProps {
  register: UseFormRegister<ExamFormInput>;
  errors: FieldErrors<ExamFormInput>;
  watch?: UseFormWatch<ExamFormInput>;
  setValue: UseFormSetValue<ExamFormInput>;
}

interface SecurityToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/**
 * Labelled toggle row used for security controls.
 *
 * @param props - Component props.
 * @returns The security toggle row.
 */
function SecurityToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: SecurityToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Toggle checked={checked} onCheckedChange={onCheckedChange} label={label} />
    </div>
  );
}

/**
 * Security fields for attempt limits, tab-switch monitoring and camera
 * proctoring.
 *
 * @param props - Component props.
 * @returns The security field group.
 */
export function ExamSecurity({ register, errors, watch, setValue }: ExamSecurityProps) {
  const enableProctoring = watch?.('enableProctoring') ?? false;
  const maxTabSwitches = watch?.('maxTabSwitches');
  const strictMonitoring =
    maxTabSwitches !== null && maxTabSwitches !== undefined && maxTabSwitches !== '';

  /**
   * Enables or disables strict monitoring by controlling the tab-switch limit.
   *
   * @param enabled - Whether strict monitoring should be active.
   */
  const toggleStrictMonitoring = (enabled: boolean) => {
    setValue('maxTabSwitches', enabled ? (maxTabSwitches ?? 1) : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Shield className="h-5 w-5 text-primary" />
        <div>
          <h3 className="font-heading text-xl font-semibold text-foreground">Security</h3>
          <p className="text-[11px] text-muted-foreground">
            Attempt limits and anti-cheat controls.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor="maxAttempts"
            className="mb-2 block text-[12px] font-medium text-foreground"
          >
            Max attempts
          </label>
          <Input
            id="maxAttempts"
            type="number"
            min="1"
            {...register('maxAttempts')}
            placeholder="Unlimited"
            className="w-full"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">Leave empty for unlimited.</p>
          {errors.maxAttempts ? (
            <p className="mt-1 text-[12px] text-destructive">
              {errors.maxAttempts.message as string}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="maxTabSwitches"
            className="mb-2 block text-[12px] font-medium text-foreground"
          >
            Tab switch limit
          </label>
          <Input
            id="maxTabSwitches"
            type="number"
            min="0"
            {...register('maxTabSwitches')}
            placeholder="Unlimited"
            className="w-full"
            disabled={!strictMonitoring}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">Requires strict monitoring.</p>
          {errors.maxTabSwitches ? (
            <p className="mt-1 text-[12px] text-destructive">
              {errors.maxTabSwitches.message as string}
            </p>
          ) : null}
        </div>
      </div>

      <div className="divide-y divide-border/70 border-t border-border/70 pt-1">
        <SecurityToggleRow
          label="Strict monitoring"
          description="Detect tab switches and fullscreen exits during the attempt."
          checked={strictMonitoring}
          onCheckedChange={toggleStrictMonitoring}
        />
        <SecurityToggleRow
          label="Camera proctoring"
          description="Use the camera for presence checks during the attempt."
          checked={enableProctoring}
          onCheckedChange={(checked) =>
            setValue('enableProctoring', checked, { shouldDirty: true })
          }
        />
      </div>
    </div>
  );
}
