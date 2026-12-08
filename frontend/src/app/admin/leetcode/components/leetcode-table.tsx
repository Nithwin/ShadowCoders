import Link from 'next/link';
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
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-background/60">
              <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Student
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                LeetCode
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                GitHub
              </th>
              <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Solved
              </th>
              <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Rating
              </th>
              <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Contests
              </th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                  Loading data...
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                  No students found matching your criteria
                </td>
              </tr>
            ) : (
              students.map((student) => (
                <tr key={student.id} className="hover:bg-background/40 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                        {student.pictureUrl ? (
                          <img
                            src={student.pictureUrl}
                            alt={student.name || ''}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[12px] font-bold text-primary">
                            {student.name?.charAt(0) || '?'}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-foreground">{student.name}</p>
                        <p className="text-[11px] text-muted-foreground">{student.reg_no}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {student.leetcodeId ? (
                      <a
                        href={`https://leetcode.com/${student.leetcodeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        {student.leetcodeId}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground/60 italic">Not linked</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {student.githubUrl ? (
                      <a
                        href={student.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Profile
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="italic text-muted-foreground/60">Not linked</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {student.leetcodeStats ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-foreground">
                          {student.leetcodeStats.total}
                        </span>
                        <div className="flex gap-1 text-[10px]">
                          <span className="bg-primary text-primary-foreground px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.easy}
                          </span>
                          <span className="bg-warning text-warning-foreground px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.medium}
                          </span>
                          <span className="bg-destructive text-destructive-foreground px-1.5 py-0.5 rounded">
                            {student.leetcodeStats.hard}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground/60">-</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {student.leetcodeStats?.contest?.rating ? (
                      <span className="font-medium text-foreground">
                        {Math.round(student.leetcodeStats.contest.rating)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {student.leetcodeStats?.contest ? (
                      <div className="flex flex-col items-center">
                        <span className="font-medium text-foreground">
                          {student.leetcodeStats.contest.attended}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          W: {student.leetcodeStats.contest.weeklyAttended || 0} | B:{' '}
                          {student.leetcodeStats.contest.biweeklyAttended || 0}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground/60">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/users/${student.id}`}
                      title="Open user profile"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-background/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] text-muted-foreground">
          Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
          <span className="font-medium">{Math.min(currentPage * itemsPerPage, totalFiltered)}</span>{' '}
          of <span className="font-medium">{totalFiltered}</span> results
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="inline-flex h-8 items-center rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>
          <button
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="inline-flex h-8 items-center rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="w-5 h-5 text-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
}
