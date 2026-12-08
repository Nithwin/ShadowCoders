'use client';

import React, { useState, useEffect } from 'react';
import { RefreshCw, FileSpreadsheet } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/providers/toast-context';
import { PageHeader } from '@/components/ui/page-header';
import { type User } from '@/types';
import LeetCodeStatsCards from './components/leetcode-stats-cards';
import LeetCodeFilters from './components/leetcode-filters';
import LeetCodeTable from './components/leetcode-table';
import LeetCodeExportModal from './components/leetcode-export-modal';

/**
 * Admin dashboard for tracking student LeetCode profiles, syncing stats and
 * exporting cohort reports.
 *
 * @returns The LeetCode dashboard page.
 */
export default function LeetCodeDashboard() {
  const [students, setStudents] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'linked' | 'unlinked'>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const [showExportModal, setShowExportModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { showToast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const { data } = await api.get('/users');
      const studentData = data.filter((u: User) => u.role === 'STUDENT');
      setStudents(studentData);
    } catch (error) {
      console.error('Error fetching data:', error);
      showToast('Failed to fetch student data', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSync = async () => {
    try {
      setIsSyncing(true);
      await api.post('/leetcode/sync');
      showToast('Coding profiles synced successfully', 'success');
      fetchData();
    } catch (error) {
      console.error('Error syncing data:', error);
      showToast('Failed to sync Coding profiles', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const availableContests = React.useMemo(() => {
    const contests = new Set<string>();
    students.forEach((student) => {
      const weekly = student.leetcodeStats?.contest?.weeklyContests || [];
      const biweekly = student.leetcodeStats?.contest?.biweeklyContests || [];
      [...weekly, ...biweekly].forEach((c) => {
        if (c.title) contests.add(c.title);
      });
    });
    return Array.from(contests).sort();
  }, [students]);

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.reg_no?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.leetcodeId?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDept = deptFilter === 'all' || student.department === deptFilter;
    const matchesYear = yearFilter === 'all' || student.year?.toString() === yearFilter;

    let matchesLink = true;
    if (filter === 'linked') matchesLink = !!student.leetcodeId;
    if (filter === 'unlinked') matchesLink = !student.leetcodeId;

    return matchesSearch && matchesDept && matchesYear && matchesLink;
  });

  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  const resetFilters = () => {
    setSearchQuery('');
    setDeptFilter('all');
    setYearFilter('all');
    setFilter('all');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        className="border-b border-border pb-5"
        title="Coding profiles"
        description="LeetCode and GitHub performance across students."
        actions={
          <>
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={isSyncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
              {isSyncing ? 'Syncing...' : 'Sync'}
            </button>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export
            </button>
          </>
        }
      />

      <LeetCodeStatsCards students={students} />

      <LeetCodeFilters
        searchQuery={searchQuery}
        deptFilter={deptFilter}
        yearFilter={yearFilter}
        filter={filter}
        onSearchChange={setSearchQuery}
        onDeptChange={setDeptFilter}
        onYearChange={setYearFilter}
        onFilterChange={setFilter}
        onReset={resetFilters}
      />

      <LeetCodeTable
        students={paginatedStudents}
        isLoading={isLoading}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        totalPages={totalPages}
        totalFiltered={filteredStudents.length}
        onPageChange={setCurrentPage}
      />

      <LeetCodeExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        students={filteredStudents}
        availableContests={availableContests}
      />
    </div>
  );
}
