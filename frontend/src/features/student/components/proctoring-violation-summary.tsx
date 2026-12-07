'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Eye, User, AlertTriangle, CheckCircle, Activity } from 'lucide-react';

interface ProctoringStats {
  totalEyeViolations: number;
  totalHeadViolations: number;
  totalViolations: number;
  eventCounts: Record<string, number>;
  events: Array<{
    id: string;
    eventType: string;
    severity: string;
    description: string | null;
    timestamp: string;
  }>;
}

interface ProctoringViolationSummaryProps {
  attemptId: string;
  onClose?: () => void;
}

/**
 * Fetches and renders the eye/head tracking violations recorded for an attempt.
 * It distinguishes session expiry from missing data so the student sees an
 * actionable message instead of a generic error.
 *
 * @param props - Component props.
 * @param props.attemptId - Attempt whose proctoring stats are loaded.
 * @param props.onClose - Optional dismiss handler; shows a close control when provided.
 * @returns The proctoring summary card.
 */
export function ProctoringViolationSummary({
  attemptId,
  onClose,
}: ProctoringViolationSummaryProps) {
  const [stats, setStats] = useState<ProctoringStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, [attemptId]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/proctoring/stats/${attemptId}`);
      setStats(response.data.data);
      setError(null);
    } catch (err: any) {
      console.error('Failed to fetch proctoring stats:', err);
      if (err.response?.status === 401) {
        setError('Your session has expired. Please refresh the page to view proctoring data.');
      } else if (err.response?.status === 404) {
        setError('No proctoring data available for this attempt.');
      } else {
        setError(err.response?.data?.message || 'Failed to load proctoring data');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-secondary rounded-xl border border-border shadow-sm p-6">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
        <p className="text-red-700 text-sm">{error || 'No proctoring data available'}</p>
        <div className="flex gap-2">
          <button
            onClick={fetchStats}
            className="px-4 py-2 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 transition"
          >
            Retry
          </button>
          {error?.includes('session') && (
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-muted0 text-white rounded text-sm hover:bg-gray-600 transition"
            >
              Refresh Page
            </button>
          )}
        </div>
      </div>
    );
  }

  const isClean = stats.totalViolations === 0;

  return (
    <div className="bg-secondary rounded-xl border border-border shadow-sm p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Proctoring Summary
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Eye and head tracking results from your exam attempt
          </p>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-muted-foreground hover:text-muted-foreground">
            ✕
          </button>
        )}
      </div>

      <div
        className={`rounded-lg p-4 ${
          isClean
            ? 'bg-primary/10 border border-primary/20'
            : 'bg-yellow-50 border border-yellow-200'
        }`}
      >
        <div className="flex items-center gap-3">
          {isClean ? (
            <CheckCircle className="w-8 h-8 text-primary" />
          ) : (
            <AlertTriangle className="w-8 h-8 text-yellow-600" />
          )}
          <div>
            <h4 className={`font-semibold ${isClean ? 'text-primary' : 'text-yellow-900'}`}>
              {isClean
                ? 'No Violations Detected'
                : `${stats.totalViolations} Violation${stats.totalViolations === 1 ? '' : 's'} Detected`}
            </h4>
            <p className={`text-sm ${isClean ? 'text-primary' : 'text-yellow-700'}`}>
              {isClean
                ? 'You maintained proper exam conduct throughout the test'
                : 'Some suspicious activities were detected during your exam'}
            </p>
          </div>
        </div>
      </div>

      {!isClean && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="w-5 h-5 text-blue-600" />
              <h4 className="font-medium text-foreground">Eye Tracking</h4>
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.totalEyeViolations}</p>
            <p className="text-xs text-muted-foreground mt-1">Looking away or eyes closed</p>
          </div>

          <div className="bg-muted rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <User className="w-5 h-5 text-purple-600" />
              <h4 className="font-medium text-foreground">Head Position</h4>
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.totalHeadViolations}</p>
            <p className="text-xs text-muted-foreground mt-1">Head turned or face not detected</p>
          </div>
        </div>
      )}

      {!isClean && Object.keys(stats.eventCounts).length > 0 && (
        <div>
          <h4 className="font-medium text-foreground mb-3">Violation Types</h4>
          <div className="space-y-2">
            {Object.entries(stats.eventCounts).map(([eventType, count]) => (
              <div key={eventType} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {eventType
                    .replace(/_/g, ' ')
                    .toLowerCase()
                    .replace(/\b\w/g, (l) => l.toUpperCase())}
                </span>
                <span className="font-semibold text-foreground">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isClean && stats.events.length > 0 && (
        <div>
          <h4 className="font-medium text-foreground mb-3">Recent Events</h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {stats.events.slice(0, 5).map((event) => (
              <div key={event.id} className="flex items-start gap-3 text-sm p-2 rounded bg-muted">
                <div
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    event.severity === 'critical'
                      ? 'bg-red-500'
                      : event.severity === 'high'
                        ? 'bg-orange-500'
                        : event.severity === 'medium'
                          ? 'bg-yellow-500'
                          : 'bg-blue-500'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-foreground font-medium">
                    {event.eventType
                      .replace(/_/g, ' ')
                      .toLowerCase()
                      .replace(/\b\w/g, (l) => l.toUpperCase())}
                  </p>
                  {event.description && (
                    <p className="text-muted-foreground text-xs mt-0.5">{event.description}</p>
                  )}
                  <p className="text-muted-foreground text-xs mt-1">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-xs text-muted-foreground border-t border-border pt-4">
        <p>
          This data is recorded for academic integrity purposes. If you believe there's an error,
          please contact your instructor.
        </p>
      </div>
    </div>
  );
}
