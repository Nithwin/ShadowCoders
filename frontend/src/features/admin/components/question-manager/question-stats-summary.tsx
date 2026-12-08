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
  const totalPoints = questions.reduce((sum, question) => sum + (Number(question.points) || 0), 0);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-muted-foreground">
      <span>
        Total: <strong className="font-semibold text-foreground">{questions.length}</strong>{' '}
        questions
      </span>
      <span>
        Points: <strong className="font-semibold text-primary">{totalPoints}</strong>
      </span>
      <span>
        MCQ:{' '}
        <strong className="font-semibold text-foreground">
          {questions.filter((question) => question.type === QType.MCQ).length}
        </strong>
      </span>
      <span>
        Coding:{' '}
        <strong className="font-semibold text-foreground">
          {questions.filter((question) => question.type === QType.CODING).length}
        </strong>
      </span>
      <span>
        Essay:{' '}
        <strong className="font-semibold text-foreground">
          {questions.filter((question) => question.type === QType.ESSAY).length}
        </strong>
      </span>
    </div>
  );
}
