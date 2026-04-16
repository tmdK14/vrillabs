require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { runMigrations } = require('./db/migrate');
const { initDiscord } = require('./services/discordService');

const REQUIRED_ENV = [
  'DATABASE_URL',
  'ADMIN_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'USER_API_TOKEN_SECRET',
  'INTERNAL_API_SECRET',
  'ANTHROPIC_API_KEY',
  'ETH_WALLET',
  'SOL_WALLET',
  'ETHERSCAN_API_KEY',
  'RESEND_API_KEY',
];

for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`[startup] Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

// Diagnostic: log hash of USER_API_TOKEN_SECRET so we can compare with Vercel
{
  const crypto = require('crypto');
  const s = process.env.USER_API_TOKEN_SECRET || '';
  const h = crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
  console.log(`[startup] build-marker=ctx-debug-v3 USER_API_TOKEN_SECRET len: ${s.length} hash8: ${h}`);
}

if (!process.env.CORS_ORIGIN && process.env.NODE_ENV === 'production') {
  console.error('[startup] CORS_ORIGIN must be set in production');
  process.exit(1);
}

const app = express();
let server = null;

app.set('trust proxy', 1);
app.use(helmet());

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];

app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : false,
  credentials: false,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
}));

// Explicitly handle preflight for all routes so long-running direct calls
// (analysis, PDF) get their CORS headers before the browser blocks them.
app.options('*', cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : false,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
}));

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));

app.get('/', (_req, res) => res.status(200).send('OK'));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

// Diagnostic request logger — prints every incoming request so we can verify
// which ones reach the Express app and whether headers are intact.
app.use((req, _res, next) => {
  if (req.path.startsWith('/user/') || req.path === '/health' || req.path === '/') {
    const authHdr = req.headers.authorization;
    console.log(`[req] ${req.method} ${req.path} | auth_present: ${!!authHdr} | auth_prefix: ${authHdr ? String(authHdr).slice(0, 10) : 'none'}`);
  }
  next();
});

app.use(require('./routes/auth'));
app.use(require('./routes/upload'));
app.use(require('./routes/submission'));
app.use(require('./routes/analysis'));
app.use(require('./routes/payment'));
app.use('/admin', require('./routes/admin'));
app.use(require('./routes/user'));

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || err.status || 500;
  const publicMessage = process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : (err.message || 'Internal server error');

  console.error('[unhandled error]', err.message);
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    console.error(err.stack);
  }

  res.status(statusCode).json({ error: publicMessage });
});

function shutdown(signal) {
  console.log(`[server] ${signal} received - shutting down gracefully`);

  if (!server) {
    process.exit(0);
  }

  server.close(() => {
    console.log('[server] HTTP server closed');
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  console.error('[CRITICAL] uncaughtException:', err.message);
  if (err.stack) {
    console.error(err.stack);
  }
  shutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error('[warn] unhandledRejection:', message);
});

async function start() {
  console.log('Starting server...');
  console.log('PORT:', process.env.PORT);
  console.log('NODE_ENV:', process.env.NODE_ENV);

  await runMigrations();

  const port = process.env.PORT || 4000;
  server = app.listen(port, () => {
    console.log(`[server] Listening on port ${port}`);
  });

  initDiscord()
    .then(() => console.log('[discord] Bot ready'))
    .catch((err) => console.warn('[discord] Init failed (non-fatal):', err.message));
}

start().catch((err) => {
  console.error('[startup] Fatal error:', err.message);
  process.exit(1);
});
