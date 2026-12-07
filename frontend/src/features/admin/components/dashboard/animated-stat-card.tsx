'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { type LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';

type AnimatedStatCardProps = {
  title: string;
  value: number;
  icon: LucideIcon;
  color: string; // any hex, e.g. "var(--primary)"
  suffix?: string;
  growth?: number;
  idx?: number; // stagger index
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.07,
      duration: 0.42,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  }),
};

/**
 * Animated headline statistic card with an optional growth badge.
 *
 * @param props - Component props.
 * @param props.title - Metric label.
 * @param props.value - Numeric metric value.
 * @param props.icon - Lucide icon rendered in the badge.
 * @param props.color - Accent color used for the icon badge.
 * @param props.suffix - Optional unit appended to the value.
 * @param props.growth - Optional percentage change shown as a trend badge.
 * @param props.idx - Stagger index for the entrance animation.
 * @returns The animated statistic card.
 */
export default function AnimatedStatCard({
  title,
  value,
  icon: Icon,
  color,
  suffix = '',
  growth,
  idx = 0,
}: AnimatedStatCardProps) {
  const countRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = countRef.current;
    if (!el) return;
    const dur = 1100;
    const start = Date.now();
    const animate = () => {
      const p = Math.min((Date.now() - start) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.floor(value * ease).toString();
      if (p < 1) requestAnimationFrame(animate);
      else el.textContent = value.toString();
    };
    animate();
  }, [value]);

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      custom={idx}
      className="surface-card group flex flex-col justify-between rounded-3xl p-5 transition-shadow duration-200 hover:shadow-md"
    >
      <div className="flex items-start justify-between mb-4">
        <Icon
          className="h-6 w-6 transition-transform duration-200 group-hover:scale-105"
          style={{ color }}
        />

        {growth !== undefined && (
          <div
            className={`flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
              growth >= 0 ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
            }`}
          >
            {growth >= 0 ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            {Math.abs(growth)}%
          </div>
        )}
      </div>

      <div>
        <div className="flex items-baseline gap-1">
          <span
            ref={countRef}
            className="text-[28px] font-extrabold tracking-tight text-foreground"
          >
            {value}
          </span>
          {suffix && <span className="text-sm font-semibold text-muted-foreground">{suffix}</span>}
        </div>
        <p className="text-[13px] text-muted-foreground font-medium mt-0.5">{title}</p>
      </div>
    </motion.div>
  );
}
