import LandingPage from '@/features/landing/components/landing-page';

/**
 * Public home route. Delegates entirely to the landing feature so the route
 * file stays a thin entry point.
 *
 * @returns The marketing landing page.
 */
export default function Home() {
  return <LandingPage />;
}
