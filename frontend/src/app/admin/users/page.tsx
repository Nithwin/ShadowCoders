'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Plus, Edit, Trash2, User as UserIcon, Filter, ArrowUpDown, RefreshCw } from 'lucide-react';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';
import { PageHeader } from '@/components/ui/page-header';
import { FilterToolbar } from '@/components/ui/filter-toolbar';

type User = {
  id: string;
  name: string | null;
  email: string;
  role: 'STUDENT' | 'STAFF';
  createdAt: string;
  reg_no?: string;
  department?: string;
  year?: number;
  section?: string;
  leetcodeId?: string | null;
  githubUrl?: string | null;
};

/**
 * User directory with server-side filters/sorting and client-side search, plus
 * actions to edit or delete users.
 *
 * @returns The user management page.
 */
export default function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const [roleFilter, setRoleFilter] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [githubFilter, setGithubFilter] = useState<'all' | 'linked' | 'unlinked'>('all');

  // Filters and sorting are server-side; free-text search stays client-side.
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, deptFilter, yearFilter, sortBy, sortOrder]);

  const fetchUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.append('role', roleFilter);
      if (deptFilter) params.append('department', deptFilter);
      if (yearFilter) params.append('year', yearFilter);
      if (sortBy) params.append('sortBy', sortBy);
      if (sortOrder) params.append('sortOrder', sortOrder);

      const res = await api.get<User[]>(`/users?${params.toString()}`);
      setUsers(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch users. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (userId: string) => {
    const confirmed = await confirm({
      title: 'Delete User',
      message: 'Are you sure you want to delete this user? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });

    if (!confirmed) return;

    try {
      await api.delete(`/users/${userId}`);
      toast.success('User deleted successfully!');
      fetchUsers();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to delete user.');
    }
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const filteredUsers = users.filter((user) => {
    const hasGithub = Boolean(user.githubUrl?.trim());

    if (githubFilter === 'linked' && !hasGithub) return false;
    if (githubFilter === 'unlinked' && hasGithub) return false;

    if (!search) return true;
    const lowerSearch = search.toLowerCase();
    return (
      (user.name?.toLowerCase() || '').includes(lowerSearch) ||
      user.email.toLowerCase().includes(lowerSearch) ||
      (user.reg_no?.toLowerCase() || '').includes(lowerSearch) ||
      (user.leetcodeId?.toLowerCase() || '').includes(lowerSearch) ||
      (user.githubUrl?.toLowerCase() || '').includes(lowerSearch)
    );
  });

  const totalUsers = users.length;
  const linkedGithubUsers = users.filter((u) => Boolean(u.githubUrl?.trim())).length;
  const visibleUsers = filteredUsers.length;
  const hasActiveFilters =
    Boolean(search) ||
    Boolean(roleFilter) ||
    Boolean(deptFilter) ||
    Boolean(yearFilter) ||
    githubFilter !== 'all';

  /**
   * Clears the directory search and all filters.
   */
  const resetFilters = () => {
    setSearch('');
    setRoleFilter('');
    setDeptFilter('');
    setYearFilter('');
    setGithubFilter('all');
  };

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Users"
        description="Manage student and staff accounts, profile links, and access."
        actions={
          <>
            <button
              type="button"
              onClick={fetchUsers}
              disabled={isLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:opacity-50"
            >
              <RefreshCw className={isLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
              Refresh
            </button>
            <Link
              href="/admin/users/create"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-3.5 w-3.5" />
              Add user
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total users
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-foreground">
            {totalUsers}
          </span>
        </div>
        <div className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            GitHub linked
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-primary">
            {linkedGithubUsers}
          </span>
        </div>
        <div className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Visible rows
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-foreground">
            {visibleUsers}
          </span>
        </div>
      </div>

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, email, registration number..."
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
      >
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Filter className="h-3.5 w-3.5" />
          <span>Role:</span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All roles</option>
            <option value="STUDENT">Student</option>
            <option value="STAFF">Staff</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>Dept:</span>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All departments</option>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="EEE">EEE</option>
            <option value="IT">IT</option>
            <option value="MECH">MECH</option>
            <option value="CIVIL">CIVIL</option>
            <option value="AIDS">AIDS</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>Year:</span>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">All years</option>
            <option value="1">1st year</option>
            <option value="2">2nd year</option>
            <option value="3">3rd year</option>
            <option value="4">4th year</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>GitHub:</span>
          <select
            value={githubFilter}
            onChange={(e) => setGithubFilter(e.target.value as 'all' | 'linked' | 'unlinked')}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All</option>
            <option value="linked">Linked</option>
            <option value="unlinked">Not linked</option>
          </select>
        </div>
      </FilterToolbar>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
        {isLoading && <div className="p-6 text-center text-foreground/70">Loading users...</div>}
        {error && <div className="p-6 text-center text-red-500">{error}</div>}
        {!isLoading && !error && filteredUsers.length === 0 && (
          <div className="p-6 text-center text-foreground/60">
            No users found matching criteria.
          </div>
        )}

        {!isLoading && !error && filteredUsers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead className="bg-background/60">
                <tr>
                  <th
                    className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground cursor-pointer hover:bg-primary/10"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center gap-1">
                      Name
                      {sortBy === 'name' && <ArrowUpDown className="w-3 h-3" />}
                    </div>
                  </th>
                  <th
                    className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground cursor-pointer hover:bg-primary/10"
                    onClick={() => handleSort('email')}
                  >
                    <div className="flex items-center gap-1">
                      Email
                      {sortBy === 'email' && <ArrowUpDown className="w-3 h-3" />}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Role
                  </th>
                  <th
                    className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground cursor-pointer hover:bg-primary/10"
                    onClick={() => handleSort('reg_no')}
                  >
                    <div className="flex items-center gap-1">
                      Reg No
                      {sortBy === 'reg_no' && <ArrowUpDown className="w-3 h-3" />}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Dept/Year/Sec
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    LeetCode ID
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    GitHub
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-background/40">
                    <td className="flex items-center gap-2 px-4 py-3 font-medium">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-foreground/70">
                        <UserIcon className="w-4 h-4" />
                      </div>
                      {user.name || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-[12px]">{user.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[12px] font-semibold ${
                          user.role === 'STAFF' ? 'text-primary' : 'text-muted-foreground'
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[12px]">{user.reg_no || '-'}</td>
                    <td className="px-4 py-3 text-[12px]">
                      {user.department || '-'}/{user.year || '-'}/{user.section || '-'}
                    </td>
                    <td className="px-4 py-3 text-[12px]">{user.leetcodeId || '-'}</td>
                    <td className="px-4 py-3 text-[12px]">
                      {user.githubUrl ? (
                        <span className="inline-flex items-center gap-2">
                          <a
                            href={user.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            Linked
                          </a>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold  bg-primary/10 text-primary">
                            READY
                          </span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-muted-foreground">
                          MISSING
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 text-foreground/70">
                        <Link
                          href={`/admin/users/${user.id}`}
                          title="Edit User"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleDelete(user.id)}
                          title="Delete User"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
