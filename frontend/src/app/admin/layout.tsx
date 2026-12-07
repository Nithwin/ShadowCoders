'use client';

import { useAuth } from '@/providers/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import AdminSidebar from '@/components/layout/admin-sidebar';
import AdminHeader from '@/features/admin/components/admin-header';

/**
 * Authenticated shell for admin pages. Redirects non-staff users and renders
 * the sidebar, header and main content area.
 *
 * @param props - Component props.
 * @param props.children - Page content to render inside the admin shell.
 * @returns The admin layout.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'STAFF')) {
      router.push('/student/dashboard');
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role !== 'STAFF') {
    return (
      <div className="flex-center h-screen bg-secondary dark:bg-slate-950 text-primary dark:text-slate-100">
        <div>Loading admin portal...</div>
      </div>
    );
  }

  return (
    <div
      id="admin-root"
      className="admin-theme flex h-screen bg-[#f4f2fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300"
    >
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader />
        <main className="admin-main flex-1 p-4 md:p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
