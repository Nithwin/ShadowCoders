import { ChevronLeft, ChevronRight, ExternalLink, MoreVertical } from 'lucide-react';
import type { User } from '@/types';

interface LeetCodeTableProps {
  students: User[];
  isLoading: boolean;
  currentPage: number;
  itemsPerPage: number;
  totalPages: number;
  totalFiltered: number;
  onPageChange: (page: number) => void;
}

/**
 * Student LeetCode results table with solved/rating/contest columns and
 * pagination controls.
 *
 * @param props - Component props.
 * @param props.students - Students for the current page.
 * @param props.isLoading - Whether data is still loading.
 * @param props.currentPage - Current one-based page number.
 * @param props.itemsPerPage - Number of rows per page.
 * @param props.totalPages - Total number of pages.
 * @param props.totalFiltered - Total number of filtered students.
 * @param props.onPageChange - Moves to a different page.
 * @returns The results table and pagination footer.
 */
export default function LeetCodeTable({
  students,
  isLoading,
  currentPage,
  itemsPerPage,
  totalPages,
  totalFiltered,
  onPageChange,
}: LeetCodeTableProps) {
  return (
    <div className="bg-secondary rounded-2xl border border-border shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-secondary/50 border-b border-primary/10">
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                Student
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                LeetCode ID
              </th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                Solved
              </th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                Rating
              </th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                Contests
              </th>
              <th className="px-6 py-4 text-right text-xs font-semibold text-foreground/60 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-primary/5">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-foreground/60">
                  Loading data...
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-foreground/60">
                  No students found matching your criteria
                </td>
              </tr>
            ) : (
              students.map((student) => (
                <tr key={student.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                        {student.pictureUrl ? (
                          <img
                            src={student.pictureUrl}
                            alt={student.name || ''}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-foreground font-bold text-sm">
                            {student.name?.charAt(0) || '?'}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{student.name}</p>
                        <p className="text-xs text-foreground/60">{student.reg_no}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {student.leetcodeId ? (
                      <a
                        href={`https://leetcode.com/${student.leetcodeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-blue-600 hover:underline"
                      >
                        {student.leetcodeId}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-foreground/40 italic">Not linked</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {student.leetcodeStats ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-foreground">
                          {student.leetcodeStats.total}
                        </span>
                        <div className="flex gap-1 text-[10px]">
                          <span className="text-green-600 bg-green-100 px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.easy}
                          </span>
                          <span className="text-yellow-600 bg-yellow-100 px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.medium}
                          </span>
                          <span className="text-red-600 bg-red-100 px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.hard}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-foreground/40">-</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {student.leetcodeStats?.contest?.rating ? (
                      <span className="font-medium text-foreground">
                        {Math.round(student.leetcodeStats.contest.rating)}
                      </span>
                    ) : (
                      <span className="text-foreground/40">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {student.leetcodeStats?.contest ? (
                      <div className="flex flex-col items-center">
                        <span className="font-medium text-foreground">
                          {student.leetcodeStats.contest.attended}
                        </span>
                        <span className="text-[10px] text-foreground/60">
                          W: {student.leetcodeStats.contest.weeklyAttended || 0} | B:{' '}
                          {student.leetcodeStats.contest.biweeklyAttended || 0}
                        </span>
                      </div>
                    ) : (
                      <span className="text-foreground/40">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="p-2 hover:bg-secondary rounded-lg transition-colors text-foreground/60 hover:text-foreground">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-4 border-t border-primary/10 flex items-center justify-between bg-secondary/20">
        <p className="text-sm text-foreground/60">
          Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
          <span className="font-medium">{Math.min(currentPage * itemsPerPage, totalFiltered)}</span>{' '}
          of <span className="font-medium">{totalFiltered}</span> results
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
          <button
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
}
