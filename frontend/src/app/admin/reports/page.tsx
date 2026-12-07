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

  return (
    <div className="space-y-6 relative">
      {/* Notification Toast */}
      {notification && (
        <div
          className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 text-white font-medium animate-in fade-in slide-in-from-top-2 ${notification.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}
        >
          {notification.message}
        </div>
      )}

      <div className="flex justify-between items-center bg-secondary p-2 rounded-lg border border-border mb-6">
        <div className="flex gap-1">
          {(['OPEN', 'RESOLVED', 'IGNORED', 'ALL'] as const).map((s) => (
            <button
              key={s}
              onClick={() => {
                if (isLoading) return;
                setFilter(s);
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50 ${
                filter === s ? 'bg-blue-100 text-blue-700' : 'hover:bg-muted text-muted-foreground'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          onClick={fetchReports}
          className="flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
        >
          <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4">
        {reports.length === 0 && !isLoading && (
          <div className="text-center py-12 text-muted-foreground bg-secondary rounded-lg border border-border">
            <CheckCircle size={48} className="mx-auto text-green-500 mb-3" />
            <h3 className="text-lg font-medium">No reports found</h3>
          </div>
        )}

        {reports.map((report) => (
          <div
            key={report.id}
            className="bg-secondary p-6 rounded-xl border border-border shadow-sm flex flex-col md:flex-row gap-6"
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
                    <AlertTriangle size={18} className="text-amber-500" />
                    Issue with {report.question.type} Question
                  </h3>
                </div>
                <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full uppercase tracking-wider">
                  {report.status}
                </span>
              </div>

              <div className="bg-muted p-4 rounded-lg border border-border">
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
                className="flex items-center justify-center gap-2 px-4 py-2 border border-border rounded-lg hover:bg-muted transition-colors text-sm font-medium"
              >
                <Edit size={16} />
                Edit Question
              </button>

              <button
                onClick={() => handleGrantFullMarks(report.questionId)}
                disabled={processingReportId === report.questionId}
                className={`flex items-center justify-center gap-2 px-4 py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors text-sm font-bold ${
                  processingReportId === report.questionId ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                {processingReportId === report.questionId ? (
                  <>
                    <div className="w-4 h-4 border-2 border-purple-700 border-t-transparent rounded-full animate-spin"></div>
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
                className={`flex items-center justify-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors text-sm font-bold ${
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
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors text-sm font-medium"
                >
                  <CheckCircle size={16} />
                  Resolve
                </button>
                <button
                  onClick={() => handleUpdateStatus(report.id, 'IGNORED')}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-muted text-muted-foreground rounded-lg hover:bg-muted transition-colors text-sm font-medium"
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
