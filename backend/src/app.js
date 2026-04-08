require('dotenv').config();

const express   = require('express');
const cors      = require('cors');
const { initDiscord } = require('./services/discordService');

// ── Startup debug ─────────────────────────────────────────────────────────────

console.log('Starting server...');
console.log('PORT:', process.env.PORT);
console.log('NODE_ENV:', process.env.NODE_ENV);

const app = express();

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(cors({
  origin:      process.env.CORS_ORIGIN || '*',
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Health checks ─────────────────────────────────────────────────────────────

// Railway root health check (required)
app.get('/', (_req, res) => res.status(200).send('API is running'));

// Detailed health check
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
  // Bind the port FIRST so Railway health checks pass immediately
  await new Promise((resolve) => {
    app.listen(PORT, () => {
      console.log(`[server] Listening on port ${PORT}`);
      resolve();
    });
  });

  // Discord bot initialises after the server is already accepting traffic
  try {
    await initDiscord();
  } catch (err) {
    console.warn('[startup] Discord bot failed to connect:', err.message);
    console.warn('[startup] Approval endpoint will still work but role assignment will fail.');
  }
}

start().catch((err) => {
  console.error('[startup] Fatal error:', err);
  // Do NOT call process.exit() — let Railway see the crash and restart
});
