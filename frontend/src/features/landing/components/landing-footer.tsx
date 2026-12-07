'use client';

import Image from 'next/image';
import { GithubIcon } from '@/components/icons/github-icon';

/**
 * Landing page footer with copyright, author credit, and GitHub link.
 *
 * @returns The site footer.
 */
export default function LandingFooter() {
  return (
    <footer className="border-t border-border py-8">
      <div className="max-w-6xl mx-auto px-6 flex flex-col items-center gap-3">
        <div className="flex items-center gap-2">
          <Image src="/images/logo.png" width={24} height={24} alt="ShadowCoders" />
          <span className="text-sm text-muted-foreground dark:text-muted-foreground">
            &copy; {new Date().getFullYear()} ShadowCoders
          </span>
        </div>
        <p className="text-sm text-muted-foreground dark:text-muted-foreground">
          Developed with <span className="text-red-500">&hearts;</span> by{' '}
          <a
            href="https://nithwin.xyz"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-muted-foreground dark:text-foreground hover:text-blue-600 transition-colors"
          >
            Nithwin
          </a>
        </p>
        <a
          href="https://github.com/Nithwin"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Nithwin GitHub Profile"
          title="Nithwin GitHub Profile"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-border text-muted-foreground dark:text-foreground hover:text-blue-600 hover:border-blue-300 dark:hover:border-blue-500 transition-colors"
        >
          <GithubIcon className="w-4 h-4" />
        </a>
      </div>
    </footer>
  );
}
