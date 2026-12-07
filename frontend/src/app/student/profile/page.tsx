'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/providers/auth-context';
import { Loader2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/providers/toast-context';
import ActivityHeatmap from '@/features/profile/components/activity-heatmap';
import { ProfileHeaderCard } from './_components/profile-header-card';
import { AcademicInfoCard } from './_components/academic-info-card';
import { ActivityTimelineCard } from './_components/activity-timeline-card';
import { ProfileStatsCards } from './_components/profile-stats-cards';
import { PersonalDataForm } from './_components/personal-data-form';
import { SecurityForm } from './_components/security-form';
import {
  type PasswordFormData,
  type ProfileFormData,
  type ProfileStats,
} from './_components/profile-types';

/**
 * Student profile page. Coordinates the editable profile draft, avatar upload,
 * optional password change, and the read-only points/activity stats.
 *
 * @returns The student profile page.
 */
export default function StudentProfilePage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [points, setPoints] = useState<number>(0);
  const [activityData, setActivityData] = useState<Array<{ date: string; count: number }>>([]);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(true);
  const [formData, setFormData] = useState<ProfileFormData>({
    name: user?.name || '',
    reg_no: user?.reg_no || '',
    year: user?.year?.toString() || '',
    department: user?.department || '',
    section: user?.section || '',
    pictureUrl: user?.pictureUrl || '',
    leetcodeId: user?.leetcodeId || '',
    githubUrl: user?.githubUrl || '',
  });
  const [passwordData, setPasswordData] = useState<PasswordFormData>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        reg_no: user.reg_no || '',
        year: user.year?.toString() || '',
        department: user.department || '',
        section: user.section || '',
        pictureUrl: user.pictureUrl || '',
        leetcodeId: user.leetcodeId || '',
        githubUrl: user.githubUrl || '',
      });
    }
  }, [user]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [pointsRes, activityRes, statsRes] = await Promise.all([
          api.get<{ points: number }>('/student/points'),
          api.get<Array<{ date: string; count: number }>>('/student/activity'),
          api.get<ProfileStats>('/student/stats'),
        ]);
        setPoints(pointsRes.data.points);
        setActivityData(activityRes.data);
        setStats(statsRes.data);
      } catch (err) {
        console.error('Error fetching profile data:', err);
      } finally {
        setIsLoadingActivity(false);
      }
    };
    fetchData();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name in passwordData) {
      setPasswordData((prev) => ({ ...prev, [name]: value }));
    } else {
      let newValue = value;
      // Accept a pasted LeetCode profile URL and keep only the username.
      if (name === 'leetcodeId' && value.includes('leetcode.com')) {
        try {
          const cleanUrl = value.replace(/\/$/, '');
          const parts = cleanUrl.split('/');
          const lastPart = parts[parts.length - 1];
          if (lastPart && lastPart !== 'u' && lastPart !== 'leetcode.com') {
            newValue = lastPart;
          }
        } catch (e) {}
      }
      // Normalize any GitHub URL to the profile root.
      if (name === 'githubUrl' && value.includes('github.com')) {
        try {
          const normalized = value.startsWith('http') ? value : `https://${value}`;
          const url = new URL(normalized);
          const segments = url.pathname.split('/').filter(Boolean);
          if (segments.length > 0) {
            newValue = `https://github.com/${segments[0]}`;
          }
        } catch {
          // Keep malformed input as typed so the user can correct it.
        }
      }
      setFormData((prev) => ({ ...prev, [name]: newValue }));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        showToast('Image size should be less than 5MB', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev) => ({ ...prev, pictureUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);

      const formData = new FormData();
      formData.append('picture', file);

      try {
        setIsLoading(true);
        const { data } = await api.post('/me/picture', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        // Cache-bust the URL so the new avatar replaces the old one immediately.
        const timestamp = new Date().getTime();
        const newPictureUrl = `${data.pictureUrl}?t=${timestamp}`;
        setFormData((prev) => ({ ...prev, pictureUrl: newPictureUrl }));
        await updateUser({ pictureUrl: newPictureUrl });
        showToast('Profile picture updated!', 'success');
      } catch (err: any) {
        console.error('Upload failed:', err);
        showToast('Failed to upload picture', 'error');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await updateUser({
        name: formData.name || null,
        reg_no: formData.reg_no || null,
        year: formData.year ? parseInt(formData.year) : null,
        department: formData.department || null,
        section: formData.section || null,
        pictureUrl: formData.pictureUrl || null,
        leetcodeId: formData.leetcodeId || null,
        githubUrl: formData.githubUrl || null,
      });

      if (passwordData.newPassword) {
        if (passwordData.newPassword !== passwordData.confirmPassword) {
          throw new Error("New passwords don't match");
        }
        if (!passwordData.currentPassword) {
          throw new Error('Current password is required to set a new one');
        }
        await api.post('/auth/change-password', {
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        });
      }

      setIsEditing(false);
      showToast('Profile updated successfully', 'success');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update profile';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: user?.name || '',
      reg_no: user?.reg_no || '',
      year: user?.year?.toString() || '',
      department: user?.department || '',
      section: user?.section || '',
      pictureUrl: user?.pictureUrl || '',
      leetcodeId: user?.leetcodeId || '',
      githubUrl: user?.githubUrl || '',
    });
    setIsEditing(false);
    setError(null);
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <Loader2 className="w-8 h-8 animate-spin text-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted text-foreground font-sans pb-12">
      <div className="h-56 relative overflow-hidden bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-900">
        <div className="absolute inset-0 bg-[url('/patterns/grid.svg')] opacity-20"></div>
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-secondary opacity-[0.03] rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-cyan-400 opacity-[0.1] rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-24 relative z-10">
        <ProfileHeaderCard
          user={user}
          points={points}
          formData={formData}
          isEditing={isEditing}
          isLoading={isLoading}
          onStartEditing={() => setIsEditing(true)}
          onSave={handleSave}
          onCancel={handleCancel}
          onFileChange={handleFileChange}
        />

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-sm font-medium">
            <X className="w-4 h-4" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="space-y-6">
            <AcademicInfoCard
              user={user}
              formData={formData}
              isEditing={isEditing}
              onChange={handleInputChange}
            />
            <ActivityTimelineCard user={user} />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <ProfileStatsCards stats={stats} />

            {!isLoadingActivity && <ActivityHeatmap data={activityData} />}

            <PersonalDataForm
              user={user}
              formData={formData}
              isEditing={isEditing}
              onChange={handleInputChange}
              onStartEditing={() => setIsEditing(true)}
            />

            {isEditing && <SecurityForm passwordData={passwordData} onChange={handleInputChange} />}
          </div>
        </div>
      </div>
    </div>
  );
}
