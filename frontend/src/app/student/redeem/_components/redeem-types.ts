/** Reward item available in the student redemption store. */
export type RedeemItem = {
  id: string;
  name: string;
  description: string | null;
  pointsCost: number;
  isActive: boolean;
  itemType: string;
  metadata: any;
};

/** Redemption order shown in the store and history pages. */
export type RedeemOrder = {
  id: string;
  item: RedeemItem;
  pointsCost: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
  leaveDate: string | null;
  message: string | null;
  adminNotes: string | null;
  rejectionReason: string | null;
  reportUrl: string | null;
  createdAt: string;
  processedAt: string | null;
};
