import * as React from 'react';

import { cn } from '@/lib/utils';

/** Props accepted by {@link PageTitle}. */
export interface PageTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  /** Heading content. */
  children: React.ReactNode;
}

/**
 * Standard page title. Use this for route headings so every page shares the
 * same type scale and color.
 *
 * @param props - Heading props and content.
 * @returns The page title element.
 */
export function PageTitle({ className, children, ...props }: PageTitleProps) {
  return (
    <h1
      className={cn(
        'font-alan-sans text-2xl font-bold tracking-tight text-foreground sm:text-3xl',
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
