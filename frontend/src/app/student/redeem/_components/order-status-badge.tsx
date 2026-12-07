'use client';

import { CheckCircle2, Clock, XCircle } from 'lucide-react';

interface OrderStatusBadgeProps {
  status: string;
  compact?: boolean;
}

/**
 * Colour-coded pill for a redemption order's workflow state.
 *
 * @param props - Component props.
 * @param props.status - Order status from the API.
 * @param props.compact - Uses the denser history-page spacing.
 * @returns The status badge.
 */
export function OrderStatusBadge({ status, compact = false }: OrderStatusBadgeProps) {
  let color = 'text-muted-foreground bg-muted border-border';
  let icon: React.ReactNode = null;

  switch (status) {
    case 'APPROVED':
    case 'COMPLETED':
      color = 'text-green-600 bg-green-50 border-green-200';
      icon = <CheckCircle2 className="w-4 h-4" />;
      break;
    case 'REJECTED':
      color = 'text-red-600 bg-red-50 border-red-200';
      icon = <XCircle className="w-4 h-4" />;
      break;
    case 'PENDING':
      color = 'text-yellow-600 bg-yellow-50 border-yellow-200';
      icon = <Clock className="w-4 h-4" />;
      break;
  }

  return (
    <div
      className={`${compact ? 'px-3 py-1' : 'px-3 py-1.5'} rounded-full border flex items-center gap-2 ${color}`}
    >
      {icon}
      <span className={compact ? 'font-medium text-sm' : 'font-semibold text-xs sm:text-sm'}>
        {status}
      </span>
    </div>
  );
}
