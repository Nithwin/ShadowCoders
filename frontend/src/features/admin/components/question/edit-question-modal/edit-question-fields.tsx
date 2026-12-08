import type { FieldErrors, UseFormRegister, UseFormWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/** Keywords offered as quick toggles when restricting coding submissions. */
export const RESTRICTED_KEYWORD_OPTIONS = [
  'sort',
  'reverse',
  'split',
  'eval',
  'exec',
  'system',
  'subprocess',
  'fetch',
  'axios',
  'requests',
];

/**
 * Splits a comma-separated keyword string into trimmed, non-empty entries.
 *
 * @param value - Raw comma-separated keyword input.
 * @returns The normalized keyword list.
 */
export const normalizeKeywordList = (value?: string) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

interface EditMcqFieldsProps {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  watch: UseFormWatch<any>;
  optionFields: Array<{ id: string }>;
  correctOptionIds: string[];
  onToggleCorrect: (optionId: string) => void;
  onAppendOption: () => void;
  onRemoveOption: (index: number) => void;
}

/**
 * Editable MCQ option list for the edit-question modal.
 *
 * @param props - Component props.
 * @param props.register - React Hook Form register function.
 * @param props.errors - Current form errors.
 * @param props.watch - React Hook Form watch function.
 * @param props.optionFields - Field-array entries for the options.
 * @param props.correctOptionIds - Ids of options marked correct.
 * @param props.onToggleCorrect - Toggles an option's correctness.
 * @param props.onAppendOption - Adds an option.
 * @param props.onRemoveOption - Removes an option by index.
 * @returns The MCQ option editor.
 */
export function EditMcqFields({
  register,
  errors,
  watch,
  optionFields,
  correctOptionIds,
  onToggleCorrect,
  onAppendOption,
  onRemoveOption,
}: EditMcqFieldsProps) {
  return (
    <div className="space-y-4 rounded-xl bg-muted/30 p-4">
      <div>
        <div className="flex justify-between items-center mb-3">
          <label className="block text-sm font-semibold text-foreground">
            Options <span className="text-destructive">*</span>
            <span className="ml-2 text-xs font-normal text-foreground/60">
              ({optionFields.length} option{optionFields.length !== 1 ? 's' : ''})
            </span>
          </label>
          <Button
            type="button"
            onClick={onAppendOption}
            disabled={optionFields.length >= 8}
            className="text-xs px-3 py-1.5"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add Option
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {optionFields.map((field, index) => {
            const currentOption = watch(`options.${index}`);
            const optionId = currentOption?.id || field.id;

            return (
              <div
                key={field.id}
                className="flex items-start gap-2 rounded-lg bg-background/60 p-3 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <Input
                    {...register(`options.${index}.text`)}
                    placeholder={`Option ${index + 1}`}
                    className="w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCorrect(optionId)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 ${
                    correctOptionIds.includes(optionId)
                      ? 'bg-primary text-white hover:bg-primary/90'
                      : 'bg-background text-foreground hover:bg-primary/20'
                  }`}
                >
                  {correctOptionIds.includes(optionId) ? '✓ Correct' : 'Mark Correct'}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveOption(index)}
                  disabled={optionFields.length <= 2}
                  className="p-2 text-destructive hover:bg-destructive/10 rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                  title={optionFields.length <= 2 ? 'Minimum 2 options required' : 'Remove option'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
        {'options' in errors && errors.options && (
          <p className="mt-2 text-sm text-destructive">{String(errors.options.message ?? '')}</p>
        )}
        {'correctOptionIds' in errors && errors.correctOptionIds && (
          <p className="mt-2 text-sm text-destructive">
            {String(errors.correctOptionIds.message ?? '')}
          </p>
        )}
      </div>
    </div>
  );
}

interface EditCodingFieldsProps {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  watch: UseFormWatch<any>;
  starterCode: string;
  selectedForbiddenKeywords: Set<string>;
  testcaseFields: Array<{ id: string }>;
  onToggleForbiddenKeyword: (keyword: string) => void;
  onAppendTestcase: () => void;
  onRemoveTestcase: (index: number) => void;
}

/**
 * Editable coding fields for the edit-question modal, including test cases.
 *
 * @param props - Component props.
 * @param props.register - React Hook Form register function.
 * @param props.errors - Current form errors.
 * @param props.watch - React Hook Form watch function.
 * @param props.starterCode - Current starter code for the byte counter.
 * @param props.selectedForbiddenKeywords - Lower-cased currently selected keywords.
 * @param props.testcaseFields - Field-array entries for test cases.
 * @param props.onToggleForbiddenKeyword - Toggles a quick-pick forbidden keyword.
 * @param props.onAppendTestcase - Adds a test case.
 * @param props.onRemoveTestcase - Removes a test case by index.
 * @returns The coding field group.
 */
export function EditCodingFields({
  register,
  errors,
  watch,
  starterCode,
  selectedForbiddenKeywords,
  testcaseFields,
  onToggleForbiddenKeyword,
  onAppendTestcase,
  onRemoveTestcase,
}: EditCodingFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-8 pt-6 lg:grid-cols-2">
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Starter Code (Optional)
          </label>
          <textarea
            {...register('starterCode')}
            rows={12}
            className="flex w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-y min-h-[250px]"
            placeholder="function solution() {&#10;  // Your code here&#10;}"
          />
          <p className="mt-1 text-xs text-foreground/60">
            Starter code size: {new TextEncoder().encode(starterCode).length} bytes
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-foreground mb-2">
            Forbidden Keywords (Optional)
          </label>
          <div className="mb-2 flex flex-wrap gap-2">
            {RESTRICTED_KEYWORD_OPTIONS.map((keyword) => {
              const isSelected = selectedForbiddenKeywords.has(keyword.toLowerCase());
              return (
                <button
                  key={keyword}
                  type="button"
                  onClick={() => onToggleForbiddenKeyword(keyword)}
                  className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/60 text-foreground hover:bg-muted'
                  }`}
                >
                  {keyword}
                </button>
              );
            })}
          </div>
          <Input
            {...register('config.forbiddenKeywords')}
            placeholder="e.g. sort, reverse, split (comma separated)"
            className="w-full"
          />
          <p className="mt-1 text-xs text-foreground/60">
            Students will be blocked from running or submitting code containing these words.
          </p>
        </div>
      </div>

      <div className="space-y-4 flex flex-col h-full">
        <div className="flex justify-between items-center">
          <label className="block text-sm font-semibold text-foreground">
            Test Cases <span className="text-destructive">*</span>
            <span className="ml-2 text-xs font-normal text-foreground/60">
              ({testcaseFields.length} test case{testcaseFields.length !== 1 ? 's' : ''})
            </span>
          </label>
          <Button type="button" onClick={onAppendTestcase} className="text-xs px-3 py-1.5">
            <Plus className="w-3 h-3 mr-1" />
            Add Test Case
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto rounded-xl bg-muted/30 p-4 max-h-[600px] custom-scrollbar pr-2">
          {testcaseFields.map((field, index) => (
            <div key={field.id} className="rounded-xl bg-background/60 p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-foreground">
                  Test Case {index + 1}
                  {watch(`testcases.${index}.isHidden`) && (
                    <span className="ml-2 px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded text-xs font-medium">
                      Hidden
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveTestcase(index)}
                  className="p-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                  title="Remove test case"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/70 mb-1.5">
                    Input
                  </label>
                  <textarea
                    {...register(`testcases.${index}.input`)}
                    rows={3}
                    className="flex w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-none"
                    placeholder="Enter input (e.g., '5\n10')"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/70 mb-1.5">
                    Expected Output
                  </label>
                  <textarea
                    {...register(`testcases.${index}.expectedOutput`)}
                    rows={3}
                    className="flex w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-none"
                    placeholder="Enter expected output"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register(`testcases.${index}.isHidden`)}
                    className="h-4 w-4 rounded border-primary/20 text-foreground focus:ring-primary/50 cursor-pointer"
                  />
                  <span className="text-sm text-foreground/80">Hidden test case</span>
                </label>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-foreground/70 whitespace-nowrap">
                    Timeout (ms):
                  </label>
                  <Input
                    type="number"
                    {...register(`testcases.${index}.timeoutMs`, { valueAsNumber: true })}
                    className="w-24 h-8 text-xs"
                    min="1000"
                    step="1000"
                  />
                </div>
              </div>
            </div>
          ))}
          {testcaseFields.length === 0 && (
            <div className="text-center rounded-xl bg-muted/30 py-12 text-foreground/60 text-sm">
              No test cases yet. Click &quot;Add Test Case&quot; to add one.
            </div>
          )}
        </div>
        {'testcases' in errors && errors.testcases && (
          <p className="mt-2 text-sm text-destructive">{String(errors.testcases.message ?? '')}</p>
        )}
      </div>
    </div>
  );
}

interface EditEssayFieldsProps {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
}

/**
 * Editable essay fields for the edit-question modal.
 *
 * @param props - Component props.
 * @param props.register - React Hook Form register function.
 * @param props.errors - Current form errors.
 * @returns The essay field group.
 */
export function EditEssayFields({ register, errors }: EditEssayFieldsProps) {
  return (
    <div>
      <label className="block text-sm font-semibold text-foreground mb-2">
        Word Limit (Optional)
      </label>
      <Input type="number" min="1" {...register('wordLimit')} placeholder="e.g. 500" />
      {'wordLimit' in errors && errors.wordLimit && (
        <p className="mt-1 text-sm text-destructive">{String(errors.wordLimit.message ?? '')}</p>
      )}
    </div>
  );
}
