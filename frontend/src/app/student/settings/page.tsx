'use client';

import { useEffect, useState } from 'react';
import { Bell, Loader2, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/providers/toast-context';
import { PageHeader } from '@/components/ui/page-header';
import { Toggle } from '@/components/ui/toggle';
import { ProfilePanel } from '@/features/admin/components/settings/profile-panel';

/**
 * Student settings page. Combines profile editing and notification preferences
 * into one continuous page.
 *
 * @returns The student settings page.
 */
export default function StudentSettingsPage() {
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  const [settings, setSettings] = useState({
    emailNotifications: true,
    pushNotifications: true,
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get('/settings');
        if (data && Object.keys(data).length > 0) {
          setSettings((previous) => ({
            ...previous,
            ...(data.emailNotifications !== undefined && {
              emailNotifications: data.emailNotifications,
            }),
            ...(data.pushNotifications !== undefined && {
              pushNotifications: data.pushNotifications,
            }),
          }));
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error);
      }
    };
    fetchSettings();
  }, []);

  /**
   * Persists notification preferences.
   */
  const handleSave = async () => {
    setIsLoading(true);
    try {
      await api.put('/settings', settings);
      showToast('Notification preferences saved.', 'success');
    } catch (error) {
      console.error('Failed to save settings:', error);
      showToast('Failed to save settings.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Settings"
        description="Manage your profile, coding handles, and notification preferences."
      />

      <ProfilePanel />

      <section className="rounded-2xl bg-card p-5 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-1.5 font-heading text-xl font-semibold text-foreground">
              <Bell className="h-4 w-4 text-primary" />
              Notifications
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Choose how you want to hear about exams, results, and reports.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={isLoading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {isLoading ? 'Saving...' : 'Save notifications'}
          </button>
        </div>

        <div className="divide-y divide-border">
          <div className="flex items-start justify-between gap-4 py-3">
            <div>
              <p className="text-[13px] font-medium text-foreground">Email notifications</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Receive updates about exams and results by email.
              </p>
            </div>
            <Toggle
              checked={settings.emailNotifications}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, emailNotifications: checked })
              }
              label="Email notifications"
            />
          </div>
          <div className="flex items-start justify-between gap-4 py-3">
            <div>
              <p className="text-[13px] font-medium text-foreground">Push notifications</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Receive real-time alerts in the browser.
              </p>
            </div>
            <Toggle
              checked={settings.pushNotifications}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, pushNotifications: checked })
              }
              label="Push notifications"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
