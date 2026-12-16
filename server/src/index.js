require('dotenv').config();
const pool = require('./db/pool');
const app  = require('./app');
const { init }       = require('./db/init');
const { migrate }    = require('../db/migrate');
const { warmCache }      = require('./routes/dashboard');
const { warmChartCache } = require('./routes/coins');
const { verifySmtp }     = require('./routes/auth');

const PORT = process.env.PORT || 5000;

// Log instead of crashing on stray async errors
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));

// Retry the DB a few times instead of exiting on the first failure
async function connectDb(retries = 5) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      console.log('✓ Database connected');
      return true;
    } catch (err) {
      console.error(`✗ Database connection failed (${i}/${retries}):`, err.message);
      await new Promise(r => setTimeout(r, 2000 * i)); // backoff: 2s, 4s, 6s...
    }
  }
  return false;
}

async function start() {
  const dbOk = await connectDb();
  if (!dbOk) console.error('  DB still unreachable — starting anyway; /health will report db: disconnected');

  try {
    await init();
  } catch (err) {
    console.error('✗ DB init error (continuing):', err.message);
  }

  try {
    await migrate();
  } catch (err) {
    console.error('✗ DB migration error (continuing):', err.message);
  }

  // Warm coin price + news cache so first user request is instant
  warmCache().then(() => console.log('✓ Dashboard cache warmed')).catch(err => {
    console.warn('⚠ Dashboard cache warmup failed (non-fatal):', err.message);
  });

  // Seed chart cache with synthetic data instantly (no network calls)
  warmChartCache();
  console.log('✓ Chart cache seeded with synthetic data');

  // Verify SMTP connection (non-blocking)
  verifySmtp().catch(() => {});

  app.listen(PORT, () => console.log(`✓ Server running on http://localhost:${PORT}`));
}

start();
