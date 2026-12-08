'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  Code2,
  Edit2,
  Link2,
  Hash,
  Loader2,
  Mail,
  Save,
  Shield,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '@/providers/auth-context';
import { useToast } from '@/providers/toast-context';
import { api } from '@/lib/api';
import { getAbsoluteImageUrl } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { FeedbackBanner } from '@/features/admin/components/exam/exam-feedback-banner';

/** Editable profile fields shown in the merged settings page. */
type ProfileForm = {
  name: string;
  reg_no: string;
  department: string;
  year: string;
  section: string;
  leetcodeId: string;
  githubUrl: string;
  pictureUrl: string;
};

/**
 * Profile panel rendered as the first tab of the admin Settings page.
 *
 * @returns The profile settings panel.
 */
export function ProfilePanel() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    name: '',
    reg_no: '',
    department: '',
    year: '',
    section: '',
    leetcodeId: '',
    githubUrl: '',
    pictureUrl: '',
  });
  const [password, setPassword] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      reg_no: user.reg_no || '',
      department: user.department || '',
      year: user.year ? String(user.year) : '',
      section: user.section || '',
      leetcodeId: user.leetcodeId || '',
      githubUrl: user.githubUrl || '',
      pictureUrl: user.pictureUrl || '',
    });
  }, [user]);

  if (!user) {
    return (
      <div className="flex items-center justify-center rounded-2xl bg-card py-16">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span className="ml-2 text-[13px] text-muted-foreground">Loading profile...</span>
      </div>
    );
  }

  /**
   * Updates one profile form field.
   *
   * @param field - Field to update.
   * @param value - New value.
   */
  const setField = (field: keyof ProfileForm, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  /**
   * Uploads a new avatar and updates the authenticated user.
   *
   * @param event - File input change event.
   */
  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const payload = new FormData();
      payload.append('picture', file);
      const { data } = await api.post('/me/picture', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setField('pictureUrl', data.pictureUrl);
      await updateUser({ pictureUrl: data.pictureUrl });
      showToast('Profile picture updated.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to upload picture.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  /**
   * Persists profile fields and an optional new password.
   */
  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      if (password.newPassword) {
        if (password.newPassword !== password.confirmPassword) {
          throw new Error('New passwords do not match.');
        }
        if (!password.currentPassword) {
          throw new Error('Enter your current password to change it.');
        }
        await api.post('/auth/change-password', {
          currentPassword: password.currentPassword,
          newPassword: password.newPassword,
        });
      }

      await updateUser({
        name: form.name || null,
        reg_no: form.reg_no || null,
        department: form.department || null,
        year: form.year ? Number(form.year) : null,
        section: form.section || null,
        leetcodeId: form.leetcodeId || null,
        githubUrl: form.githubUrl || null,
        pictureUrl: form.pictureUrl || null,
      });

      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setIsEditing(false);
      showToast('Profile updated successfully.', 'success');
    } catch (err: unknown) {
      const requestError = err as {
        response?: { data?: { message?: string; error?: { message?: string } } };
      };
      const message =
        requestError.response?.data?.error?.message ||
        requestError.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to update profile.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setForm({
      name: user.name || '',
      reg_no: user.reg_no || '',
      department: user.department || '',
      year: user.year ? String(user.year) : '',
      section: user.section || '',
      leetcodeId: user.leetcodeId || '',
      githubUrl: user.githubUrl || '',
      pictureUrl: user.pictureUrl || '',
    });
    setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setError(null);
    setIsEditing(false);
  };

  return (
    <div className="space-y-5">
      {error ? (
        <FeedbackBanner tone="error" title="Could not save profile">
          {error}
        </FeedbackBanner>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl bg-card p-6 text-center shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
          <div className="relative mx-auto h-28 w-28">
            {form.pictureUrl ? (
              <img
                src={getAbsoluteImageUrl(form.pictureUrl)}
                alt="Profile"
                className="h-28 w-28 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UserCircle className="h-14 w-14" />
              </div>
            )}
            {isEditing ? (
              <label className="absolute bottom-0 right-0 cursor-pointer rounded-full bg-primary p-2 text-primary-foreground">
                {isUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            ) : null}
          </div>

          <h2 className="mt-4 font-heading text-2xl font-semibold text-foreground">
            {form.name || 'No name'}
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{user.email}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Shield className="h-3.5 w-3.5" />
            {user.role.toLowerCase()}
          </span>

          <div className="mt-5 flex flex-col gap-2">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-[12px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save changes
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground hover:bg-muted/70"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-[12px] font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit profile
              </button>
            )}
          </div>
        </section>

        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
            <h3 className="mb-4 flex items-center gap-1.5 font-heading text-xl font-semibold">
              <UserCircle className="h-4 w-4 text-primary" />
              Personal information
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <ProfileField label="Full name" icon={UserCircle}>
                {isEditing ? (
                  <Input value={form.name} onChange={(e) => setField('name', e.target.value)} />
                ) : (
                  <p className="font-medium text-foreground">{user.name || 'Not set'}</p>
                )}
              </ProfileField>
              <ProfileField label="Registration number" icon={Hash}>
                {isEditing ? (
                  <Input value={form.reg_no} onChange={(e) => setField('reg_no', e.target.value)} />
                ) : (
                  <p className="font-medium text-foreground">{user.reg_no || 'Not set'}</p>
                )}
              </ProfileField>
              <ProfileField label="Department" icon={Building2}>
                {isEditing ? (
                  <Input
                    value={form.department}
                    onChange={(e) => setField('department', e.target.value)}
                  />
                ) : (
                  <p className="font-medium text-foreground">{user.department || 'Not set'}</p>
                )}
              </ProfileField>
              <ProfileField label="Year / section" icon={Calendar}>
                {isEditing ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min="1"
                      max="6"
                      value={form.year}
                      onChange={(e) => setField('year', e.target.value)}
                      placeholder="Year"
                    />
                    <Input
                      value={form.section}
                      onChange={(e) => setField('section', e.target.value)}
                      placeholder="Section"
                    />
                  </div>
                ) : (
                  <p className="font-medium text-foreground">
                    {user.year ? `Year ${user.year}` : 'Year not set'}
                    {user.section ? ` · Section ${user.section}` : ''}
                  </p>
                )}
              </ProfileField>
            </div>
          </section>

          <section className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
            <h3 className="mb-1 flex items-center gap-1.5 font-heading text-xl font-semibold">
              <Code2 className="h-4 w-4 text-primary" />
              Coding profiles
            </h3>
            <p className="mb-4 text-[11px] text-muted-foreground">
              Optional public profiles shown on your account.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <ProfileField label="LeetCode username" icon={Code2}>
                {isEditing ? (
                  <Input
                    value={form.leetcodeId}
                    onChange={(e) => setField('leetcodeId', e.target.value)}
                    placeholder="e.g. your-handle"
                  />
                ) : (
                  <p className="font-medium text-foreground">{user.leetcodeId || 'Not linked'}</p>
                )}
              </ProfileField>
              <ProfileField label="GitHub profile" icon={Link2}>
                {isEditing ? (
                  <Input
                    value={form.githubUrl}
                    onChange={(e) => setField('githubUrl', e.target.value)}
                    placeholder="https://github.com/username"
                  />
                ) : (
                  <p className="font-medium text-foreground">{user.githubUrl || 'Not linked'}</p>
                )}
              </ProfileField>
            </div>
          </section>

          <section className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
            <h3 className="mb-4 font-heading text-xl font-semibold">Account</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <ProfileField label="Email" icon={Mail}>
                <p className="font-medium text-foreground">{user.email}</p>
                <p className="text-[10px] text-muted-foreground">Email cannot be changed.</p>
              </ProfileField>
              <ProfileField label="Member since" icon={Calendar}>
                <p className="font-medium text-foreground">
                  {new Date(user.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </ProfileField>
            </div>
          </section>

          {isEditing ? (
            <section className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
              <h3 className="mb-1 flex items-center gap-1.5 font-heading text-xl font-semibold">
                <Shield className="h-4 w-4 text-primary" />
                Change password
              </h3>
              <p className="mb-4 text-[11px] text-muted-foreground">
                Leave these fields empty to keep your current password.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                    Current password
                  </label>
                  <Input
                    type="password"
                    value={password.currentPassword}
                    onChange={(e) => setPassword({ ...password, currentPassword: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                    New password
                  </label>
                  <Input
                    type="password"
                    value={password.newPassword}
                    onChange={(e) => setPassword({ ...password, newPassword: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                    Confirm password
                  </label>
                  <Input
                    type="password"
                    value={password.confirmPassword}
                    onChange={(e) => setPassword({ ...password, confirmPassword: e.target.value })}
                  />
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface ProfileFieldProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}

/**
 * Labelled profile field row with a small icon.
 *
 * @param props - Component props.
 * @returns The profile field.
 */
function ProfileField({ label, icon: Icon, children }: ProfileFieldProps) {
  return (
    <div className="rounded-xl bg-muted/40 p-3">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <div className="text-[13px] text-foreground">{children}</div>
    </div>
  );
}
