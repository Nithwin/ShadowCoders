'use client';

import { AlertCircle, Coins, Gift, Loader2, ShoppingCart, XCircle } from 'lucide-react';
import { type RedeemItem } from './redeem-types';

interface RedeemItemCardProps {
  item: RedeemItem;
  points: number;
  isRedeeming: boolean;
  onRedeem: (item: RedeemItem) => void;
}

/**
 * Store card for one reward. The action reflects why redemption is blocked
 * (inactive item, insufficient points, or an in-flight request).
 *
 * @param props - Component props.
 * @param props.item - Reward being offered.
 * @param props.points - Student's current balance.
 * @param props.isRedeeming - Whether this item's order is being placed.
 * @param props.onRedeem - Opens the redemption dialog for this item.
 * @returns The reward card.
 */
export function RedeemItemCard({ item, points, isRedeeming, onRedeem }: RedeemItemCardProps) {
  const canAfford = points >= item.pointsCost;
  const isDisabled = isRedeeming || !canAfford || !item.isActive;

  return (
    <div
      className={`group relative bg-secondary rounded-2xl p-6 sm:p-7 border-2 transition-all duration-300 flex flex-col h-full min-h-[340px] ${
        isDisabled
          ? 'border-primary/10 shadow-md opacity-75'
          : 'border-primary/20 shadow-lg hover:shadow-2xl hover:border-ring hover:-translate-y-1'
      }`}
    >
      {!isDisabled && (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
      )}

      <div className="relative z-10 flex flex-col h-full">
        <div className="flex items-start justify-between mb-5">
          <div
            className={`p-3.5 rounded-xl transition-transform duration-300 group-hover:scale-110 ${
              isDisabled ? 'bg-primary/5' : 'bg-gradient-to-br from-primary/10 to-primary/5'
            }`}
          >
            <Gift className={`w-6 h-6 ${isDisabled ? 'text-foreground/40' : 'text-foreground'}`} />
          </div>
          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-full border transition-all duration-300 ${
              canAfford
                ? 'bg-gradient-to-r from-yellow-500/20 to-yellow-500/15 border-yellow-500/40 shadow-sm'
                : 'bg-muted border-border'
            }`}
          >
            <Coins
              className={`w-4 h-4 ${canAfford ? 'text-yellow-600' : 'text-muted-foreground'}`}
              fill="currentColor"
            />
            <span
              className={`font-bold text-sm ${canAfford ? 'text-yellow-700' : 'text-muted-foreground'}`}
            >
              {item.pointsCost.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex-grow">
          <h3
            className={`text-xl sm:text-2xl font-bold mb-3 ${isDisabled ? 'text-foreground/60' : 'text-foreground'}`}
          >
            {item.name}
          </h3>
          {item.description && (
            <p
              className={`text-sm leading-relaxed ${isDisabled ? 'text-foreground/50' : 'text-foreground/70'}`}
            >
              {item.description}
            </p>
          )}
        </div>

        <div className="mt-6 pt-6 border-t border-primary/10">
          <button
            onClick={() => onRedeem(item)}
            disabled={isDisabled}
            className={`w-full px-5 py-3.5 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${
              isDisabled
                ? 'bg-muted text-muted-foreground cursor-not-allowed'
                : 'bg-primary text-secondary hover:bg-primary/90 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 active:translate-y-0'
            }`}
          >
            {isRedeeming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : !item.isActive ? (
              <>
                <XCircle className="w-4 h-4" />
                Not Available
              </>
            ) : !canAfford ? (
              <>
                <AlertCircle className="w-4 h-4" />
                Insufficient Points
              </>
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                Redeem Now
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
