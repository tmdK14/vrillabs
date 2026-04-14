require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');

// ── Startup validation ────────────────────────────────────────────────────────

const REQUIRED_ENV = ['DATABASE_URL', 'ADMIN_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`[startup] Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

if (!process.env.CORS_ORIGIN && process.env.NODE_ENV === 'production') {
  console.error('[startup] CORS_ORIGIN must be set in production');
  process.exit(1);
}

console.log('Starting server...');
console.log('PORT:', process.env.PORT);
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('ANTHROPIC_API_KEY set:', !!process.env.ANTHROPIC_API_KEY);
console.log('ANTHROPIC_API_KEY length:', process.env.ANTHROPIC_API_KEY?.length ?? 0);

// Run DB migrations before starting the server
const { runMigrations } = require('./db/migrate');
runMigrations().catch((err) => {
  console.error('[startup] Migration failed:', err.message);
  process.exit(1);
});

const app = express();

// Trust the first proxy hop (Railway / any reverse proxy).
// Required for express-rate-limit to correctly read X-Forwarded-For.
app.set('trust proxy', 1);

// ── Security headers ──────────────────────────────────────────────────────────

app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim()).filter(Boolean)
  : [];

app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : false,
  credentials: false,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body parsers ──────────────────────────────────────────────────────────────

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));

// ── Health checks ─────────────────────────────────────────────────────────────

app.get('/',       (_req, res) => res.status(200).send('OK'));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

// ── Routes ────────────────────────────────────────────────────────────────────

app.use(require('./routes/auth'));
app.use(require('./routes/upload'));
app.use(require('./routes/submission'));
app.use(require('./routes/analysis'));
app.use(require('./routes/payment'));
app.use(require('./routes/admin'));

// ── Global error handler ──────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error('[unhandled error]', err.message, err.stack);

  const message = process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : (err.message || 'Internal server error');

  res.status(err.statusCode || err.status || 500).json({ error: message });
});

// ── Bind port ─────────────────────────────────────────────────────────────────

const PORT   = process.env.PORT || 4000;
const server = app.listen(PORT, () => {
  console.log(`[server] Listening on port ${PORT}`);
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────

function shutdown(signal) {
  console.log(`[server] ${signal} received — shutting down gracefully`);
  server.close(() => {
    console.log('[server] HTTP server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// ── Safety nets ───────────────────────────────────────────────────────────────

process.on('uncaughtException', (err) => {
  console.error('[CRITICAL] uncaughtException:', err.message, err.stack);
  shutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  console.error('[CRITICAL] unhandledRejection:', reason);
  shutdown('unhandledRejection');
});

// ── Discord bot — fire-and-forget ─────────────────────────────────────────────

const { initDiscord } = require('./services/discordService');

initDiscord()
  .then(() => console.log('[discord] Bot ready'))
  .catch((err) => console.warn('[discord] Init failed (non-fatal):', err.message));
