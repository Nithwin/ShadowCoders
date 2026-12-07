'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/providers/toast-context';
import { ArrowRight, Coins, Gift, Loader2, Package, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { RedeemItemCard } from './_components/redeem-item-card';
import { RedeemOrderCard } from './_components/redeem-order-card';
import { RedeemModal } from './_components/redeem-modal';
import { type RedeemItem, type RedeemOrder } from './_components/redeem-types';

/**
 * Student rewards store. Loads the available items, balance, and recent orders,
 * then posts redemption requests through a confirmation dialog.
 *
 * @returns The redeem store page.
 */
export default function RedeemPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<RedeemItem[]>([]);
  const [orders, setOrders] = useState<RedeemOrder[]>([]);
  const [points, setPoints] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRedeeming, setIsRedeeming] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<RedeemItem | null>(null);
  const [leaveDate, setLeaveDate] = useState<string>('');
  const [message, setMessage] = useState<string>('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [itemsRes, ordersRes, pointsRes] = await Promise.all([
        api.get<RedeemItem[]>('/student/redeem/items'),
        api.get<{ orders: RedeemOrder[]; pagination?: any }>('/student/redeem/orders'),
        api.get<{ points: number }>('/student/points'),
      ]);
      setItems(itemsRes.data);
      setOrders(ordersRes.data.orders || []);
      setPoints(pointsRes.data.points);
    } catch (error: any) {
      console.error('Error fetching redeem data:', error);
      showToast('Failed to load redeem items', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRedeemClick = (item: RedeemItem) => {
    setSelectedItem(item);
    setLeaveDate('');
    setMessage('');
  };

  const handleCloseModal = () => {
    setSelectedItem(null);
    setLeaveDate('');
    setMessage('');
  };

  const handleRedeem = async () => {
    if (!selectedItem) return;

    setIsRedeeming(selectedItem.id);
    try {
      await api.post<RedeemOrder>('/student/redeem/orders', {
        itemId: selectedItem.id,
        leaveDate: leaveDate || undefined,
        message: message || undefined,
      });
      showToast('Order placed successfully! Waiting for admin approval.', 'success');
      handleCloseModal();
      await fetchData();
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 'Failed to place order';
      showToast(errorMessage, 'error');
    } finally {
      setIsRedeeming(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center">
        <div className="text-center">
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-yellow-500/20 rounded-full blur-2xl animate-pulse"></div>
            <Loader2 className="w-16 h-16 animate-spin mx-auto text-primary relative z-10" />
          </div>
          <p className="text-xl font-semibold text-primary/80">Loading your rewards...</p>
          <p className="text-sm text-primary/50 mt-2">Preparing amazing items for you</p>
        </div>
      </div>
    );
  }

  return (
    <div className="text-primary min-h-screen bg-gradient-to-br from-background via-background to-primary/5 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 pt-8">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <h1 className="text-3xl sm:text-4xl font-bold font-alan-sans text-primary">
                Rewards Store
              </h1>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <Coins className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600" fill="currentColor" />
                <div>
                  <p className="text-xs text-primary/60 font-medium mb-0.5">Balance</p>
                  <p className="text-lg sm:text-xl font-bold text-primary">
                    {points.toLocaleString()}{' '}
                    <span className="text-sm font-normal text-primary/70">pts</span>
                  </p>
                </div>
              </div>
              <Link
                href="/student/redeem/history"
                className="px-3 py-2 sm:px-4 sm:py-2 bg-primary text-secondary rounded-lg hover:bg-primary/90 transition-colors font-semibold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Order History</span>
                <span className="sm:hidden">History</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-primary mb-1">
                Available Rewards
              </h2>
              <p className="text-sm text-primary/60">Choose from our curated selection</p>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-primary/5 rounded-lg border border-primary/10">
              <Gift className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-primary">{items.length} items</span>
            </div>
          </div>

          {items.length > 0 ? (
            <div
              className={`grid grid-cols-1 ${items.length === 1 ? 'sm:grid-cols-1 max-w-md mx-auto' : items.length === 2 ? 'sm:grid-cols-2 max-w-4xl mx-auto' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-6`}
            >
              {items.map((item) => (
                <RedeemItemCard
                  key={item.id}
                  item={item}
                  points={points}
                  isRedeeming={isRedeeming === item.id}
                  onRedeem={handleRedeemClick}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-secondary rounded-2xl border-2 border-primary/10 shadow-lg">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-primary/10 rounded-full blur-2xl"></div>
                <Gift className="w-20 h-20 mx-auto text-primary/30 relative z-10" />
              </div>
              <h3 className="text-xl font-bold text-primary mb-2">No Rewards Available</h3>
              <p className="text-primary/60 max-w-md mx-auto">
                Check back soon for new exciting rewards to redeem with your points!
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-primary mb-1">Recent Orders</h2>
              <p className="text-sm text-primary/60">Track your redemption requests</p>
            </div>
            {orders.length > 5 && (
              <Link
                href="/student/redeem/history"
                className="hidden sm:flex items-center gap-2 px-4 py-2 text-primary hover:text-primary/80 font-semibold text-sm transition-colors"
              >
                View All
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>

          {orders.length > 0 ? (
            <div className="space-y-4">
              {orders.slice(0, 5).map((order) => (
                <RedeemOrderCard key={order.id} order={order} />
              ))}

              {orders.length > 5 && (
                <Link
                  href="/student/redeem/history"
                  className="block text-center py-5 text-primary hover:text-primary/80 font-semibold transition-colors sm:hidden"
                >
                  View All Orders
                  <ArrowRight className="w-4 h-4 inline-block ml-2" />
                </Link>
              )}
            </div>
          ) : (
            <div className="text-center py-16 bg-secondary rounded-2xl border-2 border-primary/10 shadow-lg">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-primary/10 rounded-full blur-2xl"></div>
                <ShoppingCart className="w-20 h-20 mx-auto text-primary/30 relative z-10" />
              </div>
              <h3 className="text-xl font-bold text-primary mb-2">No Orders Yet</h3>
              <p className="text-primary/60 max-w-md mx-auto mb-4">
                Start redeeming items to see your order history here
              </p>
              {items.length > 0 && (
                <p className="text-sm text-primary/50">
                  Browse available rewards above to get started!
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {selectedItem && (
        <RedeemModal
          item={selectedItem}
          points={points}
          leaveDate={leaveDate}
          message={message}
          isRedeeming={isRedeeming === selectedItem.id}
          onLeaveDateChange={setLeaveDate}
          onMessageChange={setMessage}
          onClose={handleCloseModal}
          onConfirm={handleRedeem}
        />
      )}
    </div>
  );
}
