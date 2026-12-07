'use client';

import { GraduationCap, Lock } from 'lucide-react';
import { type User } from '@/types';
import { type ProfileFormData } from './profile-types';

interface AcademicInfoCardProps {
  user: User;
  formData: ProfileFormData;
  isEditing: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Academic details card. The registration number is intentionally read-only
 * even in edit mode because it identifies the student's records.
 *
 * @param props - Component props.
 * @param props.user - Authenticated student.
 * @param props.formData - Draft academic values.
 * @param props.isEditing - Swaps labels for editable inputs.
 * @param props.onChange - Updates a draft field.
 * @returns The academic information card.
 */
export function AcademicInfoCard({ user, formData, isEditing, onChange }: AcademicInfoCardProps) {
  return (
    <div className="bg-secondary rounded-xl shadow-sm border border-border overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-muted/50 flex items-center justify-between">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-muted-foreground" />
          Academic Info
        </h3>
      </div>

      <div className="p-5 space-y-4">
        <div className="group">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            Registration Number
          </label>
          {isEditing ? (
            <div className="relative">
              <input
                name="reg_no"
                value={formData.reg_no}
                disabled
                className="w-full bg-muted border border-border rounded-md px-3 py-1.5 text-sm text-muted-foreground cursor-not-allowed"
              />
              <Lock className="w-3 h-3 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          ) : (
            <p className="text-foreground font-mono font-medium">{user.reg_no || 'Not set'}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="group">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Year
            </label>
            {isEditing ? (
              <input
                type="number"
                name="year"
                value={formData.year}
                onChange={onChange}
                className="w-full bg-muted border border-border rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              />
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-foreground">{user.year || '-'}</span>
                <span className="text-xs text-muted-foreground font-medium bg-muted px-1.5 py-0.5 rounded">
                  YEAR
                </span>
              </div>
            )}
          </div>
          <div className="group">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Section
            </label>
            {isEditing ? (
              <input
                name="section"
                value={formData.section}
                onChange={onChange}
                className="w-full bg-muted border border-border rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              />
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-foreground">{user.section || '-'}</span>
                <span className="text-xs text-muted-foreground font-medium bg-muted px-1.5 py-0.5 rounded">
                  SEC
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="group">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            Department
          </label>
          {isEditing ? (
            <input
              name="department"
              value={formData.department}
              onChange={onChange}
              className="w-full bg-muted border border-border rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
            />
          ) : (
            <p className="text-foreground font-medium">{user.department || 'Not set'}</p>
          )}
        </div>
      </div>
    </div>
  );
}
