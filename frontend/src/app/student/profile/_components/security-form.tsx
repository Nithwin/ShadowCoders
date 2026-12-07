'use client';

import { Shield } from 'lucide-react';
import { type PasswordFormData } from './profile-types';

interface SecurityFormProps {
  passwordData: PasswordFormData;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Password change form shown while the profile is in edit mode. The current
 * password is required only when a new password is supplied.
 *
 * @param props - Component props.
 * @param props.passwordData - Current password fields.
 * @param props.onChange - Updates a password field.
 * @returns The security form.
 */
export function SecurityForm({ passwordData, onChange }: SecurityFormProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-red-100 overflow-hidden p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-red-50 text-red-600 rounded-lg">
          <Shield className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">Security</h2>
          <p className="text-sm text-gray-500">Update your password</p>
        </div>
      </div>

      <div className="space-y-6">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Current Password</label>
          <input
            type="password"
            name="currentPassword"
            value={passwordData.currentPassword}
            onChange={onChange}
            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-gray-400"
            placeholder="Required to authorize changes"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700">New Password</label>
            <input
              type="password"
              name="newPassword"
              value={passwordData.newPassword}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-gray-400"
              placeholder="Min. 8 characters"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-700">Confirm Password</label>
            <input
              type="password"
              name="confirmPassword"
              value={passwordData.confirmPassword}
              onChange={onChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-gray-400"
              placeholder="Re-enter to confirm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
