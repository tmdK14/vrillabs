require('dotenv').config();

const express = require('express');
const cors    = require('cors');

// ── Startup debug ─────────────────────────────────────────────────────────────

console.log('Starting server...');
console.log('PORT:', process.env.PORT);
console.log('NODE_ENV:', process.env.NODE_ENV);

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(cors({
  origin:      process.env.CORS_ORIGIN || '*',
  credentials: false,          // must be false when origin is '*'
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Health checks ─────────────────────────────────────────────────────────────

app.get('/',       (_req, res) => res.status(200).send('OK'));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', ts: new Date().toISOString() }));

// ── Routes ────────────────────────────────────────────────────────────────────

app.use(require('./routes/upload'));
app.use(require('./routes/submission'));
app.use(require('./routes/admin'));

// ── Global error handler ──────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[unhandled error]', err.message);
  res.status(err.statusCode || err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── Bind port SYNCHRONOUSLY — must happen before any async work ───────────────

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
  // Force-exit if close hangs beyond 10 s
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// ── Safety nets ───────────────────────────────────────────────────────────────

process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err.message);
  // Keep running — do not exit
});

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
  // Keep running — do not exit
});

// ── Discord bot — fire-and-forget, NEVER blocks the server ───────────────────

const { initDiscord } = require('./services/discordService');

initDiscord()
  .then(() => console.log('[discord] Bot ready'))
  .catch((err) => console.warn('[discord] Init failed (non-fatal):', err.message));
