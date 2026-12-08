import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { QuestionFormInput } from './question-form-schemas';

interface OptionListFieldProps {
  fields: Array<{ id: string }>;
  register: UseFormRegister<QuestionFormInput>;
  selectedOptionIds: string[];
  errors: FieldErrors<QuestionFormInput>;
  onToggle: (optionId: string) => void;
  onRemove: (index: number) => void;
  onAppend: () => void;
}

/**
 * Renders the editable option list used by MCQ and listening questions,
 * including correct-answer toggles and per-option removal.
 *
 * @param props - Component props.
 * @param props.fields - Field-array entries for the current options.
 * @param props.register - React Hook Form register function.
 * @param props.selectedOptionIds - Ids of options currently marked correct.
 * @param props.errors - Current form errors.
 * @param props.onToggle - Toggles an option as correct/incorrect.
 * @param props.onRemove - Removes the option at the given index.
 * @param props.onAppend - Adds a new option.
 * @returns The option editor.
 */
export default function OptionListField({
  fields,
  register,
  selectedOptionIds,
  errors,
  onToggle,
  onRemove,
  onAppend,
}: OptionListFieldProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-foreground">
          Options <span className="text-destructive">*</span>
        </label>
        {fields.length < 8 && (
          <Button type="button" onClick={onAppend} className="h-8 px-3 text-xs">
            <Plus className="w-3 h-3 mr-1" />
            Add Option
          </Button>
        )}
      </div>
      {fields.map((field, index) => (
        <div key={field.id} className="flex gap-2 items-start">
          <input
            type="checkbox"
            checked={selectedOptionIds.includes(field.id) || false}
            onChange={() => onToggle(field.id)}
            className="mt-2 h-4 w-4 rounded border-primary/20 text-foreground focus:ring-primary/50"
          />
          <div className="flex-1">
            <Input
              {...register(`options.${index}.text` as const)}
              placeholder={`Option ${index + 1}`}
              className="w-full"
            />
            <input type="hidden" {...register(`options.${index}.id` as const)} value={field.id} />
          </div>
          {fields.length > 2 && (
            <button
              type="button"
              onClick={() => {
                if (selectedOptionIds.includes(field.id)) {
                  onToggle(field.id);
                }
                onRemove(index);
              }}
              className="p-2 text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
      {'options' in errors && errors.options && (
        <p className="text-sm text-destructive">{errors.options.message}</p>
      )}
      {'correctOptionIds' in errors && errors.correctOptionIds && (
        <p className="text-sm text-destructive">{errors.correctOptionIds.message}</p>
      )}
    </div>
  );
}
