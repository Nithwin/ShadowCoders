import { redirect } from 'next/navigation';

/**
 * Legacy student profile route. Profile editing now lives inside the merged
 * settings page.
 *
 * @returns Never returns; performs a redirect during rendering.
 */
export default function StudentProfilePage() {
  redirect('/student/settings');
}
