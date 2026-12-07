'use client';

import { ClipboardCheck, FileText, Gift, LayoutDashboard, Settings } from 'lucide-react';

import { AppSidebar, type SidebarLink } from '@/components/layout/app-sidebar';

const links: SidebarLink[] = [
  { name: 'Dashboard', href: '/student/dashboard', icon: LayoutDashboard },
  { name: 'My Exams', href: '/student/exams', icon: FileText },
  { name: 'Results', href: '/student/results', icon: ClipboardCheck },
  { name: 'Redeem', href: '/student/redeem', icon: Gift },
  { name: 'Settings', href: '/student/settings', icon: Settings },
];

/**
 * Student sidebar configuration for the shared portal shell.
 *
 * @returns The student navigation sidebar.
 */
export default function StudentSidebar() {
  return <AppSidebar links={links} sectionLabel="Navigate" fallbackName="Student" />;
}
