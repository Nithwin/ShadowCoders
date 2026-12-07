'use client';

import { AlertTriangle, Award, Clock, Medal } from 'lucide-react';
import { CircularProgress } from '@/components/ui/circular-progress';
import { Confetti } from '@/components/ui/confetti';
import {
  formatResultDate,
  formatScore,
  type AttemptResults,
} from '@/features/student/utils/results';

interface ResultsHeroProps {
  results: AttemptResults;
  percentage: number;
  performanceMessage: string;
  showConfetti: boolean;
}

/**
 * Celebratory summary for an unlocked result: optional auto-submit banner,
 * score ring, performance badge, and submitted/rank metadata.
 *
 * @param props - Component props.
 * @param props.results - Loaded attempt result.
 * @param props.percentage - Score percentage used by the ring and badge.
 * @param props.performanceMessage - Headline chosen for the score band.
 * @param props.showConfetti - Whether to play the confetti effect.
 * @returns The result hero section.
 */
export function ResultsHero({
  results,
  percentage,
  performanceMessage,
  showConfetti,
}: ResultsHeroProps) {
  const badgeStyles =
    percentage >= 90
      ? { backgroundColor: '#d1fae5', color: '#065f46' }
      : percentage >= 80
        ? { backgroundColor: '#dbeafe', color: '#1e40af' }
        : percentage >= 70
          ? { backgroundColor: '#ede9fe', color: '#5b21b6' }
          : percentage >= 60
            ? { backgroundColor: '#fef3c7', color: '#92400e' }
            : percentage >= 50
              ? { backgroundColor: '#fed7aa', color: '#9a3412' }
              : { backgroundColor: '#fee2e2', color: '#991b1b' };

  const badgeLabel =
    percentage >= 90
      ? 'Outstanding'
      : percentage >= 80
        ? 'Excellent'
        : percentage >= 70
          ? 'Great'
          : percentage >= 60
            ? 'Good'
            : percentage >= 50
              ? 'Fair'
              : 'Needs Improvement';

  return (
    <>
      {results.submissionType === 'AUTO' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-amber-100 rounded-lg text-amber-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-amber-900 mb-1">Auto-Submitted</h3>
              <p className="text-amber-800 mb-2">
                This exam was automatically submitted by the system.
              </p>
              {results.submissionReason && (
                <div className="bg-white border border-amber-200 rounded-lg p-3 text-sm font-medium text-amber-900">
                  Reason: {results.submissionReason}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="relative bg-gradient-to-br from-white via-white to-gray-50 rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
        <Confetti active={showConfetti} duration={3000} />

        <div className="p-8 lg:p-12">
          <div className="flex flex-col lg:flex-row items-center gap-12">
            <div className="flex-shrink-0">
              <CircularProgress
                percentage={percentage}
                size={220}
                strokeWidth={16}
                animate={true}
              />
            </div>

            <div className="flex-1 text-center lg:text-left">
              <div className="mb-4">
                <h2 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-2">
                  {performanceMessage}
                </h2>
                <p className="text-lg text-gray-600">
                  You scored{' '}
                  <span className="font-bold text-gray-900">{formatScore(results.score)}</span> out
                  of{' '}
                  <span className="font-bold text-gray-900">{formatScore(results.maxScore)}</span>{' '}
                  points
                </p>
              </div>

              <div
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold"
                style={badgeStyles}
              >
                <Award className="w-4 h-4" />
                {badgeLabel}
              </div>

              <div className="mt-6 flex flex-wrap gap-6 justify-center lg:justify-start">
                {results.submittedAt && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock className="w-5 h-5" />
                    <div>
                      <div className="text-xs text-gray-500">Submitted</div>
                      <div className="text-sm font-medium">
                        {formatResultDate(results.submittedAt)}
                      </div>
                    </div>
                  </div>
                )}

                {results.rank !== null &&
                  results.rank !== undefined &&
                  results.totalParticipants !== undefined && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Medal className="w-5 h-5" />
                      <div>
                        <div className="text-xs text-gray-500">Your Rank</div>
                        <div className="text-sm font-medium">
                          #{results.rank} of {results.totalParticipants}
                        </div>
                      </div>
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
