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
  // Header keamanan, CSP ber-nonce, dan Cache-Control /_server/* dipasang di
  // src/start-middleware.ts karena handler milik solid-start tidak memakai
  // routing.headers Void saat deploy native Cloudflare.
});
