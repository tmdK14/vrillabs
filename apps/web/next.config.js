/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },

  // Proxy all /backend/* requests to the Express API server-side.
  // This eliminates CORS completely — the browser hits the same-origin Next.js
  // server, which then forwards the request to the Express API.
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    return [
      {
        source: '/backend/:path*',
        destination: `${apiUrl}/:path*`,
      },
    ];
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

          // ── Content Security Policy ─────────────────────────────────────
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src 'self'",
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
