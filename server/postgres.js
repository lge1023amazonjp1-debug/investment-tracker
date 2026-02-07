import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

// PostgreSQL connection pool for serverless/Railway compatibility
let pool = null;

export function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10, // Max connections in pool (suitable for Railway free tier)
      idleTimeoutMillis: 10000, // Close idle connections after 10 seconds
      connectionTimeoutMillis: 5000, // Fail if can't connect within 5 seconds
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    });

    pool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL client', err);
    });
  }
  return pool;
}

// Initialize database tables
export async function initTables() {
  const client = await getPool().connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        account_type TEXT DEFAULT 'VIRTUAL',
        broker TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS currency_accounts (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        currency TEXT NOT NULL,
        initial_balance REAL DEFAULT 0,
        current_balance REAL,
        as_of TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        currency_acct_id TEXT NOT NULL,
        type TEXT CHECK(type IN ('BUY', 'SELL', 'DEPOSIT', 'WITHDRAWAL')),
        symbol TEXT,
        shares REAL,
        price REAL,
        currency TEXT,
        total_amount REAL,
        fee REAL DEFAULT 0,
        exchange_rate REAL,
        transaction_date TIMESTAMP NOT NULL,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES accounts(id),
        FOREIGN KEY (currency_acct_id) REFERENCES currency_accounts(id)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS positions (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        symbol TEXT NOT NULL,
        shares REAL NOT NULL,
        avg_cost REAL NOT NULL,
        currency TEXT NOT NULL,
        last_price REAL,
        last_updated TIMESTAMP,
        total_cost REAL,
        market_value REAL,
        unrealized_pnl REAL,
        unrealized_return REAL,
        FOREIGN KEY (account_id) REFERENCES accounts(id)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS exchange_rates (
        id TEXT PRIMARY KEY,
        from_currency TEXT NOT NULL,
        to_currency TEXT NOT NULL,
        rate REAL NOT NULL,
        source TEXT DEFAULT 'Central Bank',
        fetched_at TIMESTAMP NOT NULL,
        valid_until TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS stock_prices (
        id TEXT PRIMARY KEY,
        symbol TEXT NOT NULL,
        price REAL NOT NULL,
        currency TEXT NOT NULL,
        fetched_at TIMESTAMP NOT NULL,
        previous_close REAL,
        change REAL
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS daily_portfolio_snapshots (
        id TEXT PRIMARY KEY,
        snapshot_date DATE NOT NULL,
        total_value_twd REAL NOT NULL,
        cash_twd REAL NOT NULL,
        stock_value_twd REAL NOT NULL,
        benchmark_value REAL,
        benchmark_return REAL
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY,
        default_currency TEXT DEFAULT 'TWD',
        benchmark_symbol TEXT,
        theme TEXT DEFAULT 'light',
        encryption_key_hint TEXT
      )
    `);

    // Create indexes for better performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_transactions_symbol ON transactions(symbol);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_positions_account_id ON positions(account_id);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_date ON daily_portfolio_snapshots(snapshot_date);
    `);

    console.log('Database tables initialized successfully');
  } finally {
    client.release();
  }
}

// Helper function to execute queries
export async function query(text, params) {
  const pool = getPool();
  const start = Date.now();
  const result = await pool.query(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV !== 'production') {
    console.log('Executed query', { text: text.substring(0, 100), duration, rows: result.rowCount });
  }
  return result;
}

// Helper to get a client from the pool for transactions
export async function getClient() {
  return await getPool().connect();
}

// Close pool gracefully
export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
