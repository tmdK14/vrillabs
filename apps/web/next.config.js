/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // ── X-Frame-Options ──────────────────────────────────────────────
          // Prevents clickjacking by blocking the site from being embedded in iframes.
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },

          // ── Content Security Policy ───────────────────────────────────────
          // Privy's embedded wallet runs inside an iframe served from privy.io.
          // frame-src must allow auth.privy.io and verify.privy.io.
          // script-src must allow 'unsafe-eval' and 'unsafe-inline' for Next.js + wallet SDKs.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src 'self' https://auth.privy.io https://verify.privy.io",
              "worker-src blob:",
            ].join('; '),
          },

          // ── Other security headers ────────────────────────────────────────
          { key: 'X-Content-Type-Options',    value: 'nosniff' },
          { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
