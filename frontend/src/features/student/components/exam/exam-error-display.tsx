'use client';

import { AlertCircle } from 'lucide-react';

interface ExamErrorDisplayProps {
  error: string;
}

/**
 * Renders a non-blocking error banner above the exam content so a failed
 * background action does not hide the questions the student is working on.
 *
 * @param props - Component props.
 * @param props.error - Message to display; renders nothing when empty.
 * @returns The error banner, or `null` when there is no error.
 */
export default function ExamErrorDisplay({ error }: ExamErrorDisplayProps) {
  if (!error) return null;

  return (
    <div className="max-w-[1920px] mx-auto p-4 w-full">
      <div className="bg-red-50 border border-red-200 rounded-md text-red-800 p-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      </div>
    </div>
  );
}
