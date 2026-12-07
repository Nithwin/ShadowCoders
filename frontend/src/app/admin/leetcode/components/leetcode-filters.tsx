import { Search } from 'lucide-react';

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'IT', 'MECH', 'CIVIL', 'AIDS', 'AIML'];
const YEARS = [1, 2, 3, 4];

interface LeetCodeFiltersProps {
  searchQuery: string;
  deptFilter: string;
  yearFilter: string;
  filter: 'all' | 'linked' | 'unlinked';
  onSearchChange: (value: string) => void;
  onDeptChange: (value: string) => void;
  onYearChange: (value: string) => void;
  onFilterChange: (value: 'all' | 'linked' | 'unlinked') => void;
}

/**
 * Search and filter controls for the LeetCode student table.
 *
 * @param props - Component props.
 * @param props.searchQuery - Current search text.
 * @param props.deptFilter - Selected department or `all`.
 * @param props.yearFilter - Selected year or `all`.
 * @param props.filter - Selected profile-link filter.
 * @param props.onSearchChange - Updates the search text.
 * @param props.onDeptChange - Updates the department filter.
 * @param props.onYearChange - Updates the year filter.
 * @param props.onFilterChange - Updates the link-status filter.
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
}: LeetCodeFiltersProps) {
  return (
    <div className="flex flex-col gap-4 bg-white p-4 rounded-2xl border border-primary/10 shadow-sm">
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-primary/40" />
          <input
            type="text"
            placeholder="Search by name, reg no, or leetcode ID..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-secondary/50 border border-primary/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => onDeptChange(e.target.value)}
          className="px-4 py-2 bg-secondary/50 border border-primary/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="all">All Departments</option>
          {DEPARTMENTS.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => onYearChange(e.target.value)}
          className="px-4 py-2 bg-secondary/50 border border-primary/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="all">All Years</option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              Year {year}
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-2">
        {(['all', 'linked', 'unlinked'] as const).map((value) => (
          <button
            key={value}
            onClick={() => onFilterChange(value)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === value
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'bg-secondary text-primary/70 hover:bg-secondary/80'
            }`}
          >
            {value === 'all' ? 'All' : value === 'linked' ? 'Linked' : 'Unlinked'}
          </button>
        ))}
      </div>
    </div>
  );
}
