import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import type { ExamActivity } from '@/lib/socket';
import type { AttemptDetails, KeyboardViolation } from './types';

interface MonitorActivityTableProps {
  activities: ExamActivity[];
  attemptDetails: Map<string, AttemptDetails>;
  keyboardViolations: Map<string, KeyboardViolation>;
  searchQuery: string;
  examId: string;
  showActivityCount: boolean;
  onView: (attemptId: string) => void;
  onClearSearch: () => void;
  onResolveViolation: (violation: KeyboardViolation, action: 'force-submit' | 'continue') => void;
  onResumeAttempt: (attemptId: string, studentName: string) => void;
}

/**
 * Formats a duration in seconds as a compact `h m s` string.
 *
 * @param seconds - Duration in seconds.
 * @returns A human-readable duration, for example `1h 4m 9s`.
 */
function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  return `${minutes}m ${secs}s`;
}

/**
 * Renders the live student activity table with per-attempt status, progress,
 * timing and admin actions.
 *
 * @param props - Component props.
 * @param props.activities - Already deduplicated and filtered activities.
 * @param props.attemptDetails - Database-backed attempt details keyed by attempt id.
 * @param props.keyboardViolations - Active violations keyed by attempt id.
 * @param props.searchQuery - Active search term used for the empty state copy.
 * @param props.examId - Identifier of the exam being monitored.
 * @param props.showActivityCount - Whether to show the activity count badge.
 * @param props.onView - Opens the detailed tracking view for an attempt.
 * @param props.onClearSearch - Clears the current search filter.
 * @param props.onResolveViolation - Resolves a keyboard violation.
 * @param props.onResumeAttempt - Resumes an auto-submitted attempt.
 * @returns The student activity card.
 */
export default function MonitorActivityTable({
  activities,
  attemptDetails,
  keyboardViolations,
  searchQuery,
  examId,
  showActivityCount,
  onView,
  onClearSearch,
  onResolveViolation,
  onResumeAttempt,
}: MonitorActivityTableProps) {
  const getActualStatus = (activity: ExamActivity): string => {
    const details = attemptDetails.get(activity.attemptId);
    if (details) {
      return details.status;
    }
    return activity.status === 'submitted'
      ? 'SUBMITTED'
      : activity.status === 'active'
        ? 'IN_PROGRESS'
        : 'IN_PROGRESS';
  };

  return (
    <div className="bg-secondary rounded-2xl shadow-xl border-2 border-primary/10 overflow-hidden">
      <div className="p-6 border-b-2 border-primary/10 bg-gradient-to-r from-primary/10 to-primary/5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-primary">Student Activity</h2>
            <p className="text-sm text-primary/60 mt-1">Real-time tracking of student progress</p>
          </div>
          {showActivityCount && (
            <div className="flex items-center gap-2 text-sm text-primary/60">
              <Activity className="w-4 h-4" />
              <span>{activities.length} active</span>
            </div>
          )}
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="p-16 text-center">
          <Users className="w-16 h-16 text-primary/30 mx-auto mb-4" />
          <p className="text-lg font-semibold text-primary mb-2">
            {searchQuery ? 'No students found' : 'No students currently taking this exam'}
          </p>
          {searchQuery && (
            <button
              onClick={onClearSearch}
              className="text-sm text-primary/60 hover:text-primary mt-2 underline"
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-primary/5 border-b-2 border-primary/10">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Student
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Progress
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Current Question
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Time Spent
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Last Activity
                </th>
                <th className="px-6 py-4 text-left text-xs font-bold text-primary/70 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-secondary divide-y divide-primary/10">
              {activities.map((activity) => {
                const progress = Math.round(
                  (activity.answeredCount / activity.totalQuestions) * 100,
                );
                const lastActivity = new Date(activity.lastActivity);
                const timeSince = Math.floor(
                  (new Date().getTime() - lastActivity.getTime()) / 1000,
                );
                const timeSinceText =
                  timeSince < 60
                    ? `${timeSince}s ago`
                    : timeSince < 3600
                      ? `${Math.floor(timeSince / 60)}m ago`
                      : `${Math.floor(timeSince / 3600)}h ago`;

                const hasViolation = keyboardViolations.has(activity.attemptId);
                const violation = keyboardViolations.get(activity.attemptId);
                const actualStatus = getActualStatus(activity);
                const isSubmitted = actualStatus === 'SUBMITTED';
                const details = attemptDetails.get(activity.attemptId);

                const buildViolation = (): KeyboardViolation =>
                  violation || {
                    attemptId: activity.attemptId,
                    studentId: activity.studentId,
                    studentName: activity.studentName,
                    studentEmail: activity.studentEmail,
                    timestamp: new Date(),
                    examId,
                  };

                return (
                  <tr
                    key={activity.attemptId}
                    className="hover:bg-primary/5 transition-colors duration-200"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <User className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-primary">
                            {activity.studentName}
                          </div>
                          <div className="text-xs text-primary/60">{activity.studentEmail}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border shadow-sm ${
                            isSubmitted
                              ? 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 text-blue-700 border-blue-500/30'
                              : activity.status === 'active'
                                ? 'bg-gradient-to-r from-green-500/20 to-emerald-500/20 text-green-700 border-green-500/30'
                                : activity.status === 'idle'
                                  ? 'bg-gradient-to-r from-yellow-500/20 to-orange-500/20 text-yellow-700 border-yellow-500/30'
                                  : 'bg-gradient-to-r from-gray-500/20 to-slate-500/20 text-gray-700 border-gray-500/30'
                          }`}
                        >
                          {isSubmitted && <CheckCircle2 className="w-3 h-3" />}
                          {!isSubmitted && activity.status === 'active' && (
                            <div className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse" />
                          )}
                          {!isSubmitted && activity.status === 'idle' && (
                            <Clock className="w-3 h-3" />
                          )}
                          {isSubmitted ? 'SUBMITTED' : activity.status.toUpperCase()}
                        </span>
                        {isSubmitted && details && (
                          <div className="text-xs text-gray-600 font-medium">
                            Score:{' '}
                            {details.score !== null && details.maxScore !== null
                              ? `${details.score} / ${details.maxScore} (${Math.round((Number(details.score) / Number(details.maxScore)) * 100)}%)`
                              : 'Not graded'}
                          </div>
                        )}
                        {hasViolation && (
                          <div className="text-xs text-red-600 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Violation
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-32 bg-primary/10 rounded-full h-2.5 overflow-hidden shadow-inner">
                          <div
                            className={`h-2.5 rounded-full bg-gradient-to-r ${
                              progress >= 75
                                ? 'from-green-500 to-emerald-600'
                                : progress >= 50
                                  ? 'from-blue-500 to-blue-600'
                                  : progress >= 25
                                    ? 'from-yellow-400 to-orange-500'
                                    : 'from-red-500 to-red-700'
                            } transition-all duration-500`}
                            style={{ width: `${Math.max(progress, 5)}%` }}
                          />
                        </div>
                        <span className="text-sm font-bold text-primary min-w-[45px]">
                          {progress}%
                        </span>
                      </div>
                      <div className="text-xs text-primary/60 font-medium">
                        {activity.answeredCount} / {activity.totalQuestions} answered
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="px-2.5 py-1 bg-primary/10 rounded-lg border border-primary/20">
                          <span className="text-sm font-bold text-primary">
                            Q{activity.currentQuestionIndex + 1}
                          </span>
                        </div>
                        {activity.currentSection && (
                          <div className="text-xs text-primary/60 font-medium">
                            {activity.currentSection}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm font-medium text-primary">
                        <Clock className="w-4 h-4 text-primary/50" />
                        {formatTime(activity.timeSpent)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-primary/70">{timeSinceText}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => onView(activity.attemptId)}
                          className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white text-xs font-semibold rounded-lg transition-all duration-300 shadow-sm hover:shadow-md w-full justify-center"
                        >
                          <Eye className="w-3 h-3" />
                          View
                        </button>

                        {(activity.status === 'active' || activity.status === 'idle') && (
                          <>
                            {hasViolation && (
                              <button
                                onClick={() => onResolveViolation(buildViolation(), 'continue')}
                                className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white text-xs font-semibold rounded-lg transition-all duration-300 shadow-sm hover:shadow-md w-full justify-center"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Resume
                              </button>
                            )}

                            <button
                              onClick={() => onResolveViolation(buildViolation(), 'force-submit')}
                              className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white text-xs font-semibold rounded-lg transition-all duration-300 shadow-sm hover:shadow-md w-full justify-center"
                            >
                              <XCircle className="w-3 h-3" />
                              Force Submit
                            </button>
                          </>
                        )}

                        {isSubmitted && details && details.submissionType === 'AUTO' && (
                          <button
                            onClick={() =>
                              onResumeAttempt(activity.attemptId, activity.studentName)
                            }
                            className="inline-flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white text-xs font-semibold rounded-lg transition-all duration-300 shadow-sm hover:shadow-md w-full justify-center"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Resume Test
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
