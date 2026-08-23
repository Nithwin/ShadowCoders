import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Proxy function runs on every matched request
export function proxy(request: NextRequest) {
  // Check both 'refresh_token' (Go backend standard) and 'refreshToken'
  const refreshToken = request.cookies.get('refresh_token') || request.cookies.get('refreshToken');
  const { pathname } = request.nextUrl;

  // --- Protection Logic ---
  // 1. If user is NOT logged in (no refresh token cookie)
  //    AND is trying to access a protected portal...
  if (!refreshToken && (pathname.startsWith('/admin') || pathname.startsWith('/student'))) {
    // ...redirect them to the login page.
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // 2. Allow all other requests to continue
  return NextResponse.next();
}

// --- Config ---
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
