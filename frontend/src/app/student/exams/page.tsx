'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useDebouncedCallback } from 'use-debounce';
import { FileText, Loader2, Search, XCircle } from 'lucide-react';
import { ExamCard } from './_components/exam-card';
import { ExamPagination } from './_components/exam-pagination';
import { ExamStatsCards } from './_components/exam-stats-cards';
import { getExamStatus } from './_components/exam-status';
import {
  FILTERS,
  type ApiMeta,
  type ApiResponse,
  type Exam,
  type Filter,
} from './_components/exam-types';

/**
 * Student exam catalogue. Filters and searches run server-side, while the stat
 * cards summarize the exams on the current page.
 *
 * @returns The exam list page.
 */
export default function StudentExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<Filter>('LIVE');
  const [searchQuery, setSearchQuery] = useState('');

  const debouncedSetSearch = useDebouncedCallback((query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  }, 500);

  useEffect(() => {
    fetchExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, activeFilter, searchQuery]);

  const fetchExams = async () => {
    setIsLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.append('page', String(currentPage));
    params.append('pageSize', '10');
    params.append('filter', activeFilter);
    if (searchQuery) {
      params.append('q', searchQuery);
    }

    try {
      const res = await api.get<ApiResponse>(`/student/exams?${params.toString()}`);
      setExams(res.data.data);
      setMeta(res.data.meta);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching exams:', err);
      }
      setError(error.response?.data?.error?.message || 'Failed to fetch exams. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= (meta?.totalPages || 1)) {
      setCurrentPage(newPage);
    }
  };

  const stats = {
    upcoming: exams.filter((e) => getExamStatus(e).label === 'Upcoming').length,
    live: exams.filter((e) => getExamStatus(e).label === 'Live').length,
    completed: exams.filter(
      (e) =>
        getExamStatus(e).label === 'Completed' ||
        getExamStatus(e).label === 'Completed - Can Retake',
    ).length,
  };

  return (
    <div className="text-primary min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="mb-8">
        <div className="mb-6">
          <h1 className="text-5xl font-bold font-alan-sans mb-3 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            My Exams
          </h1>
          <p className="text-lg text-primary/70 font-medium">View and manage your exams</p>
        </div>

        {!isLoading && exams.length > 0 && (
          <ExamStatsCards upcoming={stats.upcoming} live={stats.live} completed={stats.completed} />
        )}

        <div className="flex flex-col md:flex-row justify-between gap-4 mb-6">
          <div className="flex bg-primary/10 p-1 rounded-xl border border-primary/20 shadow-sm">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                onClick={() => {
                  setActiveFilter(filter.key);
                  setCurrentPage(1);
                }}
                className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  activeFilter === filter.key
                    ? 'bg-gradient-to-r from-primary to-primary/90 text-secondary shadow-lg'
                    : 'text-primary/70 hover:bg-primary/10 hover:text-primary'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Search exams..."
              onChange={(e) => debouncedSetSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-secondary border-2 border-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/30 transition-all shadow-sm hover:shadow-md"
            />
            <Search className="w-5 h-5 text-primary/40 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </div>

      <div>
        {isLoading && (
          <div className="p-16 text-center text-primary/70">
            <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-lg font-medium">Loading exams...</p>
          </div>
        )}
        {error && (
          <div className="p-6 bg-red-50 border-2 border-red-200 rounded-xl text-red-800 shadow-lg">
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5" />
              <p className="font-semibold">{error}</p>
            </div>
          </div>
        )}
        {!isLoading && !error && exams.length === 0 && (
          <div className="p-16 text-center bg-secondary rounded-xl border-2 border-dashed border-primary/20">
            <FileText className="w-20 h-20 mx-auto mb-4 text-primary/30" />
            <p className="text-xl font-semibold text-primary mb-2">No exams found</p>
            <p className="text-sm text-primary/60">
              There are no {activeFilter.toLowerCase()} exams available.
            </p>
          </div>
        )}

        {!isLoading && !error && exams.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {exams.map((exam) => (
              <ExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        )}
      </div>

      {meta && (
        <ExamPagination meta={meta} currentPage={currentPage} onPageChange={handlePageChange} />
      )}
    </div>
  );
}
