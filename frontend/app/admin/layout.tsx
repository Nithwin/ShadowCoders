'use client';

import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import AdminSidebar from '@/components/layout/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && (!user || (user.role !== 'STAFF' && user.role !== 'ADMIN'))) {
      router.push('/student/dashboard');
    }
  }, [user, isLoading, router]);

  if (isLoading && !user) {
    return (
      <div className="flex-center h-screen bg-secondary dark:bg-slate-950 text-primary dark:text-slate-100">
        <div>Loading admin portal...</div>
      </div>
    );
  }

  if (!user) return null;
  if (user.role !== 'STAFF' && user.role !== 'ADMIN') return null;

  // If loading is done and user is 'STAFF' or 'ADMIN', render the layout
  return (
    <div id="admin-root" className="admin-theme flex h-screen bg-[#f4f2fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader />
        <main className="admin-main flex-1 p-4 md:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}