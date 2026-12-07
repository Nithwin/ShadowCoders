'use client';

import { useAuth } from '@/providers/auth-context';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import StudentSidebar from '@/components/layout/student-sidebar';
import StudentHeader from '@/features/student/components/student-header';
import LeetCodeIdPrompt from '@/features/student/components/leet-code-id-prompt';
import GlobalPreloader from '@/features/student/components/global-preloader';

/**
 * Shell for the student portal. It enforces authentication and role access,
 * and hides the sidebar/header for full-screen attempts while keeping the
 * results page inside the normal layout.
 *
 * @param props - Component props.
 * @param props.children - Route content.
 * @returns The student shell or the full-screen attempt content.
 */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Results pages keep the normal layout even though they live under attempts.
  const isAttemptsRoute =
    pathname?.startsWith('/student/attempts') && !pathname?.includes('/results');

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
      return;
    }

    if (!isLoading && user && user.role === 'STAFF') {
      router.replace('/admin/dashboard');
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role === 'STAFF') {
    return (
      <div className="flex-center h-screen bg-secondary">
        <div>Loading student portal...</div>
      </div>
    );
  }

  if (isAttemptsRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <div className="flex h-screen bg-[#f4f2fb] text-slate-900">
        <StudentSidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <StudentHeader />
          <main className="flex-1 p-4 md:p-8 overflow-y-auto">{children}</main>
        </div>
      </div>
      <LeetCodeIdPrompt />
      <GlobalPreloader />
    </>
  );
}
