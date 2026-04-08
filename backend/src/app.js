require('dotenv').config();

const express   = require('express');
const cors      = require('cors');
const { initDiscord } = require('./services/discordService');

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Health check ──────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── Routes ────────────────────────────────────────────────────────────────────

app.use(require('./routes/upload'));
app.use(require('./routes/submission'));
app.use(require('./routes/admin'));

// ── Global error handler ──────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[unhandled error]', err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

// ── Startup ───────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 4000;

async function start() {
  // Connect Discord bot
  try {
    await initDiscord();
  } catch (err) {
    console.warn('[startup] Discord bot failed to connect:', err.message);
    console.warn('[startup] Approval endpoint will still work but role assignment will fail.');
  }

  app.listen(PORT, () => {
    console.log(`[server] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

start();
