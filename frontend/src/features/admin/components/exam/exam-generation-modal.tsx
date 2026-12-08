'use client';

import { useEffect, useState } from 'react';
import { Info, Loader2, Wand2 } from 'lucide-react';
import Modal from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface ExamGenerationModalProps {
  /** Whether the dialog is open. */
  open: boolean;
  /** Controls dialog visibility. */
  onOpenChange: (open: boolean) => void;
  /** Number of questions generated per difficulty level. */
  questionCount: number;
  /** Whether the generation request is running. */
  isGenerating: boolean;
  /** Starts generation with an optional custom prompt. */
  onGenerate: (prompt: string) => void;
}

/**
 * Dialog for regenerating a dynamic exam's question pool.
 *
 * @param props - Component props.
 * @returns The generation dialog.
 */
export function ExamGenerationModal({
  open,
  onOpenChange,
  questionCount,
  isGenerating,
  onGenerate,
}: ExamGenerationModalProps) {
  const [prompt, setPrompt] = useState('');

  useEffect(() => {
    if (open) setPrompt('');
  }, [open]);

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Generate questions" size="md">
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-info/10 px-4 py-3 text-info">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-[12px] leading-relaxed">
            This generates <strong>{questionCount} questions</strong> for each difficulty level
            (easy, medium, hard), for a total of <strong>{questionCount * 3} questions</strong>.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-[12px] font-medium text-foreground">
            Custom prompt <span className="text-muted-foreground">(optional)</span>
          </label>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            className="min-h-[96px] w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground focus:border-primary focus:outline-none"
            placeholder="e.g. Focus on time complexity of sorting algorithms."
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Leave empty to generate from the configured topics.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground hover:bg-muted/70"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => onGenerate(prompt)}
            disabled={isGenerating}
            className="h-9 rounded-lg px-3.5 text-[12px]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
