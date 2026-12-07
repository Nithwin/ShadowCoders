/**
 * Full-screen spinner used by the login route while auth state is loading or
 * while an authenticated user is being redirected away from the form.
 *
 * @param props - Component props.
 * @param props.message - Status text shown beneath the spinner.
 * @returns The centered loading screen.
 */
export default function AuthStatusScreen({ message }: { message: string }) {
  return (
    <main className="flex-center min-h-screen bg-gray-100 dark:bg-zinc-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 dark:border-gray-100 mx-auto"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">{message}</p>
      </div>
    </main>
  );
}
