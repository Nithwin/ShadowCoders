interface ExamStatsCardsProps {
  /** Number of upcoming exams. */
  upcoming: number;
  /** Number of live exams. */
  live: number;
  /** Number of completed exams. */
  completed: number;
}

/**
 * Summary counts for the student's exams.
 *
 * @param props - Component props.
 * @returns The three metric cards.
 */
export function ExamStatsCards({ upcoming, live, completed }: ExamStatsCardsProps) {
  const cards = [
    { label: 'Upcoming', value: upcoming },
    { label: 'Live now', value: live, accent: true },
    { label: 'Completed', value: completed },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]"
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
