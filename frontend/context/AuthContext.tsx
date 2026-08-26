'use client'; // This must be a Client Component

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { User, AuthContextType } from '@/types';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Handle unauthorized access (session expired)
  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setAuthToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        router.push('/login');
      }
    }
  }, [router]);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  // Load stored user & token immediately on mount
  useEffect(() => {
    const loadUser = async () => {
      try {
        const storedToken = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
        const storedUserJson = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
        
        if (storedToken && storedUserJson) {
          try {
            const parsedUser = JSON.parse(storedUserJson);
            setAccessToken(storedToken);
            setAuthToken(storedToken);
            setUser(parsedUser);
            setIsLoading(false);
          } catch (e) {
            // Ignore parse errors
          }
        }

        if (storedToken) {
          setAccessToken(storedToken);
          setAuthToken(storedToken);
          
          try {
            const { data: userData } = await api.get('/auth/me');
            setUser(userData);
            if (typeof window !== 'undefined') {
              localStorage.setItem('user', JSON.stringify(userData));
            }
            setIsLoading(false);
            return;
          } catch (error) {
            if (typeof window !== 'undefined') {
              localStorage.removeItem('accessToken');
              localStorage.removeItem('user');
            }
          }
        }

        // Try background refresh endpoint if no stored token
        const { data } = await api.post('/auth/refresh');
        const token = data?.accessToken || data?.access_token;
        
        if (token) {
          setAccessToken(token);
          setAuthToken(token);
          
          if (typeof window !== 'undefined') {
            localStorage.setItem('accessToken', token);
          }

          const { data: userData } = await api.get('/auth/me');
          setUser(userData);
          if (typeof window !== 'undefined') {
            localStorage.setItem('user', JSON.stringify(userData));
          }
        }
      } catch (error) {
        setAccessToken(null);
        setAuthToken(null);
        setUser(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('user');
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, []);

  // Login function
  const login = useCallback(async (email: string, pass: string) => {
    try {
      const trimmedEmail = email.trim();
      const trimmedPassword = pass.trim();
      
      const { data } = await api.post('/auth/login', { 
        email: trimmedEmail, 
        password: trimmedPassword 
      });
      
      const token = data.accessToken || data.access_token;
      if (!data || !token) {
        throw new Error('No access token received from server');
      }
      
      setAccessToken(token);
      setAuthToken(token);
      
      const userProfile = data.user || data;
      setUser(userProfile);
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', token);
        localStorage.setItem('user', JSON.stringify(userProfile));
      }
    } catch (error: any) {
      console.error('[Login] Error during login:', error);
      throw error;
    }
  }, []);

  // Logout function
  const logout = useCallback(() => {
    const performLogout = async () => {
      try {
        await api.post('/auth/logout');
      } catch (error) {
        // Ignore logout network errors
      }
      setUser(null);
      setAccessToken(null);
      setAuthToken(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
      }
      router.push('/login');
    };
    performLogout();
  }, [router]);

  const updateUser = useCallback(async (updateData: any) => {
    try {
      const { data } = await api.patch('/auth/me', updateData);
      setUser(data);
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(data));
      }
    } catch (error) {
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

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};