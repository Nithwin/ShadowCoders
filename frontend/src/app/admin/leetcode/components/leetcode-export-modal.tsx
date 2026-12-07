import { useState } from 'react';
import { Download } from 'lucide-react';
import Modal from '@/components/ui/modal';
import { useToast } from '@/providers/toast-context';
import type { User } from '@/types';

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'IT', 'MECH', 'CIVIL', 'AIDS', 'AIML'];
const YEARS = [1, 2, 3, 4];

interface ExportOptions {
  basicInfo: boolean;
  problemStats: boolean;
  contestStats: boolean;
  granularContest: boolean;
  contestDetails: boolean;
}

interface LeetCodeExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: User[];
  availableContests: string[];
}

/**
 * Excel export dialog for the LeetCode dashboard. Supports a general overview
 * export and a single-contest analysis export.
 *
 * @param props - Component props.
 * @param props.open - Whether the dialog is visible.
 * @param props.onOpenChange - Called when the dialog visibility changes.
 * @param props.students - Students to export.
 * @param props.availableContests - Contest titles discoverable across students.
 * @returns The export configuration dialog.
 */
export default function LeetCodeExportModal({
  open,
  onOpenChange,
  students,
  availableContests,
}: LeetCodeExportModalProps) {
  const { showToast } = useToast();
  const [exportMode, setExportMode] = useState<'overview' | 'contest'>('overview');
  const [selectedContestTitle, setSelectedContestTitle] = useState<string>('');
  const [exportDeptFilter, setExportDeptFilter] = useState<string>('all');
  const [exportYearFilter, setExportYearFilter] = useState<string>('all');
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    basicInfo: true,
    problemStats: true,
    contestStats: true,
    granularContest: true,
    contestDetails: false,
  });

  const executeExport = async () => {
    try {
      const XLSX = await import('xlsx');
      let studentsToExport = students;
      if (exportDeptFilter !== 'all') {
        studentsToExport = studentsToExport.filter((s) => s.department === exportDeptFilter);
      }
      if (exportYearFilter !== 'all') {
        studentsToExport = studentsToExport.filter((s) => s.year?.toString() === exportYearFilter);
      }

      let dataToExport: any[] = [];
      let fileName = '';

      if (exportMode === 'overview') {
        fileName = `leetcode_overview_${new Date().toISOString().split('T')[0]}.xlsx`;
        dataToExport = studentsToExport.map((student) => {
          const stats = student.leetcodeStats;
          const row: any = {};

          if (exportOptions.basicInfo) {
            row['Name'] = student.name;
            row['Reg No'] = student.reg_no;
            row['Department'] = student.department;
            row['Year'] = student.year;
            row['LeetCode ID'] = student.leetcodeId || 'N/A';
          }
          if (exportOptions.problemStats) {
            row['Total Solved'] = stats?.total || 0;
            row['Easy'] = stats?.easy || 0;
            row['Medium'] = stats?.medium || 0;
            row['Hard'] = stats?.hard || 0;
          }
          if (exportOptions.contestStats) {
            row['Rating'] = stats?.contest?.rating ? Math.round(stats.contest.rating) : 'N/A';
            row['Global Ranking'] = stats?.contest?.globalRanking || 'N/A';
            row['Total Attended'] = stats?.contest?.attended || 0;
          }
          if (exportOptions.granularContest) {
            row['Weekly Attended'] = stats?.contest?.weeklyAttended || 0;
            row['Bi-Weekly Attended'] = stats?.contest?.biweeklyAttended || 0;
          }
          const latest = stats?.contest?.latestWeekly || stats?.contest?.latestBiweekly;
          if (latest) {
            row['Latest Contest'] = latest.title;
            row['Latest Rank'] = latest.ranking;
          }

          row['Last Updated'] = stats?.lastUpdated
            ? new Date(stats.lastUpdated).toLocaleDateString()
            : 'N/A';
          return row;
        });

        if (dataToExport.length > 0) {
          const summaryRow: any = { Name: `SUMMARY (${dataToExport.length} Students)` };

          const sum = (field: string) =>
            dataToExport.reduce((acc, curr) => acc + (curr[field] || 0), 0);
          const avg = (field: string) => Math.round(sum(field) / dataToExport.length);

          if (exportOptions.problemStats) {
            summaryRow['Total Solved'] = `${sum('Total Solved')} (Avg: ${avg('Total Solved')})`;
            summaryRow['Easy'] = `${sum('Easy')} (Avg: ${avg('Easy')})`;
            summaryRow['Medium'] = `${sum('Medium')} (Avg: ${avg('Medium')})`;
            summaryRow['Hard'] = `${sum('Hard')} (Avg: ${avg('Hard')})`;
          }
          if (exportOptions.contestStats) {
            const ratedStudents = dataToExport.filter((r) => r['Rating'] !== 'N/A');
            const avgRating = ratedStudents.length
              ? ratedStudents.reduce((acc, curr) => acc + curr['Rating'], 0) / ratedStudents.length
              : 0;
            summaryRow['Rating'] = `Avg: ${Math.round(avgRating)}`;
            summaryRow['Total Attended'] =
              `${sum('Total Attended')} (Avg: ${avg('Total Attended')})`;
          }
          dataToExport.push({});
          dataToExport.push(summaryRow);
        }
      } else {
        if (!selectedContestTitle) {
          showToast('Please select a contest to export', 'error');
          return;
        }
        fileName = `leetcode_contest_${selectedContestTitle.replace(/\s+/g, '_')}.xlsx`;

        dataToExport = studentsToExport.map((student) => {
          const stats = student.leetcodeStats;
          const allContests = [
            ...(stats?.contest?.weeklyContests || []),
            ...(stats?.contest?.biweeklyContests || []),
          ];
          const contestData = allContests.find((c) => c.title === selectedContestTitle);

          return {
            Name: student.name,
            'Reg No': student.reg_no,
            Department: student.department,
            Contest: selectedContestTitle,
            Attended: contestData ? 'Yes' : 'No',
            Rank: contestData?.ranking || 'N/A',
            'Problems Solved': contestData?.problemsSolved || 0,
            Q1: contestData ? (contestData.q1 ? 1 : 0) : 0,
            Q2: contestData ? (contestData.q2 ? 1 : 0) : 0,
            Q3: contestData ? (contestData.q3 ? 1 : 0) : 0,
            Q4: contestData ? (contestData.q4 ? 1 : 0) : 0,
            'Finish Time (Sec)': contestData?.finishTimeInSeconds || 0,
            'Rating After': contestData?.rating ? Math.round(contestData.rating) : 'N/A',
          };
        });

        if (dataToExport.length > 0) {
          const attendedCount = dataToExport.filter((r) => r['Attended'] === 'Yes').length;
          const totalQ1 = dataToExport.reduce((acc, curr) => acc + curr['Q1'], 0);
          const totalQ2 = dataToExport.reduce((acc, curr) => acc + curr['Q2'], 0);
          const totalQ3 = dataToExport.reduce((acc, curr) => acc + curr['Q3'], 0);
          const totalQ4 = dataToExport.reduce((acc, curr) => acc + curr['Q4'], 0);
          const totalSolved = dataToExport.reduce((acc, curr) => acc + curr['Problems Solved'], 0);
          const avgSolved = attendedCount ? totalSolved / attendedCount : 0;

          dataToExport = dataToExport.map((row) => ({
            ...row,
            Q1: row['Q1'] === 1 ? '✅' : '❌',
            Q2: row['Q2'] === 1 ? '✅' : '❌',
            Q3: row['Q3'] === 1 ? '✅' : '❌',
            Q4: row['Q4'] === 1 ? '✅' : '❌',
          }));

          const summaryRow = {
            Name: `SUMMARY (${attendedCount} Attended)`,
            Attended: `${attendedCount}/${dataToExport.length} (${Math.round((attendedCount / dataToExport.length) * 100)}%)`,
            'Problems Solved': `${totalSolved} (Avg: ${avgSolved.toFixed(1)})`,
            Q1: `${totalQ1} (${Math.round((totalQ1 / attendedCount) * 100)}%)`,
            Q2: `${totalQ2} (${Math.round((totalQ2 / attendedCount) * 100)}%)`,
            Q3: `${totalQ3} (${Math.round((totalQ3 / attendedCount) * 100)}%)`,
            Q4: `${totalQ4} (${Math.round((totalQ4 / attendedCount) * 100)}%)`,
          };

          dataToExport.push({});
          dataToExport.push(summaryRow);
        }
      }

      const ws = XLSX.utils.json_to_sheet(dataToExport);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Export Data');
      XLSX.writeFile(wb, fileName);

      showToast(`Exported ${dataToExport.length} records successfully`, 'success');
      onOpenChange(false);
    } catch (error) {
      console.error('Export error:', error);
      showToast('Failed to export data', 'error');
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Export Data">
      <div className="space-y-6">
        <div className="flex p-1 bg-secondary/30 rounded-xl">
          <button
            onClick={() => setExportMode('overview')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              exportMode === 'overview'
                ? 'bg-secondary text-foreground shadow-sm'
                : 'text-foreground/60 hover:text-foreground'
            }`}
          >
            📊 General Overview
          </button>
          <button
            onClick={() => setExportMode('contest')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              exportMode === 'contest'
                ? 'bg-secondary text-foreground shadow-sm'
                : 'text-foreground/60 hover:text-foreground'
            }`}
          >
            🏆 Contest Analysis
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Department</label>
            <select
              value={exportDeptFilter}
              onChange={(e) => setExportDeptFilter(e.target.value)}
              className="w-full px-4 py-2 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Year</label>
            <select
              value={exportYearFilter}
              onChange={(e) => setExportYearFilter(e.target.value)}
              className="w-full px-4 py-2 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">All Years</option>
              {YEARS.map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {exportMode === 'overview' ? (
          <div className="space-y-3 p-4 bg-secondary/10 rounded-xl border border-primary/5">
            <h4 className="text-sm font-semibold text-foreground mb-2">Include Columns:</h4>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.basicInfo}
                  onChange={(e) =>
                    setExportOptions({ ...exportOptions, basicInfo: e.target.checked })
                  }
                  className="rounded text-foreground"
                />
                Basic Info
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.problemStats}
                  onChange={(e) =>
                    setExportOptions({ ...exportOptions, problemStats: e.target.checked })
                  }
                  className="rounded text-foreground"
                />
                Problem Stats
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.contestStats}
                  onChange={(e) =>
                    setExportOptions({ ...exportOptions, contestStats: e.target.checked })
                  }
                  className="rounded text-foreground"
                />
                Contest Stats
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOptions.granularContest}
                  onChange={(e) =>
                    setExportOptions({ ...exportOptions, granularContest: e.target.checked })
                  }
                  className="rounded text-foreground"
                />
                Granular Contests
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Select Contest
              </label>
              <select
                value={selectedContestTitle}
                onChange={(e) => setSelectedContestTitle(e.target.value)}
                className="w-full px-4 py-2 bg-secondary border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">-- Select a contest --</option>
                {availableContests.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
              <p className="text-xs text-foreground/60 mt-2">
                Select a specific contest to analyze student performance, including rank and Q1-Q4
                solve status.
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t border-primary/10">
          <button
            onClick={() => onOpenChange(false)}
            className="px-4 py-2 text-foreground/70 hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={executeExport}
            disabled={exportMode === 'contest' && !selectedContestTitle}
            className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            Download Report
          </button>
        </div>
      </div>
    </Modal>
  );
}
