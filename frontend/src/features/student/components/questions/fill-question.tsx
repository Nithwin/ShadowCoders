'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, PencilLine } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface FillQuestionProps {
  /** Question identifier. */
  questionId: string;
  /** Question prompt. */
  prompt: string;
  /** Points available. */
  points: number;
  /** Existing text answer. */
  answer?: { text?: string };
  /** Called when the answer changes. */
  onChange: (answer: { text: string }) => void;
  /** Optional report button. */
  reportButton?: React.ReactNode;
}

/**
 * Fill-in-the-blank question input.
 *
 * @param props - Component props.
 * @returns The fill-in-the-blank question UI.
 */
export default function FillQuestion({
  prompt,
  points,
  answer,
  onChange,
  reportButton,
}: FillQuestionProps) {
  const [value, setValue] = useState(answer?.text || '');

  useEffect(() => {
    setValue(answer?.text || '');
  }, [answer?.text]);

  return (
    <div className="flex h-full flex-col overflow-y-auto p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
          <PencilLine className="h-3.5 w-3.5" />
          Fill in the blank
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">{points} points</span>
      </div>

      <div className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
        <div className="prose prose-sm max-w-none text-[14px] leading-relaxed text-foreground">
          {prompt}
        </div>

        <div className="mt-5">
          <label className="mb-2 block text-[12px] font-medium text-foreground">Your answer</label>
          <Input
            value={value}
            onChange={(event) => {
              const next = event.target.value;
              setValue(next);
              onChange({ text: next });
            }}
            placeholder="Type your answer"
            className="h-11 text-[14px]"
            autoComplete="off"
          />
          <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
            <CheckCircle2 className="h-3 w-3 text-success" />
            Spelling and exact wording may matter depending on how the examiner set this question.
          </p>
        </div>
      </div>

      {reportButton ? <div className="mt-4">{reportButton}</div> : null}
    </div>
  );
}
