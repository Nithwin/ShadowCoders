'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/providers/auth-context';
import { useRouter } from 'next/navigation';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import {
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Edit,
  ExternalLink,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { FilterToolbar } from '@/components/ui/filter-toolbar';

interface Report {
  id: string;
  questionId: string;
  description: string;
  status: 'OPEN' | 'RESOLVED' | 'IGNORED';
  student: {
    id: string;
    name: string;
    email: string;
    reg_no: string;
  };
  exam: {
    id: string;
    title: string;
  };
  question: {
    prompt: string;
    type: string;
  };
  createdAt: string;
}

/**
 * Staff dashboard for student-raised question reports. Reports can be resolved,
 * ignored, rejected with zero marks, or granted full marks.
 *
 * @returns The reports dashboard.
 */
export default function ReportsDashboard() {
  const { user, accessToken } = useAuth();
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [processingReportId, setProcessingReportId] = useState<string | null>(null);

  const showNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const [filter, setFilter] = useState<'OPEN' | 'RESOLVED' | 'IGNORED' | 'ALL'>('OPEN');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const query = filter === 'ALL' ? '' : `?status=${filter}`;
      const res = await api.get(`/reports${query}`);
      setReports(res.data.data || []);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch reports:', err);
      setError('Failed to load reports');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [filter]);

  useEffect(() => {
    if (!accessToken) return;

    // There is no global admin room, so poll to keep reports reasonably fresh.
    const interval = setInterval(fetchReports, 10000);

    return () => clearInterval(interval);
  }, [accessToken]);

  const handleUpdateStatus = async (reportId: string, status: 'RESOLVED' | 'IGNORED') => {
    try {
      await api.patch(`/reports/${reportId}/status`, { status });
      showNotification(`Report marked as ${status}`, 'success');
      fetchReports();
    } catch (err) {
      showNotification('Failed to update status', 'error');
    }
  };

  const { confirm } = useConfirmationDialog();

  const handleRejectReport = async (report: Report) => {
    const confirmed = await confirm({
      title: 'Reject Report (0 Marks)?',
      message: `This will explicitly set the score to 0 for this student's answer and mark it as FAIL. \n\nStudent: ${report.student?.name || 'Unknown'}`,
      confirmText: 'Reject / Set 0 Marks',
      cancelText: 'Cancel',
      variant: 'danger',
    });

    if (!confirmed) return;

    setProcessingReportId(report.questionId);
    try {
      const attemptsRes = await api.get(`/admin/attempts/exam/${report.exam.id}`);
      const allAttempts = attemptsRes.data?.data || [];

      const studentAttempt = allAttempts.find((a: any) => a.student?.id === report.student.id);

      if (!studentAttempt) {
        throw new Error('Student attempt not found for this exam');
      }

      const attemptDetailsRes = await api.get(`/admin/attempts/${studentAttempt.id}`);
      const response = attemptDetailsRes.data.responses?.find(
        (r: any) => r.questionId === report.questionId,
      );

      if (response) {
        await api.put(`/grading/response/${response.id}/override`, {
          score: 0,
          feedback: 'Report Rejected: Score set to 0 manually by admin.',
        });
      } else {
        console.warn("No response found, skipping grade override (student didn't answer).");
      }

      await api.patch(`/reports/${report.id}/status`, { status: 'RESOLVED' });

      showNotification('Report rejected and score set to 0', 'success');
      fetchReports();
    } catch (err: any) {
      console.error(err);
      showNotification(
        err.response?.data?.message || err.message || 'Failed to reject report',
        'error',
      );
    } finally {
      setProcessingReportId(null);
    }
  };

  const handleGrantFullMarks = async (questionId: string) => {
    const confirmed = await confirm({
      title: 'Grant Full Marks?',
      message:
        'Are you sure you want to grant FULL MARKS for this question? This will apply to all students.',
      confirmText: 'Grant Full Marks',
      cancelText: 'Cancel',
      variant: 'danger',
    });

    if (!confirmed) return;

    setProcessingReportId(questionId);
    try {
      await api.put(`/admin/questions/${questionId}`, {
        config: { forceFullMarks: true },
      });
      showNotification('Question updated with Full Marks override', 'success');
    } catch (err) {
      console.error(err);
      showNotification('Failed to grant full marks', 'error');
    } finally {
      setProcessingReportId(null);
    }
  };

  const filteredReports = reports.filter((report) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      report.exam?.title?.toLowerCase().includes(query) ||
      report.student?.name?.toLowerCase().includes(query) ||
      report.student?.email?.toLowerCase().includes(query) ||
      report.description?.toLowerCase().includes(query) ||
      report.question?.type?.toLowerCase().includes(query)
    );
  });

  const hasActiveFilters = Boolean(searchQuery) || filter !== 'OPEN';

  const resetFilters = () => {
    setSearchQuery('');
    setFilter('OPEN');
  };

  return (
    <div className="space-y-5 relative">
      {notification ? (
        <div
          className={`fixed right-4 top-4 z-50 rounded-lg px-5 py-3 text-[12px] font-medium text-white shadow-lg ${
            notification.type === 'success' ? 'bg-primary' : 'bg-destructive'
          }`}
        >
          {notification.message}
        </div>
      ) : null}

      <PageHeader
        className="border-b border-border pb-5"
        title="Issue reports"
        description="Review student-raised question reports and resolve grading issues."
        actions={
          <button
            type="button"
            onClick={fetchReports}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:opacity-50"
          >
            <RefreshCw className={isLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
            Refresh
          </button>
        }
      />

      <FilterToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search by exam, student, or question..."
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
      >
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>Status:</span>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
            disabled={isLoading}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="OPEN">Open</option>
            <option value="RESOLVED">Resolved</option>
            <option value="IGNORED">Ignored</option>
            <option value="ALL">All</option>
          </select>
        </div>
      </FilterToolbar>

      <div className="grid gap-3">
        {filteredReports.length === 0 && !isLoading ? (
          <div className="rounded-2xl bg-card px-6 py-12 text-center">
            <CheckCircle className="mx-auto mb-3 h-10 w-10 text-primary" />
            <h3 className="text-[14px] font-semibold text-foreground">No reports found</h3>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {hasActiveFilters ? 'Try a different search or status.' : 'Nothing needs attention.'}
            </p>
          </div>
        ) : null}

        {filteredReports.map((report) => (
          <div
            key={report.id}
            className="flex flex-col gap-5 rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] md:flex-row"
          >
            <div className="flex-1 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <span className="font-medium text-foreground">
                      {report.exam?.title || 'Unknown Exam'}
                    </span>
                    <span>•</span>
                    <span>{new Date(report.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <AlertTriangle size={18} className="text-warning" />
                    Issue with {report.question.type} Question
                  </h3>
                </div>
                <span
                  className={`text-[11px] font-semibold uppercase tracking-wider ${
                    report.status === 'OPEN'
                      ? 'text-warning'
                      : report.status === 'RESOLVED'
                        ? 'text-success'
                        : 'text-muted-foreground'
                  }`}
                >
                  {report.status}
                </span>
              </div>

              <div className="rounded-xl bg-muted/40 p-4">
                <p className="text-foreground font-medium mb-1">Student Report:</p>
                <p className="text-muted-foreground italic">"{report.description}"</p>
                <div className="mt-2 text-xs text-muted-foreground">
                  Reported by {report.student.name} ({report.student.reg_no})
                </div>
              </div>

              {/* Question Details Preview */}
              <div className="text-sm text-muted-foreground line-clamp-2">
                <span className="font-semibold">Prompt:</span> {report.question.prompt}
              </div>
            </div>

            <div className="flex flex-col gap-3 justify-center min-w-[200px]">
              <button
                onClick={() => router.push(`/admin/exams/${report.exam.id}/edit`)}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#24343c] px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
              >
                <Edit size={16} />
                Edit Question
              </button>

              <button
                onClick={() => handleGrantFullMarks(report.questionId)}
                disabled={processingReportId === report.questionId}
                className={`flex items-center justify-center gap-2 px-4 py-2 bg-primary text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 ${
                  processingReportId === report.questionId ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                {processingReportId === report.questionId ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div>
                    <span>Granting...</span>
                  </>
                ) : (
                  <>
                    <Zap size={16} />
                    <span>Grant Full Marks</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleRejectReport(report)}
                disabled={processingReportId === report.questionId}
                className={`flex items-center justify-center gap-2 px-4 py-2 bg-destructive text-[12px] font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 ${
                  processingReportId === report.questionId ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                <XCircle size={16} />
                Reject (0 Marks)
              </button>

              <div className="h-px bg-muted my-1"></div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleUpdateStatus(report.id, 'RESOLVED')}
                  className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary/10 text-[12px] font-medium text-primary transition-colors hover:bg-primary/20"
                >
                  <CheckCircle size={16} />
                  Resolve
                </button>
                <button
                  onClick={() => handleUpdateStatus(report.id, 'IGNORED')}
                  className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-muted text-[12px] font-medium text-muted-foreground transition-colors hover:bg-muted/70"
                >
                  <XCircle size={16} />
                  Ignore
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
