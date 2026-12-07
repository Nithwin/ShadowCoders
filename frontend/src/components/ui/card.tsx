import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Card shell that groups related content.
 *
 * @param props - Standard div attributes and className.
 * @param ref - Forwarded ref to the card element.
 * @returns The card container.
 */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('rounded-xl border bg-card text-card-foreground shadow-sm', className)}
      {...props}
    />
  ),
);
Card.displayName = 'Card';

/**
 * Header region of a Card.
 *
 * @param props - Standard div attributes and className.
 * @param ref - Forwarded ref to the header element.
 * @returns The card header.
 */
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
  ),
);
CardHeader.displayName = 'CardHeader';

/**
 * Title text for a Card.
 *
 * @param props - Standard heading attributes and className.
 * @param ref - Forwarded ref to the title element.
 * @returns The card title.
 */
const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn('text-2xl font-semibold leading-none tracking-tight', className)}
      {...props}
    />
  ),
);
CardTitle.displayName = 'CardTitle';

/**
 * Supporting description for a Card.
 *
 * @param props - Standard paragraph attributes and className.
 * @param ref - Forwarded ref to the description element.
 * @returns The card description.
 */
const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

/**
 * Main content region of a Card.
 *
 * @param props - Standard div attributes and className.
 * @param ref - Forwarded ref to the content element.
 * @returns The card content.
 */
const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
  ),
);
CardContent.displayName = 'CardContent';

/**
 * Footer region of a Card.
 *
 * @param props - Standard div attributes and className.
 * @param ref - Forwarded ref to the footer element.
 * @returns The card footer.
 */
const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-6 pt-0', className)} {...props} />
  ),
);
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
