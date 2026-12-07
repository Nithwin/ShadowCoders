'use client';

import { Coins, Gift, Loader2, ShoppingCart, X } from 'lucide-react';
import { type RedeemItem } from './redeem-types';

interface RedeemModalProps {
  item: RedeemItem;
  points: number;
  leaveDate: string;
  message: string;
  isRedeeming: boolean;
  onLeaveDateChange: (value: string) => void;
  onMessageChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation dialog for a redemption request, collecting an optional leave
 * date and message and previewing the resulting points balance.
 *
 * @param props - Component props.
 * @param props.item - Reward being redeemed.
 * @param props.points - Student's current balance.
 * @param props.leaveDate - Optional requested leave date.
 * @param props.message - Optional reason or message for staff.
 * @param props.isRedeeming - Disables the confirm action while submitting.
 * @param props.onLeaveDateChange - Updates the leave date.
 * @param props.onMessageChange - Updates the message.
 * @param props.onClose - Dismisses the dialog without redeeming.
 * @param props.onConfirm - Places the redemption order.
 * @returns The redemption dialog.
 */
export function RedeemModal({
  item,
  points,
  leaveDate,
  message,
  isRedeeming,
  onLeaveDateChange,
  onMessageChange,
  onClose,
  onConfirm,
}: RedeemModalProps) {
  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-secondary rounded-2xl p-6 sm:p-8 max-w-md w-full border-2 border-primary/20 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-6">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl">
                <Gift className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-primary">Redeem {item.name}</h2>
            </div>
            <p className="text-sm text-primary/60 ml-12">Complete your redemption request</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-primary/10 rounded-lg transition-colors text-primary/60 hover:text-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5 mb-6">
          <div>
            <label className="block text-sm font-semibold text-primary mb-2.5">
              Leave Date
              <span className="text-primary/50 font-normal ml-1">(optional)</span>
            </label>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => onLeaveDateChange(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 bg-background border-2 border-primary/20 rounded-xl text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-medium"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-primary mb-2.5">
              Message / Reason
              <span className="text-primary/50 font-normal ml-1">(optional)</span>
            </label>
            <textarea
              value={message}
              onChange={(e) => onMessageChange(e.target.value)}
              placeholder="Enter your reason for leave or any additional message..."
              rows={4}
              className="w-full px-4 py-3 bg-background border-2 border-primary/20 rounded-xl text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-none font-medium placeholder:text-primary/40"
            />
          </div>

          <div className="bg-gradient-to-br from-yellow-50 to-amber-50 border-2 border-yellow-200/50 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-lg shadow-sm">
                <Coins className="w-4 h-4 text-white" fill="currentColor" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-yellow-900/60 uppercase tracking-wide mb-1">
                  Redemption Cost
                </p>
                <p className="text-lg font-bold text-yellow-800">
                  {item.pointsCost.toLocaleString()}{' '}
                  <span className="text-sm font-normal text-yellow-700/70">points</span>
                </p>
              </div>
            </div>
            <div className="pt-3 border-t border-yellow-200/50">
              <div className="flex items-center justify-between text-sm">
                <span className="text-yellow-900/70 font-medium">Your Balance:</span>
                <span className="font-bold text-yellow-800">{points.toLocaleString()} points</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-yellow-900/70 font-medium">After Redemption:</span>
                <span
                  className={`font-bold ${points - item.pointsCost >= 0 ? 'text-yellow-800' : 'text-red-600'}`}
                >
                  {(points - item.pointsCost).toLocaleString()} points
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4 border-t border-primary/10">
          <button
            onClick={onClose}
            className="flex-1 px-5 py-3 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-all font-semibold"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isRedeeming}
            className="flex-1 px-5 py-3 bg-primary text-secondary rounded-xl hover:bg-primary/90 transition-all font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
          >
            {isRedeeming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                Confirm Redeem
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
