'use client';

import { useAuth } from '@/providers/auth-context';
import { User as UserIcon, ChevronDown } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import Link from 'next/link';
import { getAbsoluteImageUrl } from '@/lib/utils';
import NotificationDropdown from '@/components/ui/notification-dropdown';
import { ThemeToggle } from '@/components/ui/theme-toggle';

/**
 * Top bar for the admin shell with theme toggle, notifications and the account
 * dropdown.
 *
 * @returns The admin header.
 */
export default function AdminHeader() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="flex items-center justify-end gap-3 py-4 pl-14 pr-4 lg:pl-4 bg-secondary/95 dark:bg-background/90 border-b border-border h-16 sticky top-0 z-30 backdrop-blur-sm">
      <ThemeToggle />

      {/* General Notifications */}
      <NotificationDropdown />

      <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenu.Trigger asChild>
          <button className="flex items-center space-x-2 p-2 rounded-lg hover:bg-muted dark:hover:bg-muted transition-colors">
            {user?.pictureUrl ? (
              <img
                src={getAbsoluteImageUrl(user.pictureUrl)}
                alt="Profile"
                className="w-8 h-8 rounded-full border border-border object-cover"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  target.nextElementSibling?.classList.remove('hidden');
                }}
              />
            ) : null}
            <UserIcon
              className={`w-8 h-8 p-1.5 rounded-full bg-primary/20 text-foreground ${user?.pictureUrl ? 'hidden' : 'block'}`}
            />
            <div className="text-left hidden md:block">
              <p className="text-sm font-medium text-foreground truncate">
                {user?.name || 'Staff Member'}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <ChevronDown className="w-5 h-5 text-muted-foreground dark:text-muted-foreground" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="w-56 bg-secondary rounded-md shadow-lg border border-border dark:border-border"
            sideOffset={5}
          >
            <DropdownMenu.Label className="px-3 py-2 text-xs text-muted-foreground dark:text-muted-foreground">
              My Account
            </DropdownMenu.Label>
            <DropdownMenu.Item asChild>
              <Link
                href="/admin/settings?tab=profile"
                className="block px-3 py-2 text-sm text-foreground hover:bg-muted dark:hover:bg-muted"
              >
                Profile
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="h-px bg-muted dark:bg-border" />
            <DropdownMenu.Item
              onSelect={logout}
              className="block w-full text-left px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              Logout
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}
