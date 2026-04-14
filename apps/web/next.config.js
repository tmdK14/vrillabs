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
          // Heli.io (MoonPay Commerce) widget loads scripts from cdn.hel.io
          // and opens a payment iframe from app.hel.io / moonpay.com.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.hel.io https://app.hel.io",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.hel.io https://app.hel.io",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src 'self' https://*.hel.io https://*.moonpay.com",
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
