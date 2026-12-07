'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { type User, type AuthContextType } from '@/types';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * Provides authentication state and actions to the application.
 *
 * Restores a session from a stored token or the refresh cookie on mount,
 * registers the global unauthorized handler, and exposes login/logout/update
 * helpers.
 *
 * @param props - Provider props.
 * @param props.children - Application subtree that can consume auth state.
 * @returns The auth context provider.
 */
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setAuthToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      // Only redirect if not already on the login page to avoid loops
      if (window.location.pathname !== '/login') {
        router.push('/login');
      }
    }
  }, [router]);

  // Register the unauthorized handler
  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  // This runs once when the app loads to check if the user is already logged in
  useEffect(() => {
    const loadUser = async () => {
      try {
        const storedToken =
          typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

        if (storedToken) {
          // If we have a stored token, try to use it
          setAccessToken(storedToken);
          setAuthToken(storedToken);

          try {
            // Try to get the user profile with the stored token
            const { data: userData } = await api.get('/auth/me');
            setUser(userData);
            setIsLoading(false);
            return; // We're done if this works
          } catch (error) {
            // A failed /auth/me means the stored token is no longer valid.
            if (typeof window !== 'undefined') {
              localStorage.removeItem('accessToken');
            }
          }
        }

        const { data } = await api.post('/auth/refresh');

        if (data.accessToken) {
          setAccessToken(data.accessToken);
          setAuthToken(data.accessToken); // Set token for all future api requests

          if (typeof window !== 'undefined') {
            localStorage.setItem('accessToken', data.accessToken);
          }

          // If refresh succeeds, get the user's profile
          const { data: userData } = await api.get('/auth/me');
          setUser(userData);
        }
      } catch (error) {
        setAccessToken(null);
        setAuthToken(null);
        setUser(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
        }
      }
      // We're done loading, whether we found a user or not
      setIsLoading(false);
    };
    loadUser();
  }, []);

  // Login function
  const login = useCallback(async (email: string, pass: string) => {
    try {
      // Trim inputs to remove any accidental whitespace
      const trimmedEmail = email.trim();
      const trimmedPassword = pass.trim();

      console.log('[Login] Attempting login with:', {
        email: trimmedEmail,
        apiUrl: api.defaults.baseURL,
      });

      const { data } = await api.post('/auth/login', {
        email: trimmedEmail,
        password: trimmedPassword,
      });

      if (!data || !data.accessToken) {
        throw new Error('No access token received from server');
      }

      console.log('[Login] Login successful, setting token');

      setAccessToken(data.accessToken);
      setAuthToken(data.accessToken);

      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', data.accessToken);
      }

      const { data: userData } = await api.get('/auth/me');
      setUser(userData);

      console.log('[Login] User profile loaded:', userData.email);
    } catch (error: any) {
      // Log error for debugging
      console.error('[Login] Login error:', {
        message: error.response?.data?.message || error.message,
        status: error.response?.status,
        apiUrl: api.defaults.baseURL,
      });

      // Re-throw error so the login page can handle it
      throw error;
    }
  }, []);

  // Logout function
  const logout = useCallback(() => {
    const performLogout = async () => {
      try {
        await api.post('/auth/logout');
      } catch (error) {
        console.error('Error logging out:', error);
      }
      // Clear all state regardless of API call success
      setUser(null);
      setAccessToken(null);
      setAuthToken(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
      }
      router.push('/login');
    };
    performLogout();
  }, [router]);

  const updateUser = useCallback(async (updateData: any) => {
    try {
      const { data } = await api.patch('/auth/me', updateData);
      setUser(data);
    } catch (error) {
      console.error('Update user error', error);
      throw error;
    }
  }, []);

  const value = {
    user,
    accessToken,
    isLoading,
    login,

    logout,
    updateUser,
  };

  // CRITICAL: Always render children to maintain consistent component tree
  // Individual pages/layouts will handle loading states themselves
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Returns the current authentication context.
 *
 * @returns User, access token, loading state, and auth actions.
 * @throws Error when called outside an `AuthProvider`.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
