import { redirect } from 'next/navigation';

/**
 * Legacy profile route. Profile editing now lives inside the merged settings
 * page, so this route redirects to the profile tab.
 *
 * @returns Never returns; performs a redirect during rendering.
 */
export default function AdminProfilePage() {
  redirect('/admin/settings?tab=profile');
}
