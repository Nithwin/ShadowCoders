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
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-gray-500" />
          Timeline
        </h3>
      </div>
      <div className="p-5">
        <div className="relative border-l-2 border-gray-100 ml-2 space-y-6">
          <div className="relative pl-6">
            <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-white"></div>
            <p className="text-xs text-gray-400 uppercase font-semibold mb-0.5">Last Active</p>
            <p className="text-sm font-medium text-gray-900">{formatDate(user.updatedAt)}</p>
          </div>
          <div className="relative pl-6">
            <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-gray-300 ring-4 ring-white"></div>
            <p className="text-xs text-gray-400 uppercase font-semibold mb-0.5">Joined</p>
            <p className="text-sm font-medium text-gray-900">{formatDate(user.createdAt)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
