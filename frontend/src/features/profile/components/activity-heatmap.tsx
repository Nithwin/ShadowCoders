'use client';

import { useMemo, useState } from 'react';

/** One day of activity returned by the profile API. */
interface ActivityData {
  date: string;
  count: number;
}

/** Props for {@link ActivityHeatmap}. */
interface ActivityHeatmapProps {
  /** Per-day activity records; dates are normalized to `YYYY-MM-DD`. */
  data: ActivityData[];
  /** Calendar year to render. Defaults to the current year. */
  year?: number;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const INTENSITY_CLASSES = [
  'bg-muted',
  'bg-green-200',
  'bg-green-400',
  'bg-green-500',
  'bg-green-600',
  'bg-green-700',
];

/**
 * Profile activity heatmap styled after a contribution graph. Shows one cell
 * per day of the selected year up to today and reveals a tooltip on hover.
 *
 * @param props - Component props.
 * @param props.data - Per-day activity records.
 * @param props.year - Calendar year to render; defaults to the current year.
 * @returns The heatmap card with month/day labels, legend, and tooltip.
 */
export default function ActivityHeatmap({
  data,
  year = new Date().getFullYear(),
}: ActivityHeatmapProps) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);

  const activityMap = useMemo(() => {
    const map = new Map<string, number>();
    data.forEach((item) => {
      const dateKey = new Date(item.date).toISOString().split('T')[0];
      map.set(dateKey, item.count);
    });
    return map;
  }, [data]);

  const { weeks, monthLabels } = useMemo(() => {
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);
    const today = new Date();

    const startDay = startDate.getDay();

    const allDays: Array<{ date: Date; count: number; dateStr: string }> = [];
    const currentDate = new Date(startDate);

    for (let i = 0; i < startDay; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() - (startDay - i));
      allDays.push({
        date: new Date(date),
        count: 0,
        dateStr: date.toISOString().split('T')[0],
      });
    }

    while (currentDate <= endDate && currentDate <= today) {
      const dateStr = currentDate.toISOString().split('T')[0];
      allDays.push({
        date: new Date(currentDate),
        count: activityMap.get(dateStr) || 0,
        dateStr,
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    const weeks: Array<Array<{ date: Date; count: number; dateStr: string }>> = [];
    for (let i = 0; i < allDays.length; i += 7) {
      weeks.push(allDays.slice(i, i + 7));
    }

    const monthLabels: Array<{ month: number; weekIndex: number }> = [];
    let lastMonth = -1;

    weeks.forEach((week, weekIndex) => {
      week.forEach((day) => {
        if (day.date >= startDate && day.date <= endDate) {
          const month = day.date.getMonth();
          if (month !== lastMonth) {
            const existing = monthLabels.find((m) => m.weekIndex === weekIndex);
            if (!existing) {
              monthLabels.push({ month, weekIndex });
              lastMonth = month;
            }
          }
        }
      });
    });

    return { weeks, monthLabels };
  }, [year, activityMap]);

  /**
   * Maps an activity count to its legend bucket.
   *
   * @param count - Number of activities recorded that day.
   * @returns Index into {@link INTENSITY_CLASSES}.
   */
  const getIntensityLevel = (count: number): number => {
    if (count === 0) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count < 5) return 3;
    if (count < 10) return 4;
    return 5;
  };

  const getIntensity = (count: number): string => INTENSITY_CLASSES[getIntensityLevel(count)];

  const getIntensityLabel = (count: number): string => {
    if (count === 0) return 'No activity';
    if (count === 1) return '1 activity';
    return `${count} activities`;
  };

  const totalCount = weeks.flat().reduce((sum, day) => sum + day.count, 0);

  return (
    <div className="bg-secondary rounded-xl border border-border p-6 shadow-sm">
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-foreground">Activity Heatmap {year}</h3>
          <span className="text-sm text-muted-foreground">
            {totalCount} {totalCount === 1 ? 'activity' : 'activities'} in {year}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          <div className="flex mb-2 ml-7 relative" style={{ height: '20px' }}>
            {monthLabels.map(({ month, weekIndex }, idx) => {
              const prevWeekIndex = idx > 0 ? monthLabels[idx - 1].weekIndex : 0;
              const spacing = idx === 0 ? weekIndex * 11 : (weekIndex - prevWeekIndex) * 11;
              return (
                <div
                  key={`${month}-${weekIndex}`}
                  className="text-xs text-muted-foreground absolute"
                  style={{ left: `${weekIndex * 11}px` }}
                >
                  {MONTHS[month]}
                </div>
              );
            })}
          </div>

          <div className="flex gap-1">
            <div className="flex flex-col gap-1 mr-2">
              {DAYS.map((day, idx) => {
                if (idx % 2 === 0) {
                  return (
                    <div
                      key={day}
                      className="h-3.5 text-xs text-muted-foreground flex items-center"
                    >
                      {day}
                    </div>
                  );
                }
                return <div key={day} className="h-3.5" />;
              })}
            </div>

            <div className="flex gap-1">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-1">
                  {week.map((day, dayIndex) => {
                    const dateStr = day.date.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    return (
                      <div
                        key={`${weekIndex}-${dayIndex}`}
                        className={`w-3.5 h-3.5 rounded-sm cursor-pointer transition-all hover:ring-2 hover:ring-gray-400 hover:scale-110 relative ${getIntensity(day.count)}`}
                        style={{
                          opacity: day.count === 0 ? 0.3 : 1,
                        }}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTooltip({
                            x: rect.left + rect.width / 2,
                            y: rect.top - 10,
                            text: `${getIntensityLabel(day.count)} on ${dateStr}`,
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
        <span>Less</span>
        <div className="flex gap-1">
          {INTENSITY_CLASSES.map((className) => (
            <div key={className} className={`w-3.5 h-3.5 rounded-sm ${className}`} />
          ))}
        </div>
        <span>More</span>
      </div>

      {/* Fixed positioning keeps the tooltip outside the overflow-x scroll container. */}
      {tooltip && (
        <div
          className="fixed z-50 px-3 py-1.5 bg-gray-900 text-white text-xs rounded shadow-lg pointer-events-none"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          {tooltip.text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
        </div>
      )}
    </div>
  );
}
