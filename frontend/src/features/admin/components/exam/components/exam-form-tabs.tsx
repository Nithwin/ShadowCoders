'use client';

import { AlertCircle, CheckCircle2, Clock, FileText, Settings, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Identifier of an exam form tab. */
export type TabId = 'basic' | 'timing' | 'settings' | 'security';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const TABS: Tab[] = [
  {
    id: 'basic',
    label: 'Basic info',
    icon: FileText,
    description: 'Title and description',
  },
  {
    id: 'timing',
    label: 'Schedule & timing',
    icon: Clock,
    description: 'Dates, duration, and timing mode',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    description: 'Languages, randomization, and marking',
  },
  {
    id: 'security',
    label: 'Security',
    icon: Shield,
    description: 'Attempts and tab-switch limits',
  },
];

interface ExamFormTabsProps {
  /** Currently active form step. */
  activeTab: TabId;
  /** Called when a step is selected. */
  onTabChange: (tab: TabId) => void;
  /** Per-step error flags. */
  errors?: Partial<Record<TabId, boolean>>;
  /** Per-step completion flags. */
  completed?: Partial<Record<TabId, boolean>>;
  /** Steps the user has visited. */
  visitedTabs?: Set<TabId>;
}

/**
 * Vertical step navigation for the exam settings form. Each item shows its
 * completion or error state so the whole form is scannable at a glance.
 *
 * @param props - Component props.
 * @returns The exam form step navigation.
 */
export function ExamFormTabs({
  activeTab,
  onTabChange,
  errors = {},
  completed = {},
  visitedTabs = new Set(),
}: ExamFormTabsProps) {
  return (
    <aside aria-label="Exam form sections" className="rounded-xl bg-muted/40 p-2">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col">
        {TABS.map((tab, index) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const hasError = errors[tab.id];
          const isCompleted = completed[tab.id];
          const isVisited = visitedTabs.has(tab.id);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'flex min-w-[150px] flex-1 items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors lg:min-w-0 lg:flex-none',
                isActive ? 'bg-card text-primary' : 'text-muted-foreground hover:bg-card/60',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {index + 1}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'flex items-center gap-1.5 text-[12px] font-medium',
                    isActive ? 'text-primary' : 'text-foreground',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {tab.label}
                </span>
                <span className="mt-0.5 hidden text-[11px] leading-snug text-muted-foreground lg:block">
                  {tab.description}
                </span>
              </span>

              {hasError ? (
                <AlertCircle className="mt-1 h-3.5 w-3.5 shrink-0 text-destructive" />
              ) : isCompleted ? (
                <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-success" />
              ) : isVisited ? (
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
              ) : null}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
