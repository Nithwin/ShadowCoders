import { ArrowUpDown, Filter } from 'lucide-react';
import { FilterToolbar } from '@/components/ui/filter-toolbar';
import { cn } from '@/lib/utils';

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'IT', 'MECH', 'CIVIL', 'AIDS', 'AIML'];
const YEARS = [1, 2, 3, 4];

interface LeetCodeFiltersProps {
  /** Current search text. */
  searchQuery: string;
  /** Selected department or `all`. */
  deptFilter: string;
  /** Selected year or `all`. */
  yearFilter: string;
  /** Selected profile-link filter. */
  filter: 'all' | 'linked' | 'unlinked';
  /** Updates the search text. */
  onSearchChange: (value: string) => void;
  /** Updates the department filter. */
  onDeptChange: (value: string) => void;
  /** Updates the year filter. */
  onYearChange: (value: string) => void;
  /** Updates the link-status filter. */
  onFilterChange: (value: 'all' | 'linked' | 'unlinked') => void;
  /** Clears all filters. */
  onReset: () => void;
}

/**
 * Search and filter controls for the LeetCode student table.
 *
 * @param props - Component props.
 * @returns The filter toolbar.
 */
export default function LeetCodeFilters({
  searchQuery,
  deptFilter,
  yearFilter,
  filter,
  onSearchChange,
  onDeptChange,
  onYearChange,
  onFilterChange,
  onReset,
}: LeetCodeFiltersProps) {
  const hasActiveFilters =
    Boolean(searchQuery) || deptFilter !== 'all' || yearFilter !== 'all' || filter !== 'all';

  return (
    <FilterToolbar
      searchValue={searchQuery}
      onSearchChange={onSearchChange}
      searchPlaceholder="Search by name, registration number, or LeetCode ID..."
      hasActiveFilters={hasActiveFilters}
      onReset={onReset}
    >
      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Filter className="h-3.5 w-3.5" />
        <span>Dept:</span>
        <select
          value={deptFilter}
          onChange={(event) => onDeptChange(event.target.value)}
          className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
        >
          <option value="all">All departments</option>
          {DEPARTMENTS.map((department) => (
            <option key={department} value={department}>
              {department}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <span>Year:</span>
        <select
          value={yearFilter}
          onChange={(event) => onYearChange(event.target.value)}
          className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
        >
          <option value="all">All years</option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              Year {year}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <ArrowUpDown className="h-3.5 w-3.5" />
        <span>Profile:</span>
        <div className="flex overflow-hidden rounded-lg border border-border">
          {(['all', 'linked', 'unlinked'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onFilterChange(value)}
              className={cn(
                'h-8 px-2.5 text-[11px] font-medium transition-colors',
                filter === value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background/50 text-muted-foreground hover:text-foreground',
              )}
            >
              {value === 'all' ? 'All' : value === 'linked' ? 'Linked' : 'Unlinked'}
            </button>
          ))}
        </div>
      </div>
    </FilterToolbar>
  );
}
