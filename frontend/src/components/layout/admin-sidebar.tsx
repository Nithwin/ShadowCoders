'use client';

import {
  Activity,
  AlertTriangle,
  ClipboardCheck,
  Code2,
  FileText,
  LayoutDashboard,
  RefreshCw,
  Settings,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';

import { AppSidebar, type SidebarLink } from '@/components/layout/app-sidebar';

const links: SidebarLink[] = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Exams', href: '/admin/exams', icon: FileText },
  { name: 'Templates', href: '/admin/templates', icon: ClipboardCheck },
  { name: 'Issue Reports', href: '/admin/reports', icon: AlertTriangle },
  { name: 'Submissions', href: '/admin/submissions', icon: ClipboardCheck },
  { name: 'Reattempts', href: '/admin/reattempts', icon: RefreshCw },
  { name: 'Orders', href: '/admin/orders', icon: ShoppingCart },
  { name: 'LeetCode Stats', href: '/admin/leetcode', icon: Code2 },
  { name: 'Users', href: '/admin/users', icon: UserIcon },
  { name: 'Resource Monitoring', href: '/admin/resources', icon: Activity },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
];

/**
 * Admin sidebar configuration for the shared portal shell.
 *
 * @returns The admin navigation sidebar.
 */
export default function AdminSidebar() {
  return <AppSidebar links={links} sectionLabel="Manage" fallbackName="Staff Member" />;
}
