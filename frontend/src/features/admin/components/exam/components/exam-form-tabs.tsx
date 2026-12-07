'use client';

import { useState } from 'react';
import { FileText, Clock, Settings, Shield, CheckCircle2, AlertCircle } from 'lucide-react';

/** Identifier of an exam form tab. */
export type TabId = 'basic' | 'timing' | 'settings' | 'security';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const tabs: Tab[] = [
  {
    id: 'basic',
    label: 'Basic Info',
    icon: FileText,
    description: 'Exam title and description',
  },
  {
    id: 'timing',
    label: 'Schedule & Timing',
    icon: Clock,
    description: 'Dates, duration, and timing modes',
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
    description: 'Attempts and tab switch limits',
  },
];

interface ExamFormTabsProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  errors?: Partial<Record<TabId, boolean>>;
  completed?: Partial<Record<TabId, boolean>>;
  visitedTabs?: Set<TabId>;
}

/**
 * Step navigation for the exam form with per-tab error, completion and visited
 * indicators.
 *
 * @param props - Component props.
 * @param props.activeTab - Currently active tab.
 * @param props.onTabChange - Called when a tab is selected.
 * @param props.errors - Per-tab error flags.
 * @param props.completed - Per-tab completion flags.
 * @param props.visitedTabs - Tabs the user has already visited.
 * @returns The exam form tab navigation.
 */
export function ExamFormTabs({
  activeTab,
  onTabChange,
  errors = {},
  completed = {},
  visitedTabs = new Set(),
}: ExamFormTabsProps) {
  return (
    <div className="mb-8">
      {/* Tab Navigation */}
      <div className="border-b border-primary/10">
        <nav className="flex space-x-1 overflow-x-auto" aria-label="Exam form sections">
          {tabs.map((tab, index) => {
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
                className={`
                  group relative flex items-center gap-2 px-4 py-3 text-sm font-medium transition-all
                  border-b-2 whitespace-nowrap
                  ${
                    isActive
                      ? 'border-primary text-foreground bg-primary/5'
                      : 'border-transparent text-foreground/60 hover:text-foreground hover:bg-primary/5'
                  }
                `}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-foreground' : 'text-foreground/60 group-hover:text-foreground'}`}
                />
                <span>{tab.label}</span>

                {/* Status Indicators */}
                {hasError && (
                  <AlertCircle className="w-4 h-4 text-red-500" aria-label="Has errors" />
                )}
                {isCompleted && !isActive && !hasError && (
                  <CheckCircle2 className="w-4 h-4 text-green-500" aria-label="Completed" />
                )}
                {!isCompleted && isVisited && !isActive && !hasError && (
                  <div
                    className="w-2 h-2 rounded-full bg-amber-500"
                    aria-label="Visited"
                    title="Section visited"
                  />
                )}

                {/* Step Number */}
                <span
                  className={`
                  ml-1 text-xs px-1.5 py-0.5 rounded-full
                  ${isActive ? 'bg-primary text-secondary' : 'bg-primary/10 text-foreground/60'}
                `}
                >
                  {index + 1}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Description */}
      <div className="mt-4 px-1">
        <p className="text-sm text-foreground/70">
          {tabs.find((t) => t.id === activeTab)?.description}
        </p>
      </div>
    </div>
  );
}
