import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FilterToolbarProps {
  /** Current search text. */
  searchValue: string;
  /** Called when the search text changes. */
  onSearchChange: (value: string) => void;
  /** Search placeholder. */
  searchPlaceholder?: string;
  /** Whether any filter is active. */
  hasActiveFilters: boolean;
  /** Resets search and filters. */
  onReset: () => void;
  /** Filter and sort controls. */
  children: React.ReactNode;
  /** Optional extra classes. */
  className?: string;
}

/**
 * Shared admin search and filter toolbar. Keeps the search field on the left
 * and filter/sort controls on the right across list pages.
 *
 * @param props - Component props.
 * @returns The filter toolbar.
 */
export function FilterToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  hasActiveFilters,
  onReset,
  children,
  className,
}: FilterToolbarProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] lg:flex-row lg:items-center',
        className,
      )}
    >
      <div className="relative w-full lg:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          className="h-9 w-full rounded-lg border border-border bg-background/50 pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:bg-card focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        <button
          type="button"
          onClick={onReset}
          disabled={!hasActiveFilters}
          className="h-9 rounded-lg border border-border px-3 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
