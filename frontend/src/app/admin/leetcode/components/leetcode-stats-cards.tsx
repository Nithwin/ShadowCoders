import type { User } from '@/types';

interface LeetCodeStatsCardsProps {
  /** All student records loaded for the dashboard. */
  students: User[];
}

/**
 * Displays cohort-level LeetCode totals: students, linked profiles, solved
 * problems and average contest rating.
 *
 * @param props - Component props.
 * @returns The four-card statistics row.
 */
export default function LeetCodeStatsCards({ students }: LeetCodeStatsCardsProps) {
  const averageRating = (() => {
    const ratedStudents = students.filter((student) => student.leetcodeStats?.contest?.rating);
    if (ratedStudents.length === 0) return 0;
    const totalRating = ratedStudents.reduce(
      (sum, student) => sum + (student.leetcodeStats?.contest?.rating || 0),
      0,
    );
    return Math.round(totalRating / ratedStudents.length);
  })();

  const cards = [
    { label: 'Total students', value: students.length.toLocaleString() },
    {
      label: 'LeetCode linked',
      value: students.filter((student) => student.leetcodeId).length.toLocaleString(),
      accent: true,
    },
    {
      label: 'GitHub linked',
      value: students
        .filter((student) => Boolean(student.githubUrl?.trim()))
        .length.toLocaleString(),
    },
    { label: 'Avg rating', value: averageRating.toLocaleString() },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-2xl border border-border bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]"
        >
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {card.label}
          </span>
          <span
            className={`mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight ${
              card.accent ? 'text-primary' : 'text-foreground'
            }`}
          >
            {card.value}
          </span>
        </div>
      ))}
    </div>
  );
}
