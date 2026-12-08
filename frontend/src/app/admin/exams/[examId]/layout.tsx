'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  ChartColumn,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  LayoutDashboard,
  ListChecks,
  Radar,
  Settings2,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  ExamStatusBadge,
  resolveExamStatus,
} from '@/features/admin/components/exam/exam-status-badge';
import { ExamTemplateModal } from '@/features/admin/components/exam/exam-template-modal';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';

type WorkspaceExam = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  startAt: string;
  endAt: string;
  assignments?: Array<{ id: string }>;
  _count?: {
    questions?: number;
    sections?: number;
    attempts?: number;
  };
};

type TemplateInput = {
  title: string;
  description: string;
  isPublic: boolean;
};

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, path: '' },
  { id: 'submissions', label: 'Submissions', icon: ClipboardCheck, path: '/submissions' },
  { id: 'analytics', label: 'Analytics', icon: ChartColumn, path: '/analytics' },
  { id: 'monitor', label: 'Monitor', icon: Radar, path: '/monitor' },
  { id: 'manage', label: 'Manage', icon: Settings2, path: '/edit' },
] as const;

const CARD =
  'rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]';

type TabId = (typeof TABS)[number]['id'];

/**
 * Resolves the active workspace tab from the current pathname.
 *
 * @param pathname - Current pathname.
 * @param examId - Current exam id.
 * @returns The active tab id.
 */
function resolveActiveTab(pathname: string, examId: string): TabId {
  const relative = pathname.slice(`/admin/exams/${examId}`.length);
  if (relative.startsWith('/submissions') || relative.startsWith('/re-evaluation')) {
    return 'submissions';
  }
  if (relative.startsWith('/analytics')) return 'analytics';
  if (relative.startsWith('/monitor')) return 'monitor';
  if (relative.startsWith('/edit')) return 'manage';
  return 'overview';
}

/**
 * Formats an exam's schedule for the workspace header.
 *
 * @param startAt - Start date.
 * @param endAt - End date.
 * @returns The formatted range.
 */
function formatSchedule(startAt: string, endAt: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${formatter.format(new Date(startAt))} → ${formatter.format(new Date(endAt))}`;
}

/**
 * Persistent exam workspace shell. Shows the exam identity, key metrics and
 * tab navigation so every exam sub-page keeps the same context.
 *
 * @param props - Component props.
 * @param props.children - The active exam sub-page.
 * @returns The exam workspace layout.
 */
export default function ExamWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const pathname = usePathname() || '';
  const examId = params?.examId as string;
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const [exam, setExam] = useState<WorkspaceExam | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isTemplateOpen, setIsTemplateOpen] = useState(false);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);

  /**
   * Loads the workspace exam summary from the API.
   *
   * @param showLoading - Whether to show the header skeleton.
   */
  const loadExam = useCallback(
    async (showLoading = true) => {
      if (!examId) return;
      if (showLoading) setIsLoading(true);
      try {
        const response = await api.get<WorkspaceExam>(`/admin/exams/${examId}`);
        setExam(response.data);
        setError(false);
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [examId],
  );

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  /**
   * Confirms and publishes the exam, then refreshes the workspace header.
   */
  const handlePublish = async () => {
    if (!exam) return;

    const confirmed = await confirm({
      title: 'Publish exam',
      message:
        'Once published, students can access this exam according to its assignments. Continue?',
      confirmText: 'Publish',
      cancelText: 'Cancel',
      variant: 'warning',
    });
    if (!confirmed) return;

    if (!exam.assignments || exam.assignments.length === 0) {
      toast.error('Assign this exam to students before publishing it.');
      return;
    }

    setIsPublishing(true);
    try {
      await api.post(`/admin/exams/${examId}/publish`);
      toast.success('Exam published successfully.');
      await loadExam(false);
    } catch (err: unknown) {
      const requestError = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error(err);
      toast.error(
        requestError.response?.data?.error?.message ||
          requestError.response?.data?.message ||
          'Failed to publish exam.',
      );
    } finally {
      setIsPublishing(false);
    }
  };

  /**
   * Saves the current exam structure as a reusable template.
   *
   * @param input - Template title, description and visibility.
   */
  const handleCreateTemplate = async (input: TemplateInput) => {
    setIsCreatingTemplate(true);
    try {
      await api.post(`/admin/exams/${examId}/template`, input);
      setIsTemplateOpen(false);
      toast.success('Template created successfully.');
    } catch (err: unknown) {
      console.error(err);
      toast.error('Failed to create template.');
    } finally {
      setIsCreatingTemplate(false);
    }
  };

  const activeTab = resolveActiveTab(pathname, examId);
  const submissions = exam?._count?.attempts ?? 0;
  const displayStatus = exam ? resolveExamStatus(exam.status, exam.endAt) : 'DRAFT';

  return (
    <div className="text-foreground">
      <div className="mb-6">
        <Link
          href="/admin/exams"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All exams
        </Link>

        <div className={cn(CARD, 'mt-4 overflow-hidden')}>
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              {isLoading && !exam ? (
                <div className="space-y-3">
                  <div className="h-7 w-64 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
                </div>
              ) : error || !exam ? (
                <div className="space-y-2">
                  <h1 className="font-heading text-[28px] font-medium leading-tight tracking-tight">
                    Exam
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Could not load exam details. The page below may still work.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-heading text-[28px] font-medium leading-[1.2] tracking-tight text-foreground">
                      {exam.title}
                    </h1>
                    <ExamStatusBadge status={exam.status} endAt={exam.endAt} />
                  </div>

                  {exam.description ? (
                    <p className="mt-2 line-clamp-2 max-w-3xl text-sm text-muted-foreground">
                      {exam.description}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {formatSchedule(exam.startAt, exam.endAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5" />
                      {exam._count?.questions ?? 0} questions
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      {submissions} {submissions === 1 ? 'submission' : 'submissions'}
                    </span>
                    <span className="hidden items-center gap-1.5 sm:inline-flex">
                      <Users className="h-3.5 w-3.5" />
                      {exam._count?.sections ?? 0} sections
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              {exam && displayStatus === 'DRAFT' ? (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isPublishing ? 'Publishing...' : 'Publish exam'}
                </button>
              ) : null}

              {exam ? (
                <button
                  type="button"
                  onClick={() => setIsTemplateOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Save as template
                </button>
              ) : null}

              <Link
                href={`/admin/exams/${examId}/edit`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Manage exam
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto border-t border-border px-4">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.id}
                  href={`/admin/exams/${examId}${tab.path}`}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-3 text-[13px] font-medium transition-colors',
                    active
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {children}

      {exam ? (
        <ExamTemplateModal
          open={isTemplateOpen}
          onOpenChange={setIsTemplateOpen}
          defaultTitle={exam.title}
          defaultDescription={exam.description || ''}
          isSubmitting={isCreatingTemplate}
          onCreate={handleCreateTemplate}
        />
      ) : null}
    </div>
  );
}
