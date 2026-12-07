'use client';

import { CheckCircle2, Code, ExternalLink, Lock, User as UserIcon } from 'lucide-react';
import { type User } from '@/types';
import { type ProfileFormData } from './profile-types';

interface PersonalDataFormProps {
  user: User;
  formData: ProfileFormData;
  isEditing: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onStartEditing: () => void;
}

/**
 * Personal information card with the read-only email and the LeetCode/GitHub
 * integrations. Linked accounts link out to their public profiles.
 *
 * @param props - Component props.
 * @param props.user - Authenticated student.
 * @param props.formData - Draft personal values.
 * @param props.isEditing - Swaps labels for editable inputs.
 * @param props.onChange - Updates a draft field.
 * @param props.onStartEditing - Enters edit mode from a "Connect Now" action.
 * @returns The personal data form.
 */
export function PersonalDataForm({
  user,
  formData,
  isEditing,
  onChange,
  onStartEditing,
}: PersonalDataFormProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
          <UserIcon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">Personal Data</h2>
          <p className="text-sm text-gray-500">Manage your personal information</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Full Legal Name</label>
          {isEditing ? (
            <input
              name="name"
              value={formData.name}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-400"
            />
          ) : (
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
              <p className="text-gray-900">{user.name}</p>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Email Address</label>
          <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-between">
            <p className="text-gray-900">{user.email}</p>
            <Lock className="w-4 h-4 text-gray-400" />
          </div>
        </div>

        <div className="md:col-span-2 pt-2">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Code className="w-4 h-4 text-gray-500" />
              LeetCode Integration
            </label>
            <span className="text-xs text-gray-400 font-normal">Sync your coding stats</span>
          </div>

          {isEditing ? (
            <input
              name="leetcodeId"
              value={formData.leetcodeId}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-400"
              placeholder="e.g. https://leetcode.com/u/username"
            />
          ) : (
            <div className="p-4 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors bg-white group hover:shadow-sm">
              {user.leetcodeId ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-yellow-50 flex items-center justify-center">
                      <Code className="w-5 h-5 text-yellow-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{user.leetcodeId}</p>
                      <a
                        href={`https://leetcode.com/${user.leetcodeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                      >
                        View Profile <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-semibold border border-green-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-sm">No LeetCode account linked</span>
                  <button
                    onClick={onStartEditing}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Connect Now
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="md:col-span-2 pt-2">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Code className="w-4 h-4 text-gray-500" />
              GitHub Integration
            </label>
            <span className="text-xs text-gray-400 font-normal">Link your GitHub profile</span>
          </div>

          {isEditing ? (
            <input
              name="githubUrl"
              value={formData.githubUrl}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-400"
              placeholder="e.g. https://github.com/username"
            />
          ) : (
            <div className="p-4 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors bg-white group hover:shadow-sm">
              {user.githubUrl ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                      <Code className="w-5 h-5 text-slate-700" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {user.githubUrl.replace('https://github.com/', '')}
                      </p>
                      <a
                        href={user.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                      >
                        View Profile <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-semibold border border-green-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-sm">No GitHub profile linked</span>
                  <button
                    onClick={onStartEditing}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Connect Now
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
