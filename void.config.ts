import { defineConfig } from 'void/config';

export default defineConfig({
  inference: { framework: 'solid-start' },
  cloudflare: {
    name: 'kartu-stok',
    ratelimits: [
      { name: 'LOGIN_IP_LIMITER', namespace_id: '1001', simple: { limit: 30, period: 60 } },
      { name: 'LOGIN_USER_LIMITER', namespace_id: '1002', simple: { limit: 10, period: 60 } },
    ],
  },
  routing: {
    headers: {
      // CSP ber-nonce dipasang per request di src/start-middleware.ts.
      '/*': [
        'X-Content-Type-Options: nosniff',
        'X-Frame-Options: DENY',
        'Referrer-Policy: strict-origin-when-cross-origin',
        'Permissions-Policy: camera=(), microphone=(), geolocation=()',
        'Strict-Transport-Security: max-age=31536000; includeSubDomains',
      ],
      '/_server/*': ['Cache-Control: private, no-store'],
    },
  },
});
