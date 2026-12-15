const isProduction =
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID) ||
  Boolean(process.env.RENDER_EXTERNAL_URL) ||
  Boolean(process.env.RAILWAY_ENVIRONMENT) ||
  Boolean(process.env.RAILWAY_PUBLIC_DOMAIN) ||
  Boolean(process.env.VERCEL);

const ACCESS_COOKIE = 'fo_access';
const CSRF_COOKIE = 'fo_csrf';

function baseCookieOptions() {
  // Cross-site frontend (Vercel) -> backend (Render) requires SameSite=None; Secure.
  // On plain localhost HTTP dev we fall back to Lax/non-Secure.
  const secure = isProduction;
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
}

function accessCookieOptions() {
  return {
    ...baseCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}

function csrfCookieOptions() {
  const secure = isProduction;
  return {
    httpOnly: false, // readable by frontend to echo back as header
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function clearCookieOptions(httpOnly) {
  const secure = isProduction;
  return {
    httpOnly,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
}

module.exports = {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  accessCookieOptions,
  csrfCookieOptions,
  clearCookieOptions,
  isProduction,
};
