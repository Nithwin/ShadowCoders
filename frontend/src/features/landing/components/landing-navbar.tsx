'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/theme-toggle';

/**
 * Landing page navigation bar. Becomes translucent and shadowed once the page
 * is scrolled, and exposes the theme toggle plus sign-in/get-started links.
 *
 * @returns The fixed landing navbar.
 */
export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-secondary/80 dark:bg-secondary/80 backdrop-blur-xl shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between px-6 h-16">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/images/logo.png"
            width={36}
            height={36}
            alt="ShadowCoders"
            className="drop-shadow-sm"
          />
          <span className="font-semibold text-lg tracking-tight text-foreground dark:text-foreground">
            Shadow<span className="text-blue-600">Coders</span>
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center text-sm font-medium text-muted-foreground dark:text-foreground hover:text-foreground dark:hover:text-foreground transition-colors px-4 py-2"
          >
            Sign in
          </Link>
          <Link
            href="/login"
            className="btn-shine btn-glow inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-5 py-2.5 transition-colors shadow-sm"
          >
            Get Started
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </nav>
  );
}
