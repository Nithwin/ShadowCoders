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
      <div className="flex-center h-dvh bg-background text-foreground">
        <div>Loading admin portal...</div>
      </div>
    );
  }

  return (
    <div
      id="admin-root"
      className="admin-theme flex h-dvh bg-background text-foreground transition-colors duration-300"
    >
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminHeader />
        <main className="admin-main flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1800px] p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
