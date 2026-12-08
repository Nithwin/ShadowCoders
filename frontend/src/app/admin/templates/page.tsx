'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  ChevronDown,
  ClipboardCopy,
  Filter,
  Globe,
  Lock,
  Plus,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { useDebouncedCallback } from 'use-debounce';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';

interface Template {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  creator: {
    id: string;
    name: string | null;
  };
}

type ScopeFilter = 'all' | 'mine' | 'public';
type SortValue = 'newest' | 'oldest' | 'title';

const SCOPES: Array<{ value: ScopeFilter; label: string }> = [
  { value: 'all', label: 'All templates' },
  { value: 'mine', label: 'My templates' },
  { value: 'public', label: 'Public templates' },
];

const SORTS: Array<{ value: SortValue; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title (A → Z)' },
];

/**
 * Browse and reuse exam structure templates with search, scope filters and
 * sorting.
 *
 * @returns The templates page.
 */
export default function TemplatesPage() {
  const router = useRouter();
  const { confirm } = useConfirmationDialog();
  const toast = useToastNotification();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [sort, setSort] = useState<SortValue>('newest');

  const debouncedSetSearch = useDebouncedCallback((value: string) => {
    setSearchQuery(value.trim());
  }, 400);

  const fetchTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('q', searchQuery);
      if (scope === 'public' || scope === 'all') params.append('isPublic', 'true');

      const response = await api.get(`/admin/templates?${params.toString()}`);
      const data: Template[] = response.data.templates ?? [];
      setTemplates(scope === 'public' ? data.filter((template) => template.isPublic) : data);
    } catch (err: unknown) {
      const requestError = err as { response?: { data?: { error?: { message?: string } } } };
      console.error(err);
      setError(requestError.response?.data?.error?.message || 'Could not load templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, scope]);

  const visibleTemplates = useMemo(() => {
    const sorted = [...templates];
    sorted.sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sort === 'oldest' ? aTime - bTime : bTime - aTime;
    });
    return sorted;
  }, [templates, sort]);

  const counts = useMemo(
    () => ({
      total: templates.length,
      public: templates.filter((template) => template.isPublic).length,
      private: templates.filter((template) => !template.isPublic).length,
    }),
    [templates],
  );

  /**
   * Confirms and deletes a template.
   *
   * @param template - Template to delete.
   */
  const handleDelete = async (template: Template) => {
    const confirmed = await confirm({
      title: 'Delete template',
      message: `Delete "${template.title}"? Exams already created from it are not affected.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/admin/templates/${template.id}`);
      toast.success('Template deleted.');
      fetchTemplates();
    } catch (err: unknown) {
      console.error(err);
      toast.error('Failed to delete template.');
    }
  };

  const hasFilters = Boolean(searchQuery) || scope !== 'all' || sort !== 'newest';

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setScope('all');
    setSort('newest');
  };

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Templates"
        description="Reuse proven exam structures to set up new exams in seconds."
        actions={
          <button
            type="button"
            onClick={fetchTemplates}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:opacity-50"
          >
            <RotateCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </button>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total templates', value: counts.total, active: scope === 'all' },
          { label: 'Public', value: counts.public, active: scope === 'public' },
          { label: 'Private', value: counts.private, active: scope === 'mine' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-border bg-card px-4 py-4">
            <span
              className={cn(
                'block text-[11px] font-semibold uppercase tracking-wider',
                metric.active ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {metric.label}
            </span>
            <span
              className={cn(
                'mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight',
                metric.active ? 'text-primary' : 'text-foreground',
              )}
            >
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] lg:flex-row lg:items-center">
        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchInput}
            placeholder="Search templates by title..."
            onChange={(event) => {
              setSearchInput(event.target.value);
              debouncedSetSearch(event.target.value);
            }}
            className="h-9 w-full rounded-lg border border-border bg-background/50 pl-9 pr-8 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:bg-card focus:outline-none"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Scope:</span>
            <div className="relative">
              <select
                value={scope}
                onChange={(event) => setScope(event.target.value as ScopeFilter)}
                aria-label="Filter templates by scope"
                className="h-9 appearance-none rounded-lg border border-border bg-background/50 pl-2.5 pr-7 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {SCOPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>Sort:</span>
            <div className="relative">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortValue)}
                aria-label="Sort templates"
                className="h-9 appearance-none rounded-lg border border-border bg-background/50 pl-2.5 pr-7 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasFilters}
            className="h-9 rounded-lg border border-border px-3 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-52 animate-pulse rounded-2xl bg-card" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-card p-10 text-center">
          <p className="text-[13px] font-medium text-destructive">{error}</p>
          <button
            type="button"
            onClick={fetchTemplates}
            className="mt-2 text-[12px] font-semibold text-primary hover:underline"
          >
            Try again
          </button>
        </div>
      ) : visibleTemplates.length === 0 ? (
        <div className="rounded-2xl bg-card">
          <EmptyState
            className="border-0 bg-transparent"
            icon={<ClipboardCopy className="h-5 w-5" />}
            title={hasFilters ? 'No templates match these filters' : 'No templates yet'}
            description={
              hasFilters
                ? 'Try a different scope or clear the search.'
                : 'Save an exam as a template from its manage page to reuse its structure later.'
            }
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-border px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-background"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push('/admin/exams')}
                  className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Browse exams
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTemplates.map((template) => (
            <article
              key={template.id}
              className="flex flex-col rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(27,36,48,0.08)]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ClipboardCopy className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px] font-semibold',
                    template.isPublic ? 'text-success' : 'text-muted-foreground',
                  )}
                >
                  {template.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  {template.isPublic ? 'Public' : 'Private'}
                </span>
              </div>

              <h3 className="mt-3 line-clamp-1 font-heading text-xl font-semibold text-foreground">
                {template.title}
              </h3>
              <p className="mt-1 line-clamp-2 flex-1 text-[12px] leading-relaxed text-muted-foreground">
                {template.description || 'No description provided for this template.'}
              </p>

              <div className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground/80">
                  {template.creator.name || 'Unknown'}
                </span>
                <span className="text-muted-foreground/50">•</span>
                <span>{format(new Date(template.createdAt), 'MMM d, yyyy')}</span>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/admin/exams/new?templateId=${template.id}`)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Use template
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(template)}
                  title="Delete template"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
