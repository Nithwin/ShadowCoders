import { redirect } from 'next/navigation';

/**
 * Legacy submissions overview. Exam submissions now live inside the exam
 * workspace, so this route redirects to the exam hub.
 *
 * @returns Never returns; performs a redirect during rendering.
 */
export default function AdminSubmissionsPage() {
  redirect('/admin/exams');
}
