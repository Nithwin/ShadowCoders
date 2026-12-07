import LandingNavbar from '@/features/landing/components/landing-navbar';
import HeroSection from '@/features/landing/components/hero-section';
import StatsSection from '@/features/landing/components/stats-section';
import DashboardPreview from '@/features/landing/components/dashboard-preview';
import FeaturesSection from '@/features/landing/components/features-section';
import HowItWorksSection from '@/features/landing/components/how-it-works-section';
import CTASection from '@/features/landing/components/cta-section';
import LandingFooter from '@/features/landing/components/landing-footer';

/**
 * Landing page composition. Renders the public marketing sections in order and
 * provides the shared background and text colours.
 *
 * @returns The complete landing page.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-900 dark:text-slate-100 overflow-x-hidden transition-colors duration-300">
      <LandingNavbar />
      <HeroSection />
      <StatsSection />
      <DashboardPreview />
      <FeaturesSection />
      <HowItWorksSection />
      <CTASection />
      <LandingFooter />
    </div>
  );
}
