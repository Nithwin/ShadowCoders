'use client';

import { CheckCircle2, Code, Eye, FileText, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { QType } from '@/types';
import { cn } from '@/lib/utils';

type Question = {
  id: string;
  order: number;
  type: QType;
  prompt: string | null;
  points: number;
  options?: Array<{ id: string; text: string }>;
  correctOptionIds?: string[];
  testcases?: Array<{
    input: string;
    expectedOutput: string;
    isHidden: boolean;
    timeoutMs: number;
  }>;
  starterCode?: string | null;
  wordLimit?: number | null;
  config?: {
    forbiddenKeywords?: string;
    ddl?: string;
    acceptedAnswers?: string[];
    caseSensitive?: boolean;
  } | null;
};

interface ViewQuestionModalProps {
  /** Question to display. */
  question: Question | null;
  /** Whether the modal is visible. */
  open: boolean;
  /** Called when visibility changes. */
  onOpenChange: (open: boolean) => void;
}

const TYPE_META: Record<
  QType,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  [QType.MCQ]: { label: 'Multiple choice', icon: CheckCircle2 },
  [QType.CODING]: { label: 'Coding', icon: Code },
  [QType.ESSAY]: { label: 'Essay', icon: FileText },
  [QType.SQL]: { label: 'SQL', icon: Code },
  [QType.FILL]: { label: 'Fill in the blank', icon: FileText },
  [QType.READING]: { label: 'Reading', icon: FileText },
  [QType.LISTENING]: { label: 'Listening', icon: FileText },
  [QType.SPEAKING]: { label: 'Speaking', icon: FileText },
};

/**
 * Read-only preview for a question, including type-specific details such as
 * options, starter code, and test cases.
 *
 * @param props - Component props.
 * @returns The question preview modal, or null when closed.
 */
export default function ViewQuestionModal({
  question,
  open,
  onOpenChange,
}: ViewQuestionModalProps) {
  if (!open || !question) return null;

  const isCodeQuestion = question.type === QType.CODING || question.type === QType.SQL;
  const typeMeta = TYPE_META[question.type] ?? { label: question.type, icon: FileText };
  const TypeIcon = typeMeta.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-card shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <TypeIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-2xl font-semibold leading-tight text-foreground">
                Question preview
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-semibold text-primary">{typeMeta.label}</span>
                <span className="text-muted-foreground">
                  Question #{question.order} · {question.points}{' '}
                  {question.points === 1 ? 'point' : 'points'}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="custom-scrollbar flex-1 overflow-y-auto p-6">
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
              Prompt
            </h3>
            <div className="rounded-xl bg-muted/40 p-5">
              {isCodeQuestion ? (
                <div className="text-[13px] leading-relaxed text-foreground">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ node, ...props }) => (
                        <h1 className="mb-3 mt-5 text-xl font-bold text-foreground" {...props} />
                      ),
                      h2: ({ node, ...props }) => (
                        <h2 className="mb-2 mt-4 text-lg font-bold text-foreground" {...props} />
                      ),
                      h3: ({ node, ...props }) => (
                        <h3
                          className="mb-2 mt-3 text-base font-semibold text-foreground"
                          {...props}
                        />
                      ),
                      p: ({ node, ...props }) => (
                        <p className="mb-3 leading-relaxed text-foreground" {...props} />
                      ),
                      code(props) {
                        const { children, className, node, ...rest } = props;
                        const match = /language-(\w+)/.exec(className || '');
                        const isInline = !match && !String(children).includes('\n');

                        if (isInline) {
                          return (
                            <code
                              {...rest}
                              className="mx-0.5 inline-block rounded bg-primary/10 px-1.5 py-0.5 align-middle font-mono text-[12px] text-primary"
                            >
                              {children}
                            </code>
                          );
                        }

                        return (
                          <code {...rest} className="border-none bg-transparent p-0 text-inherit">
                            {children}
                          </code>
                        );
                      },
                      pre: ({ node, ...props }) => (
                        <pre
                          {...props}
                          className="my-3 overflow-x-auto rounded-lg bg-[#0f1b20] p-4 font-mono text-[12px] text-gray-100"
                        />
                      ),
                      ul: ({ node, ...props }) => (
                        <ul className="mb-3 list-inside list-disc space-y-1 pl-4" {...props} />
                      ),
                      ol: ({ node, ...props }) => (
                        <ol className="mb-3 list-inside list-decimal space-y-1 pl-4" {...props} />
                      ),
                      li: ({ node, ...props }) => <li className="mb-1" {...props} />,
                      blockquote: ({ node, ...props }) => (
                        <blockquote
                          className="my-3 rounded-r border-l-4 border-primary bg-primary/5 py-2 pl-4 italic"
                          {...props}
                        />
                      ),
                      table: ({ node, ...props }) => (
                        <div className="my-3 overflow-x-auto rounded-lg bg-card">
                          <table className="min-w-full divide-y divide-border" {...props} />
                        </div>
                      ),
                      thead: ({ node, ...props }) => <thead className="bg-muted/60" {...props} />,
                      th: ({ node, ...props }) => (
                        <th
                          className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
                          {...props}
                        />
                      ),
                      td: ({ node, ...props }) => (
                        <td className="px-4 py-2.5 text-[12px] text-foreground" {...props} />
                      ),
                      a: ({ node, ...props }) => (
                        <a className="text-primary underline underline-offset-2" {...props} />
                      ),
                    }}
                  >
                    {question.prompt || 'No prompt provided'}
                  </ReactMarkdown>
                </div>
              ) : (
                <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                  {question.prompt || 'No prompt provided'}
                </div>
              )}
            </div>
          </section>

          {question.type === QType.MCQ && question.options ? (
            <section className="mt-5">
              <h3 className="mb-2 text-[12px] font-semibold text-foreground">Options</h3>
              <div className="space-y-2">
                {question.options.map((option, index) => {
                  const isCorrect = question.correctOptionIds?.includes(option.id);
                  return (
                    <div
                      key={option.id}
                      className={cn(
                        'flex items-start gap-3 rounded-xl px-4 py-3',
                        isCorrect ? 'bg-primary/10' : 'bg-muted/40',
                      )}
                    >
                      <span
                        className={cn(
                          'font-semibold',
                          isCorrect ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {String.fromCharCode(65 + index)}.
                      </span>
                      <span
                        className={cn(
                          'flex-1 text-[13px]',
                          isCorrect ? 'font-medium text-primary' : 'text-foreground',
                        )}
                      >
                        {option.text}
                      </span>
                      {isCorrect ? (
                        <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                          Correct
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {isCodeQuestion ? (
            <>
              {question.config?.forbiddenKeywords ? (
                <section className="mt-5">
                  <h3 className="mb-2 text-[12px] font-semibold text-foreground">
                    Forbidden keywords
                  </h3>
                  <div className="rounded-xl bg-destructive/10 p-4 font-mono text-[12px] font-medium text-destructive">
                    {question.config.forbiddenKeywords
                      .split(',')
                      .map((keyword) => keyword.trim())
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                </section>
              ) : null}

              {question.starterCode ? (
                <section className="mt-5">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-[12px] font-semibold text-foreground">Starter code</h3>
                    <span className="rounded-md bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {new TextEncoder().encode(question.starterCode).length} bytes
                    </span>
                  </div>
                  <pre className="overflow-x-auto rounded-xl bg-[#0f1b20] p-4 font-mono text-[12px] text-gray-100">
                    <code>{question.starterCode}</code>
                  </pre>
                </section>
              ) : null}

              {question.testcases && question.testcases.length > 0 ? (
                <section className="mt-5">
                  <h3 className="mb-2 text-[12px] font-semibold text-foreground">
                    Test cases ({question.testcases.length})
                  </h3>
                  <div className="space-y-3">
                    {question.testcases.map((testcase, index) => (
                      <div key={index} className="rounded-xl bg-muted/40 p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                          <span className="rounded bg-primary/10 px-2 py-0.5 text-primary">
                            Case {index + 1}
                          </span>
                          {testcase.isHidden ? (
                            <span className="rounded bg-warning/10 px-2 py-0.5 text-warning">
                              Hidden
                            </span>
                          ) : null}
                          {testcase.timeoutMs ? (
                            <span className="rounded bg-card px-2 py-0.5 text-muted-foreground">
                              {testcase.timeoutMs}ms timeout
                            </span>
                          ) : null}
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Input
                            </p>
                            <pre className="overflow-x-auto rounded-lg bg-card p-3 font-mono text-[12px] text-foreground">
                              {testcase.input || '(empty)'}
                            </pre>
                          </div>
                          <div>
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Expected output
                            </p>
                            <pre className="overflow-x-auto rounded-lg bg-card p-3 font-mono text-[12px] text-foreground">
                              {testcase.expectedOutput}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}

          {question.type === QType.FILL && question.config?.acceptedAnswers?.length ? (
            <section className="mt-5">
              <h3 className="mb-2 text-[12px] font-semibold text-foreground">Accepted answers</h3>
              <div className="flex flex-wrap gap-2">
                {question.config.acceptedAnswers.map((answer) => (
                  <span
                    key={answer}
                    className="rounded-md bg-primary/10 px-2.5 py-1 text-[12px] font-medium text-primary"
                  >
                    {answer}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {question.config.caseSensitive ? 'Case-sensitive match' : 'Case-insensitive match'}
              </p>
            </section>
          ) : null}

          {question.type === QType.ESSAY && question.wordLimit ? (
            <section className="mt-5">
              <h3 className="mb-2 text-[12px] font-semibold text-foreground">Word limit</h3>
              <div className="rounded-xl bg-muted/40 p-4 text-[13px] font-medium text-foreground">
                {question.wordLimit} words
              </div>
            </section>
          ) : null}
        </div>

        <footer className="flex justify-end border-t border-border px-6 py-3.5">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg bg-muted px-4 py-2 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/70"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
