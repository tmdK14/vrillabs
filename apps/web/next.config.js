/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  webpack(config, { isServer }) {
    if (!isServer) {
      // @solana/web3.js references Node.js built-ins that webpack 5 no longer
      // polyfills by default. Setting these to false tells webpack to provide
      // an empty shim so the browser bundle builds without errors.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs:      false,
        net:     false,
        tls:     false,
        crypto:  false,
        stream:  false,
        url:     false,
        zlib:    false,
        http:    false,
        https:   false,
        assert:  false,
        os:      false,
        path:    false,
        process: false,
      };
    }
    return config;
  },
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
