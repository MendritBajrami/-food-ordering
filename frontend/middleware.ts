import { NextRequest, NextResponse } from 'next/server';

const apiOrigin = process.env.NEXT_PUBLIC_API_URL
  ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/?$/, '')
  : 'https://food-ordering-production-056320cf.up.railway.app';

export function middleware(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== 'production';
  const wsOrigin = apiOrigin.replace(/^http/, 'ws');

  // NOTE: nonce-based script CSP requires Next.js nonce plumbing across all
  // rendered scripts. We keep a strict policy but allow inline scripts so the
  // app hydrates reliably; the main XSS defense is HttpOnly cookie auth +
  // CSRF checks + no dangerouslySetInnerHTML in the app.
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin} ${wsOrigin} http://localhost:5000 ws://localhost:5000 http://127.0.0.1:5000`,
    "manifest-src 'self'",
    "media-src 'self'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  const response = NextResponse.next();
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    // Skip Next internals and static files
    {
      source: '/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
