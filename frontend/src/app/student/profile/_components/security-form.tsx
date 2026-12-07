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
    <div className="bg-secondary rounded-xl shadow-sm border border-red-100 overflow-hidden p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="w-5 h-5" />
        <div>
          <h2 className="text-lg font-bold text-foreground">Security</h2>
          <p className="text-sm text-muted-foreground">Update your password</p>
        </div>
      </div>

      <div className="space-y-6">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">Current Password</label>
          <input
            type="password"
            name="currentPassword"
            value={passwordData.currentPassword}
            onChange={onChange}
            className="w-full border border-border rounded-lg px-4 py-2.5 text-foreground focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-muted-foreground"
            placeholder="Required to authorize changes"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">New Password</label>
            <input
              type="password"
              name="newPassword"
              value={passwordData.newPassword}
              onChange={onChange}
              className="w-full border border-border rounded-lg px-4 py-2.5 text-foreground focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-muted-foreground"
              placeholder="Min. 8 characters"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Confirm Password</label>
            <input
              type="password"
              name="confirmPassword"
              value={passwordData.confirmPassword}
              onChange={onChange}
              className="w-full border border-border rounded-lg px-4 py-2.5 text-foreground focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all placeholder:text-muted-foreground"
              placeholder="Re-enter to confirm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
