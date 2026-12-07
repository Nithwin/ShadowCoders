'use client';

import { Clock, Loader2, Trophy, Users } from 'lucide-react';

interface LeaderboardToggleProps {
  showLeaderboard: boolean;
  onToggle: () => void;
}

/**
 * Collapsible header for the exam leaderboard.
 *
 * @param props - Component props.
 * @param props.showLeaderboard - Whether the panel is currently expanded.
 * @param props.onToggle - Flips the expanded state.
 * @returns The leaderboard toggle button.
 */
export function LeaderboardToggle({ showLeaderboard, onToggle }: LeaderboardToggleProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-5 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Trophy className="w-6 h-6 text-gray-600" />
          <div className="text-left">
            <div className="font-semibold text-gray-900">Leaderboard</div>
            <div className="text-sm text-gray-600">See rankings</div>
          </div>
        </div>
        <Users
          className={`w-5 h-5 text-gray-400 transition-transform ${showLeaderboard ? 'rotate-180' : ''}`}
        />
      </button>
    </div>
  );
}

interface LeaderboardEntry {
  rank: number;
  studentId: string;
  studentName?: string;
  studentEmail?: string;
  studentRegNo?: string;
  score: number;
  maxScore: number;
  timeSpentSec: number;
  isCurrentStudent?: boolean;
}

interface LeaderboardData {
  leaderboard: LeaderboardEntry[];
  currentStudentRank?: number;
  totalParticipants: number;
}

interface LeaderboardPanelProps {
  leaderboard: LeaderboardData;
  isLoading: boolean;
}

/**
 * Ranked list for an exam, highlighting the current student and medal winners.
 *
 * @param props - Component props.
 * @param props.leaderboard - Ranking payload from the leaderboard endpoint.
 * @param props.isLoading - Shows a spinner while rankings are fetched.
 * @returns The leaderboard panel.
 */
export function LeaderboardPanel({ leaderboard, isLoading }: LeaderboardPanelProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-gray-600" />
          Leaderboard
        </h2>
        {leaderboard.currentStudentRank && (
          <div className="text-sm text-gray-600">
            Your Rank: <span className="font-bold">#{leaderboard.currentStudentRank}</span> of{' '}
            {leaderboard.totalParticipants}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      ) : leaderboard.leaderboard.length === 0 ? (
        <div className="text-center py-8 text-gray-500">No rankings available yet.</div>
      ) : (
        <div className="space-y-2">
          {leaderboard.leaderboard.map((entry) => {
            const isTopThree = entry.rank <= 3;
            const rankEmoji =
              entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : '';

            return (
              <div
                key={entry.studentId}
                className={`p-4 rounded-lg border transition-colors ${
                  entry.isCurrentStudent
                    ? 'bg-blue-50 border-blue-200'
                    : isTopThree
                      ? 'bg-gray-50 border-gray-200'
                      : 'bg-white border-gray-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${
                        entry.rank === 1
                          ? 'bg-yellow-100 text-yellow-700'
                          : entry.rank === 2
                            ? 'bg-gray-200 text-gray-700'
                            : entry.rank === 3
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {rankEmoji || entry.rank}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 truncate flex items-center gap-2">
                        {entry.studentName || entry.studentEmail}
                        {entry.isCurrentStudent && (
                          <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded-full">
                            You
                          </span>
                        )}
                      </div>
                      {entry.studentRegNo && (
                        <div className="text-sm text-gray-500">{entry.studentRegNo}</div>
                      )}
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className="font-bold text-gray-900">
                      {entry.score.toFixed(2)} / {entry.maxScore.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {Math.floor(entry.timeSpentSec / 60)}m {entry.timeSpentSec % 60}s
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
