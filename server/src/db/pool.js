const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  // Supabase's pooler closes idle connections, so drop ours first and
  // keep TCP alive; fail fast instead of hanging when the DB is unreachable
  keepAlive:               true,
  idleTimeoutMillis:       10_000,
  connectionTimeoutMillis: 10_000,
});

// An idle connection dropped by the DB host is not fatal: pg removes it
// and opens a new one on the next query. Log only.
pool.on('error', (err) => {
  console.error('Unexpected error on idle client (continuing):', err.message);
});

module.exports = pool;
