'use client';

import { Award, Calendar, Clock, FileText } from 'lucide-react';
import { CameraPreview } from '@/features/student/components/exam/camera-preview';
import { type ExamDetail } from './exam-detail-types';

interface ExamDetailInfoProps {
  exam: ExamDetail;
}

/**
 * Exam metadata, optional camera preview for proctored attempts, and the
 * mode-specific instructions shown before starting.
 *
 * @param props - Component props.
 * @param props.exam - Exam being previewed.
 * @returns The information and instructions column.
 */
export function ExamDetailInfo({ exam }: ExamDetailInfoProps) {
  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Exam Information
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-start gap-2 p-2.5 bg-primary/5 rounded-lg">
            <Calendar className="w-4 h-4 text-foreground/60 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-foreground/70">Start Time</p>
              <p className="text-sm text-foreground font-semibold">{formatDate(exam.startAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2 p-2.5 bg-primary/5 rounded-lg">
            <Calendar className="w-4 h-4 text-foreground/60 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-foreground/70">End Time</p>
              <p className="text-sm text-foreground font-semibold">{formatDate(exam.endAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2 p-2.5 bg-primary/5 rounded-lg">
            <Clock className="w-4 h-4 text-foreground/60 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-foreground/70">Duration</p>
              <p className="text-sm text-foreground font-semibold">{exam.durationMins} minutes</p>
            </div>
          </div>
          {exam.maxAttempts && (
            <div className="flex items-start gap-2 p-2.5 bg-primary/5 rounded-lg">
              <Award className="w-4 h-4 text-foreground/60 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-foreground/70">Attempts</p>
                <p className="text-sm text-foreground font-semibold">
                  {exam.attemptCount || 0} / {exam.maxAttempts}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {exam.enableProctoring && (
        <div className="border-t border-primary/10 pt-4">
          <CameraPreview />
        </div>
      )}

      <div className="border-t border-primary/10 pt-4">
        <h2 className="text-lg font-semibold mb-2">Instructions</h2>
        <ul className="space-y-1.5 text-sm text-foreground/80 list-disc list-inside">
          {exam.mode === 'DYNAMIC' ? (
            <>
              <li>
                <strong>Adaptive Mode:</strong> Questions difficulty adjusts based on your
                performance.
              </li>
              <li>Solve thoroughly to unlock higher-tier questions and more points.</li>
              <li>
                Duration: <strong>{exam.durationMins} mins</strong>. Timer cannot be paused.
              </li>
              <li>Once you submit an answer, you may not be able to return (Adaptive).</li>
              <li>Review your code carefully before running test cases.</li>
            </>
          ) : (
            <>
              <li>Read questions carefully.</li>
              <li>
                Duration: <strong>{exam.durationMins} mins</strong>. Timer cannot be paused.
              </li>
              <li>Submit before time runs out.</li>
              <li>Review answers before final submission.</li>
            </>
          )}
          {exam.hasSpeakingQuestions && (
            <li className="text-amber-600 font-medium">
              Microphone access required for speaking Qs.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
