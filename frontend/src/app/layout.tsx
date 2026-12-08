import type { Metadata } from 'next';
import { Inter, Poppins, IBM_Plex_Sans, Newsreader } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '@/providers/auth-context';
import { ConfirmationProvider } from '@/providers/confirmation-context';
import { ToastProvider } from '@/providers/toast-context';
import { ThemeProvider } from '@/providers/theme-context';
import { ViolationNotificationProvider } from '@/providers/violation-notification-context';
import { NotificationProvider } from '@/providers/global-notification-context';
import ConsoleErrorSuppressor from '@/components/common/console-error-suppressor';

const poppins = Poppins({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-poppins',
  weight: ['400', '600', '700'],
  preload: false,
});

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  preload: false,
});

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-plex-sans',
  preload: false,
});

const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-newsreader',
  preload: false,
});

const alanSans = localFont({
  src: '../../public/fonts/AlanSansRegular.ttf',
  display: 'swap',
  variable: '--font-alan-sans',
  preload: false,
});
const aerospace = localFont({
  src: '../../public/fonts/Aerospace.ttf',
  display: 'swap',
  variable: '--font-aerospace',
  preload: false,
});

/**
 * Page metadata shared by every route, including the site title, description,
 * favicon, and crawler directives.
 */
export const metadata: Metadata = {
  title: 'ShadowCoders',
  description: 'A Platform which takes your skills to whole another level',
  icons: {
    icon: '/images/logo.png',
    shortcut: '/images/logo.png',
    apple: '/images/logo.png',
  },
  other: {
    // Keep the platform out of search indexes, including preview and LAN deployments.
    'x-robots-tag': 'noindex, nofollow',
  },
};

/**
 * Root App Router layout. Registers the font CSS variables on `<body>` and
 * wraps every page in the global auth, theme, confirmation, toast, violation,
 * and notification providers.
 *
 * @param props - Component props.
 * @param props.children - Route content rendered inside the provider stack.
 * @returns The document shell for the whole application.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before paint to avoid a light flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.remove('light','dark');r.classList.add(d?'dark':'light');r.style.colorScheme=d?'dark':'light';}catch(e){}`,
          }}
        />
        {/* Feature Policy - suppress warnings for unsupported features */}
        <meta httpEquiv="Permissions-Policy" content="identity-credentials-get=()" />
      </head>
      <body
        className={`${poppins.variable} ${inter.variable} ${plexSans.variable} ${newsreader.variable} ${alanSans.variable} ${aerospace.variable}`}
      >
        <ConsoleErrorSuppressor />
        <AuthProvider>
          <ThemeProvider>
            <ConfirmationProvider>
              <ToastProvider>
                <ViolationNotificationProvider>
                  <NotificationProvider>{children}</NotificationProvider>
                </ViolationNotificationProvider>
              </ToastProvider>
            </ConfirmationProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
