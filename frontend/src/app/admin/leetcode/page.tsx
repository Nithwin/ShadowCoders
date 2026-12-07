'use client';

import React, { useState, useEffect } from 'react';
import { RefreshCw, FileSpreadsheet } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/providers/toast-context';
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
      showToast('LeetCode stats synced successfully', 'success');
      fetchData();
    } catch (error) {
      console.error('Error syncing data:', error);
      showToast('Failed to sync LeetCode stats', 'error');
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">LeetCode Dashboard</h1>
          <p className="text-foreground/60 mt-1">Track and analyze student LeetCode performance</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Data'}
          </button>
          <button
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all shadow-lg shadow-green-600/20"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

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
