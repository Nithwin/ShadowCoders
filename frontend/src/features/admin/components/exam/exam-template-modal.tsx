'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface ExamTemplateModalProps {
  /** Whether the dialog is open. */
  open: boolean;
  /** Controls dialog visibility. */
  onOpenChange: (open: boolean) => void;
  /** Initial template title. */
  defaultTitle: string;
  /** Initial template description. */
  defaultDescription: string;
  /** Whether the create request is running. */
  isSubmitting: boolean;
  /** Creates the template from the provided values. */
  onCreate: (input: { title: string; description: string; isPublic: boolean }) => void;
}

/**
 * Dialog for saving the current exam structure as a reusable template.
 *
 * @param props - Component props.
 * @returns The save-as-template dialog.
 */
export function ExamTemplateModal({
  open,
  onOpenChange,
  defaultTitle,
  defaultDescription,
  isSubmitting,
  onCreate,
}: ExamTemplateModalProps) {
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDescription);
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setDescription(defaultDescription);
    setIsPublic(false);
  }, [open, defaultTitle, defaultDescription]);

  const handleCreate = () => {
    if (!title.trim()) return;
    onCreate({ title: title.trim(), description, isPublic });
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Save as template" size="md">
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-[12px] font-medium text-foreground">
            Template title
          </label>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-[13px] text-foreground focus:border-primary focus:outline-none"
            placeholder="e.g. Midterm exam template"
          />
        </div>

        <div>
          <label className="mb-1 block text-[12px] font-medium text-foreground">
            Description <span className="text-muted-foreground">(optional)</span>
          </label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-[96px] w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground focus:border-primary focus:outline-none"
            placeholder="Describe what this template contains."
          />
        </div>

        <div>
          <span className="mb-2 block text-[12px] font-medium text-foreground">Visibility</span>
          <div className="flex gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-foreground">
              <input
                type="radio"
                name="template-visibility"
                checked={!isPublic}
                onChange={() => setIsPublic(false)}
                className="h-3.5 w-3.5 accent-[var(--primary)]"
              />
              Private (only me)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-foreground">
              <input
                type="radio"
                name="template-visibility"
                checked={isPublic}
                onChange={() => setIsPublic(true)}
                className="h-3.5 w-3.5 accent-[var(--primary)]"
              />
              Public (all staff)
            </label>
          </div>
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
            onClick={handleCreate}
            disabled={isSubmitting || !title.trim()}
            className="h-9 rounded-lg px-3.5 text-[12px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Creating...
              </>
            ) : (
              'Create template'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
