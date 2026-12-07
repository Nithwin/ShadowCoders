'use client';

import { useMemo } from 'react';

type PromptSize = 'compact' | 'default';

type QuestionPromptProps = {
  prompt: string;
  /** Controls heading scale and prose density. Defaults to the large exam layout. */
  size?: PromptSize;
};

const HEADING_CLASSES: Record<PromptSize, { h1: string; h2: string; h3: string; prose: string }> = {
  compact: {
    prose: 'prose prose-sm max-w-none',
    h1: 'text-lg font-bold text-foreground mt-6 mb-4',
    h2: 'text-base font-bold text-foreground mt-5 mb-3',
    h3: 'text-sm font-semibold text-foreground mt-4 mb-2',
  },
  default: {
    prose: 'prose prose-lg max-w-none',
    h1: 'text-2xl font-bold text-foreground mt-8 mb-5',
    h2: 'text-xl font-bold text-foreground mt-7 mb-4',
    h3: 'text-lg font-semibold text-foreground mt-6 mb-3',
  },
};

function renderPromptHtml(prompt: string, size: PromptSize): string {
  const { h1, h2, h3 } = HEADING_CLASSES[size];
  let html = prompt;

  const lines = html.split('\n');
  html = lines
    .map((line) => {
      if (/^###\s+(.+)$/.test(line)) {
        return line.replace(/^###\s+(.+)$/, `<h3 class="${h3}">$1</h3>`);
      }
      if (/^##\s+(.+)$/.test(line)) {
        return line.replace(/^##\s+(.+)$/, `<h2 class="${h2}">$1</h2>`);
      }
      if (/^#\s+(.+)$/.test(line)) {
        return line.replace(/^#\s+(.+)$/, `<h1 class="${h1}">$1</h1>`);
      }
      return line;
    })
    .join('\n');

  html = html.replace(/\*\*(.*?)\*\*/g, (match, content) => {
    // Skip matches that are actually part of an HTML tag or attribute.
    if (match.includes('<') || match.includes('>')) return match;
    return `<strong class="font-bold">${content}</strong>`;
  });
  html = html.replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '<em class="italic">$1</em>');
  html = html.replace(
    /`([^`\n]+)`/g,
    '<code class="bg-muted px-1.5 py-0.5 rounded text-sm font-mono text-foreground">$1</code>',
  );
  html = html.replace(/\n/g, '<br />');
  return html;
}

/**
 * Renders the lightweight Markdown subset supported by exam prompts (headings,
 * bold, italics, inline code, and line breaks) for non-coding question types.
 *
 * @param props - Component props.
 * @param props.prompt - Raw prompt text stored on the question.
 * @param props.size - Heading scale and prose density; `compact` is used by the
 * essay split view and `default` by the other question layouts.
 * @returns The formatted prompt block.
 */
export default function QuestionPrompt({ prompt, size = 'default' }: QuestionPromptProps) {
  const html = useMemo(() => renderPromptHtml(prompt, size), [prompt, size]);

  return (
    <div className={HEADING_CLASSES[size].prose}>
      <div
        className="text-foreground whitespace-pre-wrap leading-relaxed text-base font-medium"
        // Prompt markup is authored by exam administrators and follows the
        // restricted converter above, so it is treated as trusted content.
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
