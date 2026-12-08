'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Settings,
  Shield,
  Bell,
  Palette,
  Save,
  Moon,
  Sun,
  Monitor,
  Loader2,
  UserCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/theme-context';
import { useToast } from '@/providers/toast-context';
import { PageHeader } from '@/components/ui/page-header';
import { Toggle } from '@/components/ui/toggle';
import { ProfilePanel } from '@/features/admin/components/settings/profile-panel';

/**
 * Staff settings page for appearance, exam defaults, security and notification
 * preferences.
 *
 * @returns The settings page.
 */
export default function SettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState('profile');
  const [isLoading, setIsLoading] = useState(false);
  const { setTheme: setAppTheme } = useTheme();
  const { showToast } = useToast();

  useEffect(() => {
    const tab = searchParams?.get('tab');
    if (tab === 'profile' || tab === 'general' || tab === 'security' || tab === 'notifications') {
      setActiveTab(tab);
    }
  }, [searchParams]);

  /**
   * Switches settings tabs and records the choice in the URL.
   *
   * @param tab - Settings tab id.
   */
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const nextParams = new URLSearchParams(searchParams?.toString());
    nextParams.set('tab', tab);
    router.replace(`/admin/settings?${nextParams.toString()}`, { scroll: false });
  };

  const [settings, setSettings] = useState({
    theme: 'system',
    compactMode: false,
    emailNotifications: true,
    pushNotifications: true,
    examDefaults: {
      duration: 60,
      passingScore: 40,
    },
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get('/settings');
        if (data && Object.keys(data).length > 0) {
          setSettings((prev) => ({ ...prev, ...data }));
          if (data.theme) {
            setAppTheme(data.theme);
          }
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error);
      }
    };
    fetchSettings();
  }, [setAppTheme]);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await api.put('/settings', settings);
      setAppTheme(settings.theme as any);
      showToast('Settings saved successfully!', 'success');
    } catch (error) {
      console.error('Failed to save settings:', error);
      showToast('Failed to save settings', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: UserCircle },
    { id: 'general', label: 'General', icon: Palette },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Settings"
        description="Manage your preferences and application configuration."
        actions={
          activeTab === 'profile' ? null : (
            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Save changes'}
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <div className="rounded-2xl bg-card p-2 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
            <nav className="flex flex-col gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3">
          <div className="min-h-[500px] rounded-2xl bg-card p-6 shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
            {activeTab === 'profile' ? <ProfilePanel /> : null}

            {/* General Settings */}
            {activeTab === 'general' && (
              <div className="space-y-8 animate-in fade-in duration-300">
                <div>
                  <h2 className="font-heading text-xl font-semibold mb-5 flex items-center gap-2">
                    <Palette className="w-6 h-6 text-primary" />
                    Appearance
                  </h2>

                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/40">
                      <div>
                        <h3 className="font-semibold">Compact Mode</h3>
                        <p className="text-sm text-foreground/60">
                          Reduce spacing for higher information density
                        </p>
                      </div>
                      <Toggle
                        checked={settings.compactMode}
                        onCheckedChange={(checked) =>
                          setSettings({ ...settings, compactMode: checked })
                        }
                        label="Compact mode"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-primary/10">
                  <h2 className="font-heading text-xl font-semibold mb-5 flex items-center gap-2">
                    <Settings className="w-6 h-6 text-primary" />
                    Exam Defaults
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-semibold mb-2">
                        Default Duration (minutes)
                      </label>
                      <input
                        type="number"
                        value={settings.examDefaults.duration}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            examDefaults: {
                              ...settings.examDefaults,
                              duration: parseInt(e.target.value),
                            },
                          })
                        }
                        className="w-full px-4 py-2 bg-secondary border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-2">
                        Default Passing Score (%)
                      </label>
                      <input
                        type="number"
                        value={settings.examDefaults.passingScore}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            examDefaults: {
                              ...settings.examDefaults,
                              passingScore: parseInt(e.target.value),
                            },
                          })
                        }
                        className="w-full px-4 py-2 bg-secondary border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Security Settings */}
            {activeTab === 'security' && (
              <div className="space-y-8 animate-in fade-in duration-300">
                <h2 className="font-heading text-xl font-semibold mb-5 flex items-center gap-2">
                  <Shield className="w-6 h-6 text-primary" />
                  Security
                </h2>

                <div className="p-6 rounded-xl bg-muted/40">
                  <h3 className="text-lg font-semibold mb-4">Change Password</h3>
                  <div className="space-y-4 max-w-md">
                    <div>
                      <label className="block text-sm font-medium mb-1">Current Password</label>
                      <input
                        type="password"
                        className="w-full px-4 py-2 bg-secondary border border-border rounded-lg"
                        placeholder="••••••••"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">New Password</label>
                      <input
                        type="password"
                        className="w-full px-4 py-2 bg-secondary border border-border rounded-lg"
                        placeholder="••••••••"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Confirm New Password</label>
                      <input
                        type="password"
                        className="w-full px-4 py-2 bg-secondary border border-border rounded-lg"
                        placeholder="••••••••"
                      />
                    </div>
                    <button className="px-4 py-2 bg-primary text-secondary rounded-lg font-medium text-sm hover:bg-primary/90">
                      Update Password
                    </button>
                  </div>
                </div>

                <div className="p-6 rounded-xl bg-muted/40 opacity-75">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-lg font-semibold mb-1">Two-Factor Authentication</h3>
                      <p className="text-sm text-foreground/60">
                        Add an extra layer of security to your account
                      </p>
                    </div>
                    <span className="px-2 py-1 bg-primary/10 text-foreground text-xs font-bold rounded uppercase">
                      Coming Soon
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Notification Settings */}
            {activeTab === 'notifications' && (
              <div className="space-y-8 animate-in fade-in duration-300">
                <h2 className="font-heading text-xl font-semibold mb-5 flex items-center gap-2">
                  <Bell className="w-6 h-6 text-warning" />
                  Notifications
                </h2>

                <div className="space-y-4">
                  {[
                    {
                      id: 'email',
                      label: 'Email Notifications',
                      desc: 'Receive emails about new submissions and reports',
                      key: 'emailNotifications',
                    },
                    {
                      id: 'push',
                      label: 'Push Notifications',
                      desc: 'Receive real-time alerts in the browser',
                      key: 'pushNotifications',
                    },
                  ].map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-muted/40"
                    >
                      <div>
                        <h3 className="font-semibold">{item.label}</h3>
                        <p className="text-sm text-foreground/60">{item.desc}</p>
                      </div>
                      <Toggle
                        checked={settings[item.key as keyof typeof settings] as boolean}
                        onCheckedChange={(checked) =>
                          setSettings({ ...settings, [item.key]: checked })
                        }
                        label={item.label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
