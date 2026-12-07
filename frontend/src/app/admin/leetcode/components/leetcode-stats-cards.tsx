import { Target, Zap, Trophy, Award } from 'lucide-react';
import type { User } from '@/types';

interface LeetCodeStatsCardsProps {
  students: User[];
}

/**
 * Displays cohort-level LeetCode totals: students, linked profiles, solved
 * problems and average contest rating.
 *
 * @param props - Component props.
 * @param props.students - All student records loaded for the dashboard.
 * @returns The four-card statistics row.
 */
export default function LeetCodeStatsCards({ students }: LeetCodeStatsCardsProps) {
  const averageRating = (() => {
    const ratedStudents = students.filter((s) => s.leetcodeStats?.contest?.rating);
    if (ratedStudents.length === 0) return 0;
    const totalRating = ratedStudents.reduce(
      (acc, s) => acc + (s.leetcodeStats?.contest?.rating || 0),
      0,
    );
    return Math.round(totalRating / ratedStudents.length);
  })();

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div className="p-6 bg-secondary rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <Target className="w-6 h-6 text-info" />
          <div>
            <p className="text-sm font-medium text-foreground/60">Total Students</p>
            <h3 className="text-2xl font-bold text-foreground">{students.length}</h3>
          </div>
        </div>
      </div>
      <div className="p-6 bg-secondary rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <Zap className="w-6 h-6 text-success" />
          <div>
            <p className="text-sm font-medium text-foreground/60">Linked Profiles</p>
            <h3 className="text-2xl font-bold text-foreground">
              {students.filter((s) => s.leetcodeId).length}
            </h3>
          </div>
        </div>
      </div>
      <div className="p-6 bg-secondary rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <Trophy className="w-6 h-6 text-warning" />
          <div>
            <p className="text-sm font-medium text-foreground/60">Total Solved</p>
            <h3 className="text-2xl font-bold text-foreground">
              {students.reduce((acc, s) => acc + (s.leetcodeStats?.total || 0), 0).toLocaleString()}
            </h3>
          </div>
        </div>
      </div>
      <div className="p-6 bg-secondary rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <Award className="w-6 h-6 text-primary" />
          <div>
            <p className="text-sm font-medium text-foreground/60">Avg Rating</p>
            <h3 className="text-2xl font-bold text-foreground">{averageRating}</h3>
          </div>
        </div>
      </div>
    </div>
  );
}
