import type { StartMiddleware } from '@solidjs/vite-plugin';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

const connectSrc = import.meta.env.DEV
  ? "connect-src 'self' ws://localhost:* ws://127.0.0.1:*"
  : "connect-src 'self'";

const startMiddleware: StartMiddleware = async (event, next) => {
  const nonce = crypto.randomUUID();
  event.nonce = nonce;
  const response = await next();
  for (const [name, value] of Object.entries(securityHeaders)) response.headers.set(name, value);
  response.headers.set('Content-Security-Policy', [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '));
  if (new URL(event.request.url).pathname.startsWith('/_server/'))
    response.headers.set('Cache-Control', 'private, no-store');
  return response;
};

export default startMiddleware;
