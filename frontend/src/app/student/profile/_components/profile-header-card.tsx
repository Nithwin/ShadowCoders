'use client';

import {
  Briefcase,
  Camera,
  CheckCircle2,
  Coins,
  Edit2,
  Loader2,
  MapPin,
  Save,
  Shield,
  UserCircle,
  X,
} from 'lucide-react';
import { type User } from '@/types';
import { getAbsoluteImageUrl } from '@/lib/utils';
import { type ProfileFormData } from './profile-types';

interface ProfileHeaderCardProps {
  user: User;
  points: number;
  formData: ProfileFormData;
  isEditing: boolean;
  isLoading: boolean;
  onStartEditing: () => void;
  onSave: () => void;
  onCancel: () => void;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Identity banner for the profile page: avatar upload, name and role, points,
 * and the edit/save controls.
 *
 * @param props - Component props.
 * @param props.user - Authenticated student.
 * @param props.points - Current reward-points balance.
 * @param props.formData - Draft profile values, including the preview picture.
 * @param props.isEditing - Swaps the identity actions for save/cancel.
 * @param props.isLoading - Disables save/cancel while a request is running.
 * @param props.onStartEditing - Enters edit mode.
 * @param props.onSave - Persists the draft profile.
 * @param props.onCancel - Discards the draft profile.
 * @param props.onFileChange - Uploads a new avatar.
 * @returns The profile header card.
 */
export function ProfileHeaderCard({
  user,
  points,
  formData,
  isEditing,
  isLoading,
  onStartEditing,
  onSave,
  onCancel,
  onFileChange,
}: ProfileHeaderCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 sm:p-8 mb-8">
      <div className="flex flex-col md:flex-row items-center md:items-end gap-8">
        <div className="relative group">
          <div className="w-32 h-32 sm:w-44 sm:h-44 rounded-full border-[6px] border-white shadow-xl bg-gray-100 overflow-hidden relative">
            {formData.pictureUrl ? (
              <img
                src={getAbsoluteImageUrl(formData.pictureUrl)}
                alt={user.name || 'Profile'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  target.nextElementSibling?.classList.remove('hidden');
                }}
              />
            ) : null}
            <div
              className={`w-full h-full flex items-center justify-center bg-gray-100 ${formData.pictureUrl ? 'hidden' : 'flex'}`}
            >
              <UserCircle className="w-24 h-24 text-gray-300" />
            </div>

            {isEditing && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                <Camera className="w-8 h-8 text-white" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={onFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 text-center md:text-left pb-4 space-y-3">
          <div className="space-y-1">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight flex items-center justify-center md:justify-start gap-3">
              {user.name}
              {user.role === 'STUDENT' && (
                <CheckCircle2 className="w-6 h-6 text-blue-600 fill-blue-50" />
              )}
            </h1>
            <p className="text-lg text-gray-500 font-medium">{user.reg_no || 'Student'}</p>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-gray-600">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 border border-gray-200 font-medium text-gray-700">
              <Shield className="w-3.5 h-3.5 text-gray-500" />
              {user.role}
            </span>
            <div className="h-4 w-px bg-gray-300 hidden md:block"></div>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-100 border border-yellow-200 font-medium text-yellow-700">
              <Coins className="w-3.5 h-3.5 text-yellow-600" />
              {points} Points
            </span>
            <div className="h-4 w-px bg-gray-300 hidden md:block"></div>
            <span className="flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-gray-400" />
              <span className="font-medium">{user.department || 'Department N/A'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-gray-400" />
              <span>{user.section ? `Section ${user.section}` : 'Section N/A'}</span>
            </span>
          </div>
        </div>

        <div className="pb-4">
          {!isEditing ? (
            <button
              onClick={onStartEditing}
              className="flex items-center gap-2 px-6 py-2.5 bg-gray-900 hover:bg-black text-white text-sm font-semibold rounded-lg shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0"
            >
              <Edit2 className="w-4 h-4" />
              Edit Profile
            </button>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={onSave}
                disabled={isLoading}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-md transition-all hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save
              </button>
              <button
                onClick={onCancel}
                disabled={isLoading}
                className="flex items-center gap-2 px-6 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 text-sm font-semibold rounded-lg shadow-sm transition-all"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
