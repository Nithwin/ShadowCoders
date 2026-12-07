'use client';

import { AlertCircle, ArrowRight, Calendar, Clock, Coins } from 'lucide-react';
import { OrderStatusBadge } from './order-status-badge';
import { type RedeemOrder } from './redeem-types';

interface RedeemOrderCardProps {
  order: RedeemOrder;
}

/**
 * Recent-order card in the reward store, including the student's message and
 * any rejection reason or report link attached by staff.
 *
 * @param props - Component props.
 * @param props.order - Redemption order to render.
 * @returns The order card.
 */
export function RedeemOrderCard({ order }: RedeemOrderCardProps) {
  return (
    <div className="bg-secondary rounded-xl p-5 sm:p-6 border border-border shadow-md hover:shadow-lg transition-all duration-300 hover:border-ring">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-lg sm:text-xl font-bold text-foreground">{order.item.name}</h3>
            <div className="flex-shrink-0">
              <OrderStatusBadge status={order.status} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-foreground/60">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {new Date(order.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            <span className="flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-yellow-600" fill="currentColor" />
              <span className="font-semibold">{order.pointsCost.toLocaleString()}</span> points
            </span>
            {order.leaveDate && (
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                Leave: {new Date(order.leaveDate).toLocaleDateString()}
              </span>
            )}
          </div>

          {order.message && (
            <div className="mt-3 p-3.5 bg-primary/5 border border-border rounded-lg">
              <p className="text-xs font-semibold text-foreground mb-1.5 uppercase tracking-wide">
                Your Message
              </p>
              <p className="text-sm text-foreground/70 leading-relaxed">{order.message}</p>
            </div>
          )}
        </div>
      </div>

      {order.rejectionReason && (
        <div className="mt-4 p-4 bg-red-50/80 border-2 border-red-200 rounded-lg">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-red-800 mb-1">Rejection Reason</p>
              <p className="text-sm text-red-700 leading-relaxed">{order.rejectionReason}</p>
            </div>
          </div>
        </div>
      )}

      {order.reportUrl && (
        <div className="mt-4 pt-4 border-t border-primary/10">
          <a
            href={order.reportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-foreground hover:text-foreground/80 font-semibold text-sm transition-colors group/link"
          >
            View Report
            <ArrowRight className="w-4 h-4 group-hover/link:translate-x-1 transition-transform" />
          </a>
        </div>
      )}
    </div>
  );
}
