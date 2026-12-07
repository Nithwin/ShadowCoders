'use client';

import { Clock } from 'lucide-react';
import { type User } from '@/types';

interface ActivityTimelineCardProps {
  user: User;
}

/**
 * Compact joined/last-active timeline derived from the user record.
 *
 * @param props - Component props.
 * @param props.user - Authenticated student; timestamps come from this record.
 * @returns The activity timeline card.
 */
export function ActivityTimelineCard({ user }: ActivityTimelineCardProps) {
  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  return (
    <div className="bg-secondary rounded-xl shadow-sm border border-border overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-muted/50">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          Timeline
        </h3>
      </div>
      <div className="p-5">
        <div className="relative border-l-2 border-border ml-2 space-y-6">
          <div className="relative pl-6">
            <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-white"></div>
            <p className="text-xs text-muted-foreground uppercase font-semibold mb-0.5">
              Last Active
            </p>
            <p className="text-sm font-medium text-foreground">{formatDate(user.updatedAt)}</p>
          </div>
          <div className="relative pl-6">
            <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-border ring-4 ring-white"></div>
            <p className="text-xs text-muted-foreground uppercase font-semibold mb-0.5">Joined</p>
            <p className="text-sm font-medium text-foreground">{formatDate(user.createdAt)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
