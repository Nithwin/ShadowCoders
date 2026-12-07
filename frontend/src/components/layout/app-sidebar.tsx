'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  User as UserIcon,
  X,
  type LucideIcon,
} from 'lucide-react';

import { cn, getAbsoluteImageUrl } from '@/lib/utils';
import { useAuth } from '@/providers/auth-context';

/** A single navigation entry rendered by {@link AppSidebar}. */
export interface SidebarLink {
  /** Visible label. */
  name: string;
  /** Route destination. */
  href: string;
  /** Icon rendered next to the label. */
  icon: LucideIcon;
}

/** Props accepted by {@link AppSidebar}. */
export interface AppSidebarProps {
  /** Navigation links shown in the sidebar. */
  links: SidebarLink[];
  /** Small label above the links. */
  sectionLabel?: string;
  /** Name shown when the auth user has no display name. */
  fallbackName?: string;
}

const COLLAPSE_KEY = 'sidebar-collapsed';

/**
 * Shared portal sidebar with a persisted desktop collapse mode and a mobile
 * drawer. The same component renders for both the admin and student areas so
 * spacing, active states, and responsive behavior stay identical.
 *
 * @param props - Component props.
 * @param props.links - Navigation entries.
 * @param props.sectionLabel - Optional label above the navigation.
 * @param props.fallbackName - Fallback display name for the account block.
 * @returns The sidebar and its mobile controls.
 */
export function AppSidebar({
  links,
  sectionLabel = 'Navigate',
  fallbackName = 'Member',
}: AppSidebarProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === 'true');
  }, []);

  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_KEY, String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className={cn(
          'fixed left-3 top-3 z-[60] h-10 w-10 items-center justify-center rounded-lg border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm lg:hidden',
          mobileOpen ? 'hidden' : 'inline-flex',
        )}
        aria-label="Open sidebar"
      >
        <Menu className="h-5 w-5" />
      </button>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <aside
        aria-label="Sidebar navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[transform,width] duration-300 ease-out',
          'lg:static lg:translate-x-0',
          collapsed ? 'lg:w-[5.5rem]' : 'lg:w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 px-3">
          <Link
            href={pathname.startsWith('/admin') ? '/admin/dashboard' : '/student/dashboard'}
            className="flex min-w-0 items-center gap-2.5"
          >
            <Image
              src="/images/logo.png"
              alt="ShadowCoders"
              width={36}
              height={36}
              priority
              className="h-9 w-9 shrink-0"
            />
            <span
              className={cn(
                'truncate font-alan-sans text-lg font-bold tracking-tight',
                collapsed && 'lg:hidden',
              )}
            >
              ShadowCoders
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="ml-auto hidden h-8 w-8 items-center justify-center rounded-md text-sidebar-muted transition-colors hover:bg-sidebar-active/10 hover:text-sidebar-foreground lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-sidebar-muted hover:text-sidebar-foreground lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col px-2 pb-3">
          <p
            className={cn(
              'px-3 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted',
              collapsed && 'lg:hidden',
            )}
          >
            {sectionLabel}
          </p>

          <div className="custom-scrollbar flex-1 space-y-1 overflow-y-auto">
            {links.map((link) => {
              const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  title={collapsed ? link.name : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    collapsed && 'lg:justify-center lg:px-0',
                    isActive
                      ? 'bg-sidebar-active text-sidebar-active-foreground shadow-sm'
                      : 'text-sidebar-muted hover:bg-sidebar-active/10 hover:text-sidebar-foreground',
                  )}
                >
                  <link.icon className="h-5 w-5 shrink-0" />
                  <span className={cn('truncate', collapsed && 'lg:hidden')}>{link.name}</span>
                </Link>
              );
            })}
          </div>

          <div className="mt-3 shrink-0 border-t border-sidebar-border pt-3">
            <div
              className={cn(
                'flex items-center gap-2 rounded-lg px-2 py-2',
                collapsed && 'lg:justify-center lg:px-0',
              )}
            >
              {user?.pictureUrl ? (
                <img
                  src={getAbsoluteImageUrl(user.pictureUrl)}
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-full border border-sidebar-border object-cover"
                />
              ) : (
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-active/10 text-sidebar-foreground">
                  <UserIcon className="h-4 w-4" />
                </span>
              )}
              <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
                <p className="truncate text-sm font-semibold">{user?.name || fallbackName}</p>
                <p className="truncate text-[11px] text-sidebar-muted">{user?.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title={collapsed ? 'Logout' : undefined}
              className={cn(
                'mt-1 flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10',
                collapsed && 'lg:justify-center lg:px-0',
              )}
            >
              <LogOut className="h-5 w-5 shrink-0" />
              <span className={cn(collapsed && 'lg:hidden')}>Logout</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}
