'use client';

import Image from 'next/image';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/providers/auth-context';
import { useRouter } from 'next/navigation';
import AuthStatusScreen from '@/app/login/auth-status-screen';
import { ThemeToggle } from '@/components/ui/theme-toggle';

/**
 * Login route. Submits credentials through the auth context and sends the user
 * to the dashboard that matches their role once authentication succeeds.
 *
 * @returns The login form, or a status screen while auth state settles.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { login, user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === 'STAFF') {
        router.replace('/admin/dashboard');
      } else {
        router.replace('/student/dashboard');
      }
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login(email, password);
      // The effect above redirects once the auth context publishes the user.
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      console.error(err);
      setError(error.response?.data?.message || 'Invalid email or password');
      setIsLoading(false);
    }
  };

  // Hooks above must run before these early returns, so keep this guard below them.
  if (authLoading) {
    return <AuthStatusScreen message="Loading..." />;
  }

  if (user) {
    return <AuthStatusScreen message="Redirecting..." />;
  }

  return (
    <main
      id="login"
      className="flex-center relative min-h-screen p-4 bg-gradient-to-b from-muted to-background"
    >
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="box">
        <div className="flex flex-col items-center gap-2 mb-3">
          <Image
            src={'/images/logo.png'}
            width={48}
            height={48}
            alt="ShadowCoders Logo"
            className="drop-shadow-sm w-10 h-10 sm:w-12 sm:h-12"
            style={{ height: 'auto' }}
          />
          <h1>ShadowCoders</h1>
          <p className="text-center text-muted-foreground text-xs -mt-0.5">Welcome back</p>
        </div>

        <form id="form" onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
          />

          {error && (
            <div className="text-red-600 dark:text-red-300 text-xs text-center font-medium bg-red-50 dark:bg-red-900/20 py-2 px-3 rounded-lg border border-red-200 dark:border-red-800/60">
              {error}
            </div>
          )}

          <button type="submit" disabled={isLoading}>
            {isLoading ? 'LOGGING IN...' : 'LOGIN'}
          </button>
        </form>
      </div>
    </main>
  );
}
