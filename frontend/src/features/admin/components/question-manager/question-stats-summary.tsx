import { QType } from '@/types';
import type { Question } from './types';

interface QuestionStatsSummaryProps {
  questions: Question[];
}

/**
 * Displays total question count, total points and per-type counts for an exam.
 *
 * @param props - Component props.
 * @param props.questions - All questions in the exam.
 * @returns The inline statistics strip.
 */
export default function QuestionStatsSummary({ questions }: QuestionStatsSummaryProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2 text-sm text-primary/80 bg-primary/5 px-4 py-2 rounded-lg border border-primary/10">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-primary">Total:</span>
        <span className="bg-white px-2 py-0.5 rounded border border-primary/20 font-mono text-xs">
          {questions.length} Qs
        </span>
      </div>
      <div className="w-px h-4 bg-primary/20" />
      <div className="flex items-center gap-2">
        <span className="font-semibold text-primary">Points:</span>
        <span className="bg-white px-2 py-0.5 rounded border border-primary/20 font-mono text-xs text-green-700 font-bold">
          {questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0)} pts
        </span>
      </div>
      <div className="w-px h-4 bg-primary/20" />
      <div className="flex items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5" title="Multiple Choice Questions">
          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
          <span>
            MCQ: <b>{questions.filter((q) => q.type === QType.MCQ).length}</b>
          </span>
        </div>
        <div className="flex items-center gap-1.5" title="Coding Questions">
          <span className="w-2 h-2 rounded-full bg-purple-500"></span>
          <span>
            Code: <b>{questions.filter((q) => q.type === QType.CODING).length}</b>
          </span>
        </div>
        <div className="flex items-center gap-1.5" title="Essay Questions">
          <span className="w-2 h-2 rounded-full bg-orange-500"></span>
          <span>
            Essay: <b>{questions.filter((q) => q.type === QType.ESSAY).length}</b>
          </span>
        </div>
      </div>
    </div>
  );
}
