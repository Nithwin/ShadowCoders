'use client';

import { User as UserIcon, ChevronDown, Bell, AlertCircle } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import Link from 'next/link';

import { useAuth } from '@/providers/auth-context';
import { getAbsoluteImageUrl } from '@/lib/utils';
import { useViolationNotifications } from '@/providers/violation-notification-context';
import NotificationDropdown from '@/components/ui/notification-dropdown';
import { ThemeToggle } from '@/components/ui/theme-toggle';

/**
 * Top bar for the student portal with the pending-violation bell,
 * notifications, theme switcher, and the account menu.
 *
 * @returns The student header.
 */
export default function StudentHeader() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const { hasPendingViolation } = useViolationNotifications();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-end border-b border-border bg-secondary py-4 pl-14 pr-4 lg:pl-4">
      <div className="flex items-center gap-3">
        <ThemeToggle />
        {hasPendingViolation && (
          <DropdownMenu.Root open={notificationOpen} onOpenChange={setNotificationOpen}>
            <DropdownMenu.Trigger asChild>
              <button className="relative rounded-lg p-2 transition-colors hover:bg-muted">
                <Bell className="h-5 w-5 text-foreground" />
                <span className="absolute -right-1 -top-1 flex h-5 w-5 animate-pulse items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">
                  !
                </span>
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                className="w-80 rounded-md border border-border bg-secondary shadow-sm"
                sideOffset={5}
                align="end"
              >
                <DropdownMenu.Label className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
                  Violation Notice
                </DropdownMenu.Label>
                <div className="px-4 py-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-destructive" />
                    <div className="flex-1">
                      <p className="mb-2 text-sm font-semibold text-foreground">
                        Keyboard Violation Detected
                      </p>
                      <p className="text-xs text-muted-foreground">
                        A keyboard event was detected during your exam. Your exam has been paused
                        and is waiting for admin review. Please wait for their decision.
                      </p>
                    </div>
                  </div>
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}

        <NotificationDropdown />

        <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenu.Trigger asChild>
            <button className="flex items-center space-x-2 rounded-lg p-2 transition-colors hover:bg-muted">
              {user?.pictureUrl ? (
                <img
                  src={getAbsoluteImageUrl(user.pictureUrl)}
                  alt="Profile"
                  className="h-8 w-8 rounded-full border border-border object-cover"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.style.display = 'none';
                    target.nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : null}
              <UserIcon
                className={`h-8 w-8 rounded-full bg-primary/10 p-1.5 text-primary ${user?.pictureUrl ? 'hidden' : 'block'}`}
              />
              <div className="hidden text-left md:block">
                <p className="truncate text-sm font-medium text-foreground">
                  {user?.name || 'Student'}
                </p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="w-56 rounded-md border border-border bg-secondary shadow-sm"
              sideOffset={5}
            >
              <DropdownMenu.Label className="px-3 py-2 text-xs text-muted-foreground">
                My Account
              </DropdownMenu.Label>
              <DropdownMenu.Item asChild>
                <Link
                  href="/student/settings"
                  className="block px-3 py-2 text-sm text-foreground hover:bg-muted"
                >
                  Profile
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="h-px bg-border" />
              <DropdownMenu.Item
                onSelect={logout}
                className="block w-full cursor-pointer px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
              >
                Logout
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
