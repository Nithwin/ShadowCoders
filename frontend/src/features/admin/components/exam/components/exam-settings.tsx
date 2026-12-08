import {
  type UseFormRegister,
  type FieldErrors,
  type UseFormWatch,
  type UseFormSetValue,
} from 'react-hook-form';
import { Settings } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import {
  type ExamFormInput,
  AVAILABLE_LANGUAGES,
} from '@/features/admin/components/exam/exam-form';

interface ExamSettingsProps {
  register: UseFormRegister<ExamFormInput>;
  errors: FieldErrors<ExamFormInput>;
  watch: UseFormWatch<ExamFormInput>;
  setValue: UseFormSetValue<ExamFormInput>;
  showRandomize?: boolean;
  showNegativeMarking?: boolean;
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/**
 * Labelled toggle row used for boolean exam settings.
 *
 * @param props - Component props.
 * @returns The toggle row.
 */
function ToggleRow({ label, description, checked, onCheckedChange }: ToggleRowProps) {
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
 * Settings fields for randomization, result release, negative marking and
 * allowed languages.
 *
 * @param props - Component props.
 * @returns The settings field group.
 */
export function ExamSettings({
  register,
  errors,
  watch,
  setValue,
  showRandomize = true,
  showNegativeMarking = true,
}: ExamSettingsProps) {
  const selectedLanguages = watch('allowedLanguages') || [];
  const randomizeEnabled = watch('randomizeQuestions') ?? false;
  const releaseResults = watch('releaseResults') ?? true;

  /**
   * Adds or removes a language from the allowed list.
   *
   * @param language - Language value to toggle.
   */
  const toggleLanguage = (language: string) => {
    const next = selectedLanguages.includes(language)
      ? selectedLanguages.filter((item) => item !== language)
      : [...selectedLanguages, language];
    setValue('allowedLanguages', next, { shouldDirty: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Settings className="h-5 w-5 text-primary" />
        <div>
          <h3 className="font-heading text-xl font-semibold text-foreground">Settings</h3>
          <p className="text-[11px] text-muted-foreground">
            Randomization, languages, and marking.
          </p>
        </div>
      </div>

      <input type="hidden" value="STANDARD" {...register('mode')} />

      {showRandomize || showNegativeMarking ? (
        <div className="divide-y divide-border/70">
          {showRandomize ? (
            <ToggleRow
              label="Randomize question order"
              description="Each student receives a different question order while grading stays mapped to question IDs."
              checked={randomizeEnabled}
              onCheckedChange={(checked) =>
                setValue('randomizeQuestions', checked, { shouldDirty: true })
              }
            />
          ) : null}

          <ToggleRow
            label="Release results immediately"
            description="Students see their score as soon as they submit."
            checked={releaseResults}
            onCheckedChange={(checked) =>
              setValue('releaseResults', checked, { shouldDirty: true })
            }
          />

          {showNegativeMarking ? (
            <div className="pt-4">
              <label
                htmlFor="negativeMarkPerWrong"
                className="mb-2 block text-[12px] font-medium text-foreground"
              >
                Negative marking per wrong answer
              </label>
              <Input
                id="negativeMarkPerWrong"
                type="number"
                step="0.01"
                min="0"
                {...register('negativeMarkPerWrong')}
                placeholder="e.g. 0.25"
                className="w-full"
              />
              {errors.negativeMarkPerWrong ? (
                <p className="mt-1.5 text-[12px] text-destructive">
                  {errors.negativeMarkPerWrong.message as string}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div>
        <p className="text-[12px] font-medium text-foreground">Allowed programming languages</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Leave all unselected to allow every language.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {AVAILABLE_LANGUAGES.map((language) => {
            const selected = selectedLanguages.includes(language.value);
            return (
              <button
                key={language.value}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleLanguage(language.value)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                )}
              >
                {language.label}
              </button>
            );
          })}
        </div>
        <input type="hidden" {...register('allowedLanguages')} />
      </div>
    </div>
  );
}
