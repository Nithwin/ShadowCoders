'use client';

import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import StudentSidebar from '@/components/layout/StudentSidebar';
import StudentHeader from '@/components/student/StudentHeader';
import LeetCodeIdPrompt from '@/components/student/LeetCodeIdPrompt';
import GlobalPreloader from '@/components/student/GlobalPreloader';

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Check if current route is an attempts route (no sidebar needed)
  // BUT exclude the results page, which should have the standard layout
  const isAttemptsRoute = pathname?.startsWith('/student/attempts') && !pathname?.includes('/results');

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
      return;
    }

    if (!isLoading && user && user.role === 'STAFF') {
      router.replace('/admin/dashboard');
    }
  }, [user, isLoading, router]);

  // Show loading only if we don't have a user yet AND are still loading
  if (isLoading && !user) {
    return (
      <div className="flex-center h-screen bg-secondary">
        <div>Loading student portal...</div>
      </div>
    );
  }

  // If loading is done and still no user, redirect is handled by useEffect above
  if (!user) return null;

  // Staff users get redirected by useEffect above
  if (user.role === 'STAFF') return null;

  // For attempts routes, don't show sidebar or header (full screen exam mode)
  if (isAttemptsRoute) {
    return <>{children}</>;
  }

  // If loading is done and user is STUDENT, render the layout with sidebar
  return (
    <>
      <div className="flex h-screen bg-[#f4f2fb] text-slate-900">
        <StudentSidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <StudentHeader />
          <main className="flex-1 p-4 md:p-8 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
      {/* LeetCode ID Prompt Popup - Only shows for students without LeetCode ID */}
      <LeetCodeIdPrompt />

      {/* Global Asset Preloader - Caches Wasm runtimes in background */}
      <GlobalPreloader />
    </>
  );
}
