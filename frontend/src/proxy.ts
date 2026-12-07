import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Redirects unauthenticated visitors away from protected portals.
 *
 * A missing refresh token is treated as logged out; role-based redirects are
 * handled client-side once the user profile loads.
 *
 * @param request - Incoming Next.js request.
 * @returns A redirect to `/login` for protected paths, otherwise the next
 * response.
 */
export function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get('refreshToken');
  const { pathname } = request.nextUrl;

  if (!refreshToken && (pathname.startsWith('/admin') || pathname.startsWith('/student'))) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Role-based redirects are handled client-side once the user profile loads.
  return NextResponse.next();
}

/** Paths the proxy should run on, excluding API routes and static assets. */
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
