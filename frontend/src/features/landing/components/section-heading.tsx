import type { ReactNode } from 'react';

interface SectionHeadingProps {
  /** Extra classes on the outer wrapper, including the GSAP selector hook. */
  wrapperClassName: string;
  /** Colour and sizing classes for the pill badge. */
  badgeClassName: string;
  /** Small label shown in the pill above the title. */
  badge: ReactNode;
  /** Main heading content, which may include an accent-coloured span. */
  title: ReactNode;
  /** Supporting sentence shown below the heading. */
  description: ReactNode;
}

/**
 * Shared landing-page section header: a pill badge, a centered heading, and a
 * short description. Used by sections that animate their heading into view.
 *
 * @param props - Component props.
 * @param props.wrapperClassName - Outer wrapper classes and animation selector.
 * @param props.badgeClassName - Styling for the pill badge.
 * @param props.badge - Text rendered inside the badge.
 * @param props.title - Heading content.
 * @param props.description - Supporting copy below the heading.
 * @returns The section heading block.
 */
export default function SectionHeading({
  wrapperClassName,
  badgeClassName,
  badge,
  title,
  description,
}: SectionHeadingProps) {
  return (
    <div className={wrapperClassName}>
      <span className={badgeClassName}>{badge}</span>
      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground dark:text-foreground">
        {title}
      </h2>
      <p className="text-muted-foreground dark:text-foreground mt-3 max-w-lg mx-auto">
        {description}
      </p>
    </div>
  );
}
