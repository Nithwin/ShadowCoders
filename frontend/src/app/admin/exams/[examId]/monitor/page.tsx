'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useExamMonitoring } from '@/hooks/use-exam-monitoring';
import { Activity, Search, Loader2, XCircle } from 'lucide-react';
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
      <div className="flex items-center justify-center rounded-2xl bg-card py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2.5 text-[13px] text-muted-foreground">Loading monitor...</span>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
        <div className="flex items-center gap-2">
          <XCircle className="h-4 w-4" />
          <p className="text-[12px] font-semibold">{error || 'Exam not found'}</p>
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
    <div className="space-y-5">
      <div className="flex justify-end">
        <span
          className={`inline-flex h-8 items-center rounded-lg px-3 text-[11px] font-semibold ${
            isConnected ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
          }`}
        >
          {isConnected ? 'Connected to live monitoring' : 'Disconnected, reconnecting'}
        </span>
      </div>

      <KeyboardViolationPanel violations={keyboardViolations} onResolve={handleResolveViolation} />

      {stats && (
        <>
          <MonitorStatsCards stats={stats} />

          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] md:flex-row">
            <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
              <div className="relative flex-1 md:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search students..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background/50 pl-9 pr-4 text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none md:w-64"
                />
              </div>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="h-9 rounded-lg border border-border bg-background/50 px-3 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
              >
                <option value="all">All status</option>
                <option value="active">Active</option>
                <option value="idle">Idle</option>
                <option value="submitted">Submitted</option>
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleForceSubmitAll}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-destructive px-3.5 text-[12px] font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
              >
                <XCircle className="h-3.5 w-3.5" />
                Force submit all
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
        <div className="rounded-2xl bg-card px-6 py-16 text-center">
          <Activity className="mx-auto mb-3 h-12 w-12 animate-pulse text-muted-foreground/40" />
          <p className="text-[14px] font-semibold text-foreground">Waiting for student activity</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            No students have started this exam yet.
          </p>
        </div>
      )}
    </div>
  );
}
