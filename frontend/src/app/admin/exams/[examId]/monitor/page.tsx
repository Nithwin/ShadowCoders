'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useExamMonitoring } from '@/hooks/use-exam-monitoring';
import { ArrowLeft, Activity, Search, Loader2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { socketService } from '@/lib/socket';
import { useAuth } from '@/providers/auth-context';
import { useViolationNotifications } from '@/providers/violation-notification-context';
import { useToastNotification } from '@/providers/toast-context';
import KeyboardViolationPanel from './components/keyboard-violation-panel';
import MonitorStatsCards from './components/monitor-stats-cards';
import MonitorActivityTable from './components/monitor-activity-table';
import type { AttemptDetails, KeyboardViolation } from './components/types';

type Exam = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  durationMins: number;
  status: string;
};

/**
 * Live monitoring page for a single exam. Streams student activity over the
 * socket, enriches it with attempt details, and lets admins resume, force-submit
 * or resolve keyboard violations.
 *
 * @returns The exam monitoring dashboard.
 */
export default function ExamMonitorPage() {
  const params = useParams();
  const router = useRouter();
  const examId = params?.examId as string;
  const [exam, setExam] = useState<Exam | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'idle' | 'submitted'>('all');
  const [keyboardViolations, setKeyboardViolations] = useState<Map<string, KeyboardViolation>>(
    new Map(),
  );
  const [attemptDetails, setAttemptDetails] = useState<Map<string, AttemptDetails>>(new Map());
  const { confirm } = useConfirmationDialog();
  const { accessToken } = useAuth();
  const { addViolation, removeViolation } = useViolationNotifications();
  const toast = useToastNotification();

  // Failed attempt ids are cached so deleted/missing attempts are not re-fetched.
  const failedAttemptIdsRef = useRef<Set<string>>(new Set());

  const fetchAttemptDetails = useCallback(async (attemptId: string) => {
    if (!attemptId) return;

    if (failedAttemptIdsRef.current.has(attemptId)) {
      return;
    }

    try {
      const res = await api.get<AttemptDetails>(`/admin/attempts/${attemptId}`);
      setAttemptDetails((prev) => {
        const newMap = new Map(prev);
        newMap.set(attemptId, res.data);
        return newMap;
      });
      failedAttemptIdsRef.current.delete(attemptId);
    } catch (err: any) {
      const is404 =
        err.response?.status === 404 ||
        (err.code === 'ERR_BAD_REQUEST' && err.response?.status === 404) ||
        err.message?.includes('404') ||
        err.message?.includes('Not Found');

      if (is404) {
        failedAttemptIdsRef.current.add(attemptId);

        setAttemptDetails((prev) => {
          const newMap = new Map(prev);
          newMap.delete(attemptId);
          return newMap;
        });

        return;
      }

      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching attempt details:', err);
      }
    }
  }, []);

  const { stats, isConnected } = useExamMonitoring({
    examId,
    onActivityUpdate: (updatedStats) => {
      updatedStats.activities.forEach((activity) => {
        if (
          (activity.status === 'active' || activity.status === 'idle') &&
          !failedAttemptIdsRef.current.has(activity.attemptId)
        ) {
          fetchAttemptDetails(activity.attemptId);
        }
      });
    },
  });

  useEffect(() => {
    if (!accessToken || !examId) return;

    const socket = socketService.connect(accessToken);
    if (!socket) return;

    const handleViolation = (data: KeyboardViolation) => {
      setKeyboardViolations((prev) => {
        const newMap = new Map(prev);
        newMap.set(data.attemptId, data);
        return newMap;
      });
      addViolation(data);
    };

    const handleResolved = (data: { attemptId: string; action: string }) => {
      setKeyboardViolations((prev) => {
        const newMap = new Map(prev);
        newMap.delete(data.attemptId);
        return newMap;
      });
      removeViolation(data.attemptId);
      if (data.attemptId) {
        fetchAttemptDetails(data.attemptId);
      }
    };

    socket.on('keyboard-violation', handleViolation);
    socket.on('violation-resolved', handleResolved);

    return () => {
      socket.off('keyboard-violation', handleViolation);
      socket.off('violation-resolved', handleResolved);
    };
  }, [accessToken, examId, fetchAttemptDetails, addViolation, removeViolation]);

  // Only the latest attempt per student is shown to avoid duplicate rows.
  const deduplicatedActivities =
    stats?.activities.reduce(
      (acc, activity) => {
        const existing = acc.find((a) => a.studentId === activity.studentId);
        if (!existing) {
          acc.push(activity);
        } else {
          const existingDate = new Date(existing.lastActivity);
          const currentDate = new Date(activity.lastActivity);

          if (currentDate > existingDate) {
            const index = acc.indexOf(existing);
            acc[index] = activity;
          } else if (currentDate.getTime() === existingDate.getTime()) {
            if (activity.status !== 'submitted' && existing.status === 'submitted') {
              const index = acc.indexOf(existing);
              acc[index] = activity;
            }
          }
        }
        return acc;
      },
      [] as typeof stats.activities,
    ) || [];

  const getActualStatus = (activity: any): string => {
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

  const filteredActivities = deduplicatedActivities.filter((activity) => {
    if (filterStatus !== 'all') {
      if (filterStatus === 'submitted') {
        const actualStatus = getActualStatus(activity);
        if (actualStatus !== 'SUBMITTED') return false;
      } else if (activity.status !== filterStatus) {
        return false;
      }
    }

    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      activity.studentName.toLowerCase().includes(query) ||
      activity.studentEmail.toLowerCase().includes(query)
    );
  });

  const handleClearSearch = () => {
    setSearchQuery('');
    const searchInputElement = document.querySelector(
      'input[type="text"][placeholder*="Search"]',
    ) as HTMLInputElement;
    if (searchInputElement) {
      searchInputElement.focus();
    }
  };

  useEffect(() => {
    const fetchExam = async () => {
      try {
        const response = await api.get<Exam>(`/admin/exams/${examId}`);
        setExam(response.data);
      } catch (err) {
        if (process.env.NODE_ENV === 'development') {
          console.error('Error fetching exam:', err);
        }
        setError('Failed to load exam details');
      } finally {
        setIsLoading(false);
      }
    };

    if (examId) {
      fetchExam();
    }
  }, [examId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
            <span className="ml-3 text-lg font-medium text-primary/70">Loading monitor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-center gap-2 mb-4">
              <XCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800 font-semibold">{error || 'Exam not found'}</p>
            </div>
            <Link
              href="/admin/exams"
              className="inline-flex items-center gap-2 text-red-600 hover:text-red-800 font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Exams
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleResumeAttempt = async (attemptId: string, studentName: string) => {
    const confirmed = await confirm({
      title: 'Resume Test?',
      message: `Are you sure you want to resume the test for ${studentName}? They will be able to continue from where they left off.`,
      confirmText: 'Resume Test',
      cancelText: 'Cancel',
      variant: 'default',
    });

    if (!confirmed) return;

    try {
      const activity = stats?.activities.find((a) => a.attemptId === attemptId);
      if (!activity) {
        toast.error('Activity not found');
        return;
      }

      await api.post('/admin/attempts/resume', {
        examId: examId,
        studentIds: [activity.studentId],
        resumeAll: false,
      });

      toast.success(`Test resumed successfully for ${studentName}`);

      setTimeout(() => {
        fetchAttemptDetails(attemptId);
      }, 500);
    } catch (err: any) {
      console.error('Error resuming attempt:', err);
      const errorMsg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        err.message ||
        'Unknown error';
      toast.error(`Failed to resume test: ${errorMsg}`);
    }
  };

  const handleResolveViolation = async (
    violation: KeyboardViolation,
    action: 'force-submit' | 'continue',
  ) => {
    const confirmed = await confirm({
      title: action === 'force-submit' ? 'Force Submit Exam?' : 'Allow Student to Continue?',
      message:
        action === 'force-submit'
          ? `Are you sure you want to force submit the exam for ${violation.studentName}? This action cannot be undone.`
          : `Allow ${violation.studentName} to continue the exam?`,
      confirmText: action === 'force-submit' ? 'Force Submit' : 'Continue',
      cancelText: 'Cancel',
      variant: action === 'force-submit' ? 'danger' : 'default',
    });

    if (!confirmed) return;

    try {
      if (action === 'force-submit') {
        await api.post(`/admin/attempts/${violation.attemptId}/force-submit`, {
          submissionReason: 'Force submitted by admin due to keyboard violation',
        });
        toast.success(`Exam force submitted successfully for ${violation.studentName}`);

        const socket = socketService.getSocket();
        if (socket?.connected) {
          socket.emit('resolve-keyboard-violation', {
            attemptId: violation.attemptId,
            action: 'force-submit',
          });
        }
      } else {
        const socket = socketService.getSocket();
        if (socket?.connected) {
          socket.emit('resolve-keyboard-violation', {
            attemptId: violation.attemptId,
            action: 'continue',
          });
        }
        toast.success(`Violation resolved. ${violation.studentName} can continue the exam.`);
      }

      removeViolation(violation.attemptId);
      setKeyboardViolations((prev) => {
        const newMap = new Map(prev);
        newMap.delete(violation.attemptId);
        return newMap;
      });

      fetchAttemptDetails(violation.attemptId);
    } catch (err: any) {
      console.error('Error resolving violation:', err);
      const errorMessage =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        err.message ||
        'Failed to resolve violation';
      toast.error(errorMessage);
    }
  };

  const handleForceSubmitAll = async () => {
    const confirmed = await confirm({
      title: 'Force Submit All Active Exams?',
      message: `Are you sure you want to FORCE SUBMIT ALL active and idle exams? This will submit ${filteredActivities.filter((a) => a.status === 'active' || a.status === 'idle').length} exam(s). This action cannot be undone.`,
      confirmText: 'Force Submit All',
      cancelText: 'Cancel',
      variant: 'danger',
    });

    if (!confirmed) return;

    const activeAttempts = filteredActivities.filter(
      (activity) => activity.status === 'active' || activity.status === 'idle',
    );

    if (activeAttempts.length === 0) {
      toast.success('No active exams to submit.');
      return;
    }

    let successCount = 0;
    let errorCount = 0;
    const errorMessages: string[] = [];

    const submitPromises = activeAttempts.map(async (activity) => {
      try {
        const attemptDetail = attemptDetails.get(activity.attemptId);
        if (attemptDetail && (attemptDetail.status === 'SUBMITTED' || attemptDetail.submittedAt)) {
          return;
        }

        await api.post(`/admin/attempts/${activity.attemptId}/force-submit`, {
          submissionReason: 'Force submitted by admin - Force Submit All',
        });
        successCount++;

        const socket = socketService.getSocket();
        if (socket?.connected) {
          socket.emit('resolve-keyboard-violation', {
            attemptId: activity.attemptId,
            action: 'force-submit',
          });
        }

        fetchAttemptDetails(activity.attemptId);
      } catch (err: any) {
        if (err.response?.status === 403) {
          const errorMsg =
            err.response?.data?.error?.message ||
            err.response?.data?.message ||
            'Already submitted';
          if (
            errorMsg.toLowerCase().includes('already') ||
            errorMsg.toLowerCase().includes('submitted')
          ) {
            return;
          }
          errorCount++;
          errorMessages.push(`${activity.studentName}: ${errorMsg}`);
        } else {
          console.error(`Failed to force submit attempt ${activity.attemptId}:`, err);
          errorCount++;
          const errorMsg =
            err.response?.data?.error?.message ||
            err.response?.data?.message ||
            err.message ||
            'Unknown error';
          errorMessages.push(`${activity.studentName}: ${errorMsg}`);
        }
      }
    });

    await Promise.all(submitPromises);

    if (successCount > 0) {
      toast.success(`Successfully force submitted ${successCount} exam(s).`);
    }
    if (errorCount > 0) {
      const errorSummary =
        errorMessages.length > 0
          ? `\n\nErrors:\n${errorMessages.slice(0, 5).join('\n')}${errorMessages.length > 5 ? `\n...and ${errorMessages.length - 5} more` : ''}`
          : '';
      toast.error(`Failed to submit ${errorCount} exam(s).${errorSummary}`);
    }

    if (successCount > 0) {
      activeAttempts.forEach((activity) => {
        setTimeout(() => {
          fetchAttemptDetails(activity.attemptId);
        }, 500);
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 text-primary">
      <div className="max-w-7xl mx-auto p-8">
        <div className="mb-8">
          <Link
            href="/admin/exams"
            className="inline-flex items-center gap-2 text-sm text-primary/70 hover:text-primary mb-6 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Back to Exams
          </Link>
          <div className="mb-6">
            <h1 className="text-5xl font-bold font-alan-sans mb-3 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              Exam Monitor
            </h1>
            <p className="text-lg text-primary/70 font-medium">{exam.title}</p>
            {exam.description && <p className="text-sm text-primary/60 mt-2">{exam.description}</p>}
          </div>

          <div
            className={`mb-6 p-4 rounded-xl border-2 shadow-lg transition-all duration-300 ${
              isConnected
                ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-300'
                : 'bg-gradient-to-r from-red-50 to-rose-50 border-red-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-4 h-4 rounded-full shadow-lg ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}
              ></div>
              <span
                className={`text-sm font-semibold ${isConnected ? 'text-green-800' : 'text-red-800'}`}
              >
                {isConnected
                  ? '✓ Connected to live monitoring'
                  : '⚠ Disconnected - Reconnecting...'}
              </span>
            </div>
          </div>
        </div>

        <KeyboardViolationPanel
          violations={keyboardViolations}
          onResolve={handleResolveViolation}
        />

        {stats && (
          <>
            <MonitorStatsCards stats={stats} />

            <div className="mb-6 flex flex-col md:flex-row gap-4 justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-primary/10">
              <div className="flex flex-wrap gap-4 w-full md:w-auto items-center">
                <div className="relative flex-1 md:flex-none">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-primary/40 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search students..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-4 py-2 bg-primary/5 border border-primary/10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-64"
                  />
                </div>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="px-4 py-2 bg-primary/5 border border-primary/10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="idle">Idle</option>
                  <option value="submitted">Submitted</option>
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleForceSubmitAll}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-lg shadow-md hover:shadow-lg transition-all duration-300 flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Force Submit All
                </button>
              </div>
            </div>

            <MonitorActivityTable
              activities={filteredActivities}
              attemptDetails={attemptDetails}
              keyboardViolations={keyboardViolations}
              searchQuery={searchQuery}
              examId={examId}
              showActivityCount={stats.activities.length > 0}
              onView={(attemptId) => router.push(`/admin/exams/${examId}/monitor/${attemptId}`)}
              onClearSearch={handleClearSearch}
              onResolveViolation={handleResolveViolation}
              onResumeAttempt={handleResumeAttempt}
            />
          </>
        )}

        {!stats && (
          <div className="bg-secondary rounded-2xl shadow-xl border-2 border-primary/10 p-16 text-center">
            <Activity className="w-16 h-16 text-primary/30 mx-auto mb-4 animate-pulse" />
            <p className="text-lg font-semibold text-primary mb-2">
              Waiting for student activity...
            </p>
            <p className="text-sm text-primary/60">No students have started this exam yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
