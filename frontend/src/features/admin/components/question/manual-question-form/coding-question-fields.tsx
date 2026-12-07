import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RESTRICTED_KEYWORD_OPTIONS, type QuestionFormInput } from './question-form-schemas';

interface CodingQuestionFieldsProps {
  register: UseFormRegister<QuestionFormInput>;
  errors: FieldErrors<QuestionFormInput>;
  starterCode: string;
  language?: string;
  selectedForbiddenKeywords: Set<string>;
  testcaseFields: Array<{ id: string }>;
  onToggleForbiddenKeyword: (keyword: string) => void;
  onAppendTestcase: () => void;
  onRemoveTestcase: (index: number) => void;
}

/**
 * Renders the coding-question fields: starter code, forbidden keywords,
 * language selection, optional SQL DDL and test cases.
 *
 * @param props - Component props.
 * @param props.register - React Hook Form register function.
 * @param props.errors - Current form errors.
 * @param props.starterCode - Current starter-code value for the byte counter.
 * @param props.language - Currently selected language.
 * @param props.selectedForbiddenKeywords - Lower-cased forbidden keywords already selected.
 * @param props.testcaseFields - Field-array entries for test cases.
 * @param props.onToggleForbiddenKeyword - Toggles a quick-pick forbidden keyword.
 * @param props.onAppendTestcase - Adds a test case.
 * @param props.onRemoveTestcase - Removes a test case by index.
 * @returns The coding question field group.
 */
export default function CodingQuestionFields({
  register,
  errors,
  starterCode,
  language,
  selectedForbiddenKeywords,
  testcaseFields,
  onToggleForbiddenKeyword,
  onAppendTestcase,
  onRemoveTestcase,
}: CodingQuestionFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Starter Code (Optional)
        </label>
        <textarea
          rows={6}
          {...register('starterCode')}
          className="flex w-full rounded-md border border-border bg-primary/10 px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 resize-none"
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
                className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                  isSelected
                    ? 'bg-primary text-white border-primary'
                    : 'bg-primary/5 text-foreground/80 border-primary/20 hover:bg-primary/10'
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

      <div>
        <label className="block text-sm font-semibold text-foreground mb-2">
          Language (Optional - for SQL questions)
        </label>
        <select
          {...register('language')}
          className="flex w-full rounded-md border border-border bg-primary/10 px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <option value="">General Coding (All Languages)</option>
          <option value="sql">SQL (SQLite)</option>
        </select>
        <p className="text-xs text-foreground/60 mt-1">
          Select &quot;SQL&quot; if this is a SQL question. Leave as &quot;General Coding&quot; for
          regular coding questions.
        </p>
      </div>

      {language === 'sql' && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <label className="block text-sm font-semibold text-blue-900 mb-2">
            Database Schema (DDL) <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={8}
            {...register('config.ddl')}
            className="flex w-full rounded-md border border-blue-300 bg-secondary px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 resize-none"
            placeholder="CREATE TABLE users (&#10;  id INTEGER PRIMARY KEY,&#10;  name TEXT NOT NULL&#10;);"
          />
          <div className="mt-2 text-xs text-blue-800">
            <p className="font-semibold">📝 Important:</p>
            <ul className="list-disc list-inside mt-1 space-y-1">
              <li>Include ONLY CREATE TABLE statements (schema definition)</li>
              <li>Do NOT include INSERT statements here</li>
              <li>INSERT statements go in test case inputs below</li>
            </ul>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-semibold text-foreground">
            Test Cases <span className="text-red-500">*</span>
          </label>
          <Button type="button" onClick={onAppendTestcase} className="h-8 px-3 text-xs">
            <Plus className="w-3 h-3 mr-1" />
            Add Test Case
          </Button>
        </div>
        {testcaseFields.map((field, index) => (
          <div key={field.id} className="p-3 border border-border rounded-md space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">Test Case {index + 1}</span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-xs text-foreground/70">
                  <input
                    type="checkbox"
                    {...register(`testcases.${index}.isHidden`)}
                    className="h-3 w-3"
                  />
                  Hidden
                </label>
                {testcaseFields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveTestcase(index)}
                    className="p-1 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={3}
              {...register(`testcases.${index}.input`)}
              placeholder="Input"
              className="flex w-full rounded-md border border-border bg-primary/10 px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            <textarea
              rows={3}
              {...register(`testcases.${index}.expectedOutput`)}
              placeholder="Expected Output"
              className="flex w-full rounded-md border border-border bg-primary/10 px-3 py-2 text-sm font-mono text-foreground placeholder:text-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            <Input
              type="number"
              {...register(`testcases.${index}.timeoutMs`, { valueAsNumber: true })}
              placeholder="Timeout (ms)"
              className="w-full"
            />
          </div>
        ))}
        {'testcases' in errors && errors.testcases && (
          <p className="text-sm text-red-500">{errors.testcases.message}</p>
        )}
      </div>
    </div>
  );
}
