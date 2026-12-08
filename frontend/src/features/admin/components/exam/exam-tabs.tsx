'use client';

import { Layers3, ListChecks, Settings2, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Identifier of a manage-exam section tab. */
export type ExamManageTabId = 'settings' | 'sections' | 'questions' | 'assignments';

interface ExamTabsProps {
  /** Currently selected tab. */
  activeTab: ExamManageTabId;
  /** Called when a tab is selected. */
  onTabChange: (tab: ExamManageTabId) => void;
}

const TABS: Array<{
  id: ExamManageTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'settings', label: 'Settings', icon: Settings2 },
  { id: 'sections', label: 'Sections', icon: Layers3 },
  { id: 'questions', label: 'Questions', icon: ListChecks },
  { id: 'assignments', label: 'Assignments', icon: Users },
];

/**
 * Segmented tab bar for the manage-exam workspace.
 *
 * @param props - Component props.
 * @returns The manage-exam tab bar.
 */
export default function ExamTabs({ activeTab, onTabChange }: ExamTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Manage exam sections"
      className="flex gap-1 overflow-x-auto rounded-xl bg-muted/60 p-1"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-[12px] font-medium transition-colors',
              isActive
                ? 'bg-card text-primary shadow-[0_1px_2px_rgba(27,36,48,0.06)]'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
