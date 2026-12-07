'use client';

import { type QType } from '@/types';

interface QuestionHeaderProps {
  type: QType;
  points: number;
}

/**
 * Compact header for question types that do not render their own chrome,
 * showing the question type and its point value.
 *
 * @param props - Component props.
 * @param props.type - Question type label.
 * @param props.points - Points awarded for the question.
 * @returns The question metadata header.
 */
export default function QuestionHeader({ type, points }: QuestionHeaderProps) {
  return (
    <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-bold border border-blue-200">
          {type}
        </span>
        <span className="px-3 py-1.5 bg-amber-100 text-amber-800 rounded-lg text-sm font-semibold border border-amber-300">
          {points} {points === 1 ? 'point' : 'points'}
        </span>
      </div>
    </div>
  );
}
