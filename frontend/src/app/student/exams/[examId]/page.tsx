'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, AlertCircle, CheckCircle2, Eye, Loader2, Play, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';
import { ExamDetailInfo } from './_components/exam-detail-info';
import { ExamDetailWarnings } from './_components/exam-detail-warnings';
import { type ExamDetail } from './_components/exam-detail-types';
import { PageTitle } from '@/components/ui/page-title';

/**
 * Pre-exam briefing for one exam. It verifies microphone access for speaking
 * sections, confirms the start action, and routes the student into the attempt.
 *
 * @returns The exam detail page.
 */
export default function ExamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const examId = params?.examId as string;
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const fetchExam = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/student/exams/${examId}`);
      setExam(res.data);
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching exam details:', err);
      }
      setError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to load exam details.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!examId) return;
    fetchExam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const requestMicrophoneAccess = async (): Promise<boolean> => {
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      toast.error(
        'Microphone access is not available in this browser. Please use a modern browser with microphone support.',
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop immediately; only the permission grant is needed here.
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Error requesting microphone access:', err);
      }
      const error = err as Error;
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        toast.error(
          'Microphone access denied. Please allow microphone access in your browser settings to continue with speaking questions.',
        );
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        toast.error('No microphone found. Please connect a microphone to continue.');
      } else {
        toast.error(
          'Failed to access microphone. Please check your browser settings and try again.',
        );
      }
      return false;
    }
  };

  const handleStartExam = async () => {
    if (!examId) return;

    if (exam?.attemptStatus === 'IN_PROGRESS' && exam?.attemptId) {
      router.push(`/student/attempts/${exam.attemptId}`);
      return;
    }

    if (exam?.hasSpeakingQuestions) {
      const hasAccess = await requestMicrophoneAccess();
      if (!hasAccess) {
        return;
      }
    }

    const confirmed = await confirm({
      title: 'Start Exam',
      message:
        'Are you sure you want to start this exam? Once started, the timer will begin and you will not be able to pause it.',
      confirmText: 'Start',
      cancelText: 'Cancel',
      variant: 'warning',
    });

    if (!confirmed) {
      return;
    }

    setIsStarting(true);
    setError(null);
    try {
      const res = await api.post(`/student/exams/${examId}/start`);
      const attemptId = res.data.id;
      router.push(`/student/attempts/${attemptId}`);
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error starting exam:', err);
      }
      setError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to start exam. Please try again.',
      );
      setIsStarting(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getExamStatus = () => {
    if (!exam)
      return {
        label: 'Unknown',
        color: 'bg-muted text-foreground',
        canStart: false,
        canResume: false,
        canRetake: false,
      };

    const now = new Date();
    const start = new Date(exam.startAt);
    const end = new Date(exam.endAt);
    const isWithinTimeWindow = now >= start && now <= end;

    const maxAttempts = exam.maxAttempts;
    const attemptCount = exam.attemptCount || 0;
    const canRetake =
      maxAttempts === null || maxAttempts === undefined || attemptCount < maxAttempts;

    if (exam.hasAttempt) {
      if (exam.attemptStatus === 'IN_PROGRESS' && isWithinTimeWindow) {
        return {
          label: 'In Progress',
          color: 'bg-primary/10 text-primary',
          canStart: true,
          canResume: true,
          message: 'You have an exam in progress. You can resume it.',
        };
      }

      // A reset attempt deletes prior attempts, leaving attemptCount at zero;
      // present that as a fresh start rather than a retake.
      if (canRetake && isWithinTimeWindow && attemptCount > 0) {
        return {
          label: 'Completed - Can Retake',
          color: 'bg-purple-100 text-purple-800',
          canStart: true,
          canRetake: true,
          message: `You have completed ${attemptCount} attempt(s). You can retake this exam.`,
        };
      }

      return {
        label: 'Completed',
        color: 'bg-muted text-foreground',
        canStart: false,
        message: 'You have completed this exam',
      };
    }

    if (now < start) {
      return {
        label: 'Upcoming',
        color: 'bg-primary/10 text-primary',
        canStart: false,
        message: `This exam will be available on ${formatDate(exam.startAt)}`,
      };
    } else if (isWithinTimeWindow) {
      return {
        label: 'Live',
        color: 'bg-primary/10 text-primary',
        canStart: true,
        message: 'You can start this exam now',
      };
    } else {
      return {
        label: 'Completed',
        color: 'bg-muted text-foreground',
        canStart: false,
        message: 'This exam has ended',
      };
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto text-foreground">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-foreground/50" />
          <span className="ml-3 text-foreground/70">Loading exam details...</span>
        </div>
      </div>
    );
  }

  if (error && !exam) {
    return (
      <div className="max-w-4xl mx-auto text-foreground">
        <Link
          href="/student/exams"
          className="inline-flex items-center gap-2 text-sm text-foreground/70 hover:text-foreground mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Exams
        </Link>
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!exam) {
    return null;
  }

  const status = getExamStatus();

  return (
    <div className="max-w-4xl mx-auto text-foreground">
      <Link
        href="/student/exams"
        className="inline-flex items-center gap-2 text-sm text-foreground/70 hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Exams
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <PageTitle>{exam.title}</PageTitle>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${status.color}`}>
            {status.label}
          </span>
          {exam.mode === 'DYNAMIC' && (
            <span className="px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
              <RefreshCw className="w-3 h-3" />
              Adaptive Difficulty
            </span>
          )}
          {exam.enableProctoring && (
            <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800 border border-red-200 flex items-center gap-1">
              <Eye className="w-3 h-3" />
              AI Eye Tracking Enabled
            </span>
          )}
        </div>
        {exam.description && (
          <div className="mb-4">
            <ul className="list-disc list-inside space-y-1 text-foreground/70 text-lg">
              {exam.description
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0)
                .map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            <p>{error}</p>
          </div>
        </div>
      )}

      <div className="bg-secondary rounded-lg shadow-md p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ExamDetailInfo exam={exam} />
          <ExamDetailWarnings status={status} />
        </div>

        <div className="flex justify-end pt-3 border-t border-primary/10 gap-3">
          {exam?.hasAttempt && exam?.attemptId && exam?.attemptStatus === 'SUBMITTED' && (
            <Link href={`/student/attempts/${exam.attemptId}/results`}>
              <Button className="min-w-[150px] bg-primary/10 text-foreground border border-border hover:bg-primary/20">
                <CheckCircle2 className="w-4 h-4 mr-2" />
                View Results
              </Button>
            </Link>
          )}

          {status.canStart ? (
            <Button
              onClick={handleStartExam}
              disabled={isStarting}
              className={`bg-primary hover:bg-primary/90 text-white border-0 min-w-[200px] h-11 text-base shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all`}
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  {status.canResume ? 'Resuming...' : 'Starting...'}
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 mr-2" />
                  {status.canResume
                    ? 'Resume Exam'
                    : status.canRetake
                      ? 'Retake Exam'
                      : 'Start Exam'}
                </>
              )}
            </Button>
          ) : (
            !exam?.hasAttempt && (
              <Button disabled className="bg-primary/10 text-foreground/50 border-0 h-11">
                Exam Not Available
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
