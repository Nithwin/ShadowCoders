'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * Applies the selected theme to the document and persists the preference.
 *
 * Themes can be `light`, `dark`, or `system`; system mode follows the OS
 * preference and updates live.
 *
 * @param props - Provider props.
 * @param props.children - Application subtree that can read or change the theme.
 * @returns The theme context provider.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);
  const hasAppliedTheme = useRef(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as Theme;
    if (savedTheme) {
      setTheme(savedTheme);
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const root = window.document.documentElement;
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';

    let targetTheme = theme;
    if (theme === 'system') {
      targetTheme = systemTheme;
    }

    /**
     * Applies the resolved theme to the document and persists the preference.
     */
    const applyTheme = () => {
      setResolvedTheme(targetTheme as 'light' | 'dark');
      root.classList.remove('light', 'dark');
      root.classList.add(targetTheme);
      root.style.colorScheme = targetTheme;
      localStorage.setItem('theme', theme);
    };

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => unknown;
    };
    const shouldAnimate =
      hasAppliedTheme.current && !prefersReducedMotion && !!doc.startViewTransition;

    if (shouldAnimate) {
      doc.startViewTransition?.(applyTheme);
    } else {
      applyTheme();
    }

    hasAppliedTheme.current = true;
  }, [theme, mounted]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        const newTheme = mediaQuery.matches ? 'dark' : 'light';
        setResolvedTheme(newTheme);
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(newTheme);
        document.documentElement.style.colorScheme = newTheme;
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const value = {
    theme,
    setTheme,
    resolvedTheme,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Returns the current theme and its setter.
 *
 * @returns Selected theme, resolved light/dark theme, and the setter.
 * @throws Error when called outside a `ThemeProvider`.
 */
export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
