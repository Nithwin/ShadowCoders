'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/providers/auth-context';
import { socketService } from '@/lib/socket';
import { api } from '@/lib/api';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

/**
 * Loads the current user's notifications and subscribes to live socket pushes.
 *
 * Until the notifications backend module is available, fetch failures leave an
 * empty list rather than surfacing an error.
 *
 * @param props - Provider props.
 * @param props.children - Application subtree that can read notifications.
 * @returns The notification context provider.
 */
export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get<Notification[]>('/notifications');
      setNotifications(res.data);
    } catch (error) {
      // Silently set empty notifications array until notification backend module is implemented
      setNotifications([]);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchNotifications();
    } else {
      // Clear notifications when user logs out
      setNotifications([]);
    }
  }, [user, fetchNotifications]);

  // Socket listener
  useEffect(() => {
    if (!user || !accessToken) return;

    const socket = socketService.connect(accessToken);
    if (socket) {
      socket.on('notification', (newNotification: Notification) => {
        setNotifications((prev) => [newNotification, ...prev]);
      });
    }

    return () => {
      if (socket) {
        socket.off('notification');
      }
    };
  }, [user, accessToken]);

  const markAsRead = async (id: string) => {
    const previousNotifications = notifications;
    try {
      // Optimistic update
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));

      await api.put(`/notifications/${id}/read`);
    } catch (error) {
      console.error('Failed to mark as read:', error);
      // Revert optimistic update on failure
      setNotifications(previousNotifications);
    }
  };

  const markAllAsRead = async () => {
    const previousNotifications = notifications;
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await api.put('/notifications/read-all');
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      setNotifications(previousNotifications);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        isOpen,
        setIsOpen,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

/**
 * Returns the notification list and read-state actions.
 *
 * @returns Notifications, unread count, dropdown state, and mark-as-read
 * helpers.
 * @throws Error when called outside a `NotificationProvider`.
 */
export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
