-- PostgreSQL Database Schema for Investment Tracker
-- This script creates all necessary tables for the Investment Tracker application
-- Compatible with Neon PostgreSQL and Railway PostgreSQL

-- Drop existing tables (comment out for production)
-- DROP TABLE IF EXISTS transactions CASCADE;
-- DROP TABLE IF EXISTS positions CASCADE;
-- DROP TABLE IF EXISTS currency_accounts CASCADE;
-- DROP TABLE IF EXISTS accounts CASCADE;
-- DROP TABLE IF EXISTS exchange_rates CASCADE;
-- DROP TABLE IF EXISTS stock_prices CASCADE;
-- DROP TABLE IF EXISTS daily_portfolio_snapshots CASCADE;
-- DROP TABLE IF EXISTS user_settings CASCADE;

-- Accounts Table
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    account_type TEXT DEFAULT 'VIRTUAL',
    broker TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);

-- Currency Accounts Table
CREATE TABLE IF NOT EXISTS currency_accounts (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    currency TEXT NOT NULL,
    initial_balance REAL DEFAULT 0,
    current_balance REAL,
    as_of TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

-- Transactions Table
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
);

-- Positions Table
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
);

-- Exchange Rates Table
CREATE TABLE IF NOT EXISTS exchange_rates (
    id TEXT PRIMARY KEY,
    from_currency TEXT NOT NULL,
    to_currency TEXT NOT NULL,
    rate REAL NOT NULL,
    source TEXT DEFAULT 'Central Bank',
    fetched_at TIMESTAMP NOT NULL,
    valid_until TIMESTAMP
);

-- Stock Prices Table
CREATE TABLE IF NOT EXISTS stock_prices (
    id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    price REAL NOT NULL,
    currency TEXT NOT NULL,
    fetched_at TIMESTAMP NOT NULL,
    previous_close REAL,
    change REAL
);

-- Daily Portfolio Snapshots Table
CREATE TABLE IF NOT EXISTS daily_portfolio_snapshots (
    id TEXT PRIMARY KEY,
    snapshot_date DATE NOT NULL,
    total_value_twd REAL NOT NULL,
    cash_twd REAL NOT NULL,
    stock_value_twd REAL NOT NULL,
    benchmark_value REAL,
    benchmark_return REAL
);

-- User Settings Table
CREATE TABLE IF NOT EXISTS user_settings (
    user_id TEXT PRIMARY KEY,
    default_currency TEXT DEFAULT 'TWD',
    benchmark_symbol TEXT,
    theme TEXT DEFAULT 'light',
    encryption_key_hint TEXT
);

-- Create Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_symbol ON transactions(symbol);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_positions_account_id ON positions(account_id);
CREATE INDEX IF NOT EXISTS idx_positions_symbol ON positions(symbol);
CREATE INDEX IF NOT EXISTS idx_exchange_rates_currencies ON exchange_rates(from_currency, to_currency);
CREATE INDEX IF NOT EXISTS idx_snapshots_date ON daily_portfolio_snapshots(snapshot_date);
CREATE INDEX IF NOT EXISTS idx_stock_prices_symbol ON stock_prices(symbol);

-- Insert sample data (optional - for testing)
-- INSERT INTO accounts (id, name, account_type, broker, notes) VALUES
--   ('demo-account-1', 'Demo Account', 'VIRTUAL', 'Demo', 'Sample account for testing');
