'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToastNotification } from '@/providers/toast-context';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { type Exam } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { FilterToolbar } from '@/components/ui/filter-toolbar';

type Student = {
  id: string;
  name: string;
  email: string;
  reg_no: string | null;
};

type ApiMeta = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

type ApiResponse = {
  data: Exam[];
  meta: ApiMeta;
};

type AttemptResponse = {
  data: Array<{
    id: string;
    status: string;
    submissionType?: string;
    submissionReason?: string;
    student: Student;
  }>;
  meta: ApiMeta;
};

/**
 * Bulk reattempt tool for resetting submitted attempts or resuming
 * auto-submitted attempts, optionally for every student in an exam.
 *
 * @returns The reattempt management page.
 */
export default function ReattemptsPage() {
  const toast = useToastNotification();
  const { confirm } = useConfirmationDialog();

  const [exams, setExams] = useState<Exam[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [isLoadingExams, setIsLoadingExams] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [resetAll, setResetAll] = useState(false);
  const [resumeAll, setResumeAll] = useState(false);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [attemptsData, setAttemptsData] = useState<AttemptResponse['data']>([]);

  useEffect(() => {
    fetchExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      fetchStudents();
    } else {
      setStudents([]);
      setSelectedStudents(new Set());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExamId]);

  const fetchExams = async () => {
    setIsLoadingExams(true);
    try {
      const params = new URLSearchParams();
      params.append('page', '1');
      params.append('pageSize', '100');
      params.append('status', 'PUBLISHED');

      const res = await api.get<ApiResponse>(`/admin/exams?${params.toString()}`);
      setExams(res.data.data);
      setMeta(res.data.meta);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to fetch exams.');
    } finally {
      setIsLoadingExams(false);
    }
  };

  const fetchStudents = async () => {
    if (!selectedExamId) return;

    setIsLoadingStudents(true);
    try {
      const params = new URLSearchParams();
      params.append('page', String(currentPage));
      params.append('pageSize', '100');

      const res = await api.get<AttemptResponse>(
        `/admin/attempts/exam/${selectedExamId}?${params.toString()}`,
      );

      setAttemptsData(res.data.data);

      const studentMap = new Map<string, Student>();
      res.data.data.forEach((attempt) => {
        if (attempt.status === 'SUBMITTED' && !studentMap.has(attempt.student.id)) {
          studentMap.set(attempt.student.id, attempt.student);
        }
      });

      setStudents(Array.from(studentMap.values()));
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to fetch students.');
    } finally {
      setIsLoadingStudents(false);
    }
  };

  const handleStudentToggle = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedStudents.size === students.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(students.map((s) => s.id)));
    }
  };

  const handleResetAttempts = async () => {
    if (!selectedExamId) {
      toast.error('Please select an exam first.');
      return;
    }

    if (!resetAll && selectedStudents.size === 0) {
      toast.error('Please select at least one student or choose "Reset All".');
      return;
    }

    const confirmed = await confirm({
      title: 'Reset Attempts',
      message: resetAll
        ? `Are you sure you want to reset ALL submitted attempts for this exam? This action cannot be undone.`
        : `Are you sure you want to reset attempts for ${selectedStudents.size} selected student(s)? This action cannot be undone.`,
      confirmText: 'Reset Attempts',
      cancelText: 'Cancel',
      variant: 'warning',
    });

    if (!confirmed) return;

    setIsResetting(true);
    try {
      await api.post('/admin/attempts/reset', {
        examId: selectedExamId,
        studentIds: resetAll ? undefined : Array.from(selectedStudents),
        resetAll: resetAll,
      });

      toast.success(
        resetAll
          ? 'All attempts have been reset successfully!'
          : `Attempts for ${selectedStudents.size} student(s) have been reset successfully!`,
      );

      await fetchStudents();
      setSelectedStudents(new Set());
      setResetAll(false);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to reset attempts.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleResumeAttempts = async () => {
    if (!selectedExamId) {
      toast.error('Please select an exam first.');
      return;
    }

    if (!resumeAll && selectedStudents.size === 0) {
      toast.error('Please select at least one student or choose "Resume All".');
      return;
    }

    const confirmed = await confirm({
      title: 'Resume Tests',
      message: resumeAll
        ? `Are you sure you want to resume ALL auto-submitted attempts for this exam? Students will be able to continue their tests.`
        : `Are you sure you want to resume tests for ${selectedStudents.size} selected student(s)? They will be able to continue their tests.`,
      confirmText: 'Resume Tests',
      cancelText: 'Cancel',
      variant: 'default',
    });

    if (!confirmed) return;

    setIsResuming(true);
    try {
      await api.post('/admin/attempts/resume', {
        examId: selectedExamId,
        studentIds: resumeAll ? undefined : Array.from(selectedStudents),
        resumeAll: resumeAll,
      });

      toast.success(
        resumeAll
          ? 'All auto-submitted attempts have been resumed successfully!'
          : `Tests for ${selectedStudents.size} student(s) have been resumed successfully!`,
      );

      await fetchStudents();
      setSelectedStudents(new Set());
      setResumeAll(false);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      toast.error(error.response?.data?.error?.message || 'Failed to resume attempts.');
    } finally {
      setIsResuming(false);
    }
  };

  const filteredStudents = students.filter((student) => {
    const nameMatch = student.name?.toLowerCase().includes(searchQuery.toLowerCase()) || false;
    const emailMatch = student.email?.toLowerCase().includes(searchQuery.toLowerCase()) || false;
    const regNoMatch = student.reg_no?.toLowerCase().includes(searchQuery.toLowerCase()) || false;
    return nameMatch || emailMatch || regNoMatch;
  });

  const selectedExam = exams.find((e) => e.id === selectedExamId);

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Reattempts"
        description="Reset submitted attempts or resume auto-submitted tests."
        actions={
          <button
            type="button"
            onClick={async () => {
              await fetchExams();
              if (selectedExamId) {
                await fetchStudents();
              }
            }}
            disabled={isLoadingExams || isLoadingStudents}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:opacity-50"
          >
            <RefreshCw
              className={
                isLoadingExams || isLoadingStudents ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'
              }
            />
            Refresh
          </button>
        }
      />

      <div className="rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
        <label className="mb-2 block text-[12px] font-medium text-foreground">Select exam</label>
        {isLoadingExams ? (
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>Loading exams...</span>
          </div>
        ) : (
          <select
            value={selectedExamId || ''}
            onChange={(e) => {
              setSelectedExamId(e.target.value || null);
              setSelectedStudents(new Set());
              setResetAll(false);
              setResumeAll(false);
            }}
            className="h-9 w-full rounded-lg border border-border bg-background/50 px-3 text-[13px] text-foreground focus:border-primary focus:outline-none md:w-96"
          >
            <option value="">Select an exam</option>
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.title}
              </option>
            ))}
          </select>
        )}
        {selectedExam ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Selected: <span className="font-medium text-foreground">{selectedExam.title}</span>
          </p>
        ) : null}
      </div>

      {selectedExamId ? (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <h2 className="font-heading text-xl font-semibold">Select students</h2>
            {students.length > 0 ? (
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={resumeAll}
                    onChange={(e) => {
                      setResumeAll(e.target.checked);
                      if (e.target.checked) {
                        setResetAll(false);
                        setSelectedStudents(new Set());
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--primary)]"
                  />
                  Resume all auto-submitted
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={resetAll}
                    onChange={(e) => {
                      setResetAll(e.target.checked);
                      if (e.target.checked) {
                        setResumeAll(false);
                        setSelectedStudents(new Set());
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--primary)]"
                  />
                  Reset all students
                </label>
              </div>
            ) : null}
          </div>

          {isLoadingStudents ? (
            <div className="flex items-center justify-center py-8 text-foreground/70">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              <span>Loading students...</span>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-8 text-foreground/60">
              <AlertCircle className="w-12 h-12 mx-auto mb-2 text-foreground/40" />
              <p>No students with submitted attempts found for this exam.</p>
            </div>
          ) : (
            <>
              <FilterToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search by name, email, or registration number..."
                hasActiveFilters={Boolean(searchQuery)}
                onReset={() => setSearchQuery('')}
              >
                <span className="text-[11px] text-muted-foreground">
                  {filteredStudents.length} student(s)
                </span>
                <Button
                  onClick={handleSelectAll}
                  className="h-9 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white hover:bg-[#1b272d]"
                >
                  {selectedStudents.size === filteredStudents.length
                    ? 'Deselect all'
                    : 'Select all'}
                </Button>
              </FilterToolbar>

              {/* Students List */}
              {!resetAll && !resumeAll && (
                <>
                  <div className="max-h-96 overflow-y-auto rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
                    {filteredStudents.length === 0 ? (
                      <div className="p-4 text-center text-foreground/60">
                        No students match your search.
                      </div>
                    ) : (
                      <div className="divide-y divide-border/70">
                        {filteredStudents.map((student) => (
                          <label
                            key={student.id}
                            className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-background/40"
                          >
                            <input
                              type="checkbox"
                              checked={selectedStudents.has(student.id)}
                              onChange={() => handleStudentToggle(student.id)}
                              className="h-3.5 w-3.5 accent-[var(--primary)]"
                            />
                            <div className="flex-1">
                              <p className="font-medium text-foreground">{student.name}</p>
                              <p className="text-[11px] text-muted-foreground">{student.email}</p>
                              {student.reg_no && (
                                <p className="text-[10px] text-muted-foreground">
                                  Reg: {student.reg_no}
                                </p>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {resumeAll && (
                <div className="rounded-xl bg-primary/10 p-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-medium text-primary">Resume All Auto-Submitted Tests</p>
                      <p className="text-sm text-primary/80 mt-1">
                        This will resume all auto-submitted attempts for this exam. Students will be
                        able to continue their tests from where they left off.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {resetAll && (
                <div className="rounded-xl bg-warning/10 p-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-5 h-5 text-warning mt-0.5" />
                    <div>
                      <p className="font-medium text-warning">Reset All Students</p>
                      <p className="text-sm text-warning/80 mt-1">
                        This will reset all submitted attempts for this exam. All students will be
                        able to retake the exam.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-2 flex flex-wrap justify-end gap-2">
                {/* Check if there are any auto-submitted attempts */}
                {attemptsData.some(
                  (a) => a.status === 'SUBMITTED' && a.submissionType === 'AUTO',
                ) && (
                  <Button
                    onClick={handleResumeAttempts}
                    disabled={isResuming || (!resumeAll && selectedStudents.size === 0)}
                    className="h-9 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isResuming ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Resuming...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        {resumeAll
                          ? 'Resume All Tests'
                          : `Resume Tests (${selectedStudents.size} selected)`}
                      </>
                    )}
                  </Button>
                )}
                <Button
                  onClick={handleResetAttempts}
                  disabled={isResetting || (!resetAll && selectedStudents.size === 0)}
                  className="h-9 rounded-lg bg-destructive px-3.5 text-[12px] font-medium text-destructive-foreground hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isResetting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Resetting...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      {resetAll
                        ? 'Reset All Attempts'
                        : `Reset Attempts (${selectedStudents.size} selected)`}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
