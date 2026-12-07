'use client';

import { useAuth } from '@/providers/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Full-screen shell for exam attempts. It mirrors the auth/role gate from the
 * student layout but deliberately omits the sidebar and header.
 *
 * @param props - Component props.
 * @param props.children - Attempt route content.
 * @returns The bare attempt content once access is confirmed.
 */
export default function ExamAttemptLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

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
        <div>Loading exam...</div>
      </div>
    );
  }

  return <>{children}</>;
}
