import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

const db = new Database('data/test-investment.db');
db.pragma('journal_mode = WAL');

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    account_type TEXT DEFAULT 'VIRTUAL',
    broker TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS currency_accounts (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    currency TEXT NOT NULL,
    initial_balance REAL DEFAULT 0,
    current_balance REAL,
    as_of DATETIME,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
  )
`);

db.exec(`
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
    transaction_date DATETIME NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id),
    FOREIGN KEY (currency_acct_id) REFERENCES currency_accounts(id)
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS positions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    symbol TEXT NOT NULL,
    shares REAL NOT NULL,
    avg_cost REAL NOT NULL,
    currency TEXT NOT NULL,
    last_price REAL,
    last_updated DATETIME,
    total_cost REAL,
    market_value REAL,
    unrealized_pnl REAL,
    unrealized_return REAL,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS exchange_rates (
    id TEXT PRIMARY KEY,
    from_currency TEXT NOT NULL,
    to_currency TEXT NOT NULL,
    rate REAL NOT NULL,
    source TEXT DEFAULT 'Central Bank',
    fetched_at DATETIME NOT NULL,
    valid_until DATETIME
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS stock_prices (
    id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    price REAL NOT NULL,
    currency TEXT NOT NULL,
    fetched_at DATETIME NOT NULL,
    previous_close REAL,
    change REAL
  )
`);

db.exec(`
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

db.exec(`
  CREATE TABLE IF NOT EXISTS user_settings (
    user_id TEXT PRIMARY KEY,
    default_currency TEXT DEFAULT 'TWD',
    benchmark_symbol TEXT,
    theme TEXT DEFAULT 'light',
    encryption_key_hint TEXT
  )
`);

// Clear existing data
db.prepare('DELETE FROM transactions').run();
db.prepare('DELETE FROM positions').run();
db.prepare('DELETE FROM currency_accounts').run();
db.prepare('DELETE FROM accounts').run();
db.prepare('DELETE FROM exchange_rates').run();
db.prepare('DELETE FROM stock_prices').run();
db.prepare('DELETE FROM daily_portfolio_snapshots').run();
db.prepare('DELETE FROM user_settings').run();

const now = new Date().toISOString();

// Create accounts
const accounts = [
  { id: uuidv4(), name: '永豐金', account_type: 'VIRTUAL', broker: '永豐金證券', notes: '主要台股帳戶' },
  { id: uuidv4(), name: '盈透', account_type: 'VIRTUAL', broker: 'IBKR', notes: '美股和港股帳戶' },
  { id: uuidv4(), name: 'Test Account', account_type: 'VIRTUAL', broker: null, notes: '測試用帳戶' },
];

const stmt = db.prepare(`
  INSERT INTO accounts (id, name, account_type, broker, notes, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

accounts.forEach(acc => {
  stmt.run(acc.id, acc.name, acc.account_type, acc.broker, acc.notes, now, now);
});

console.log('Created accounts:', accounts.map(a => a.name));

// Create currency accounts
const currencyAccounts = [
  // 永豐金 - TWD and USD
  { account_id: accounts[0].id, currency: 'TWD', initial_balance: 100000, current_balance: 100000 },
  { account_id: accounts[0].id, currency: 'USD', initial_balance: 0, current_balance: 0 },
  // 盈透 - USD and HKD
  { account_id: accounts[1].id, currency: 'USD', initial_balance: 5000, current_balance: 5000 },
  { account_id: accounts[1].id, currency: 'HKD', initial_balance: 0, current_balance: 0 },
  // Test Account - TWD only
  { account_id: accounts[2].id, currency: 'TWD', initial_balance: 50000, current_balance: 50000 },
];

const caStmt = db.prepare(`
  INSERT INTO currency_accounts (id, account_id, currency, initial_balance, current_balance, as_of)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const createdCurrencyAccounts = [];
currencyAccounts.forEach(ca => {
  const id = uuidv4();
  caStmt.run(id, ca.account_id, ca.currency, ca.initial_balance, ca.current_balance, now);
  createdCurrencyAccounts.push({ id, ...ca });
});

console.log('Created currency accounts:', createdCurrencyAccounts.map(ca => `${ca.currency} (${ca.account_id})`));

// Create transactions
const transactions = [
  // Deposit 100000 TWD to 永豐金
  {
    id: uuidv4(),
    account_id: accounts[0].id,
    currency_acct_id: createdCurrencyAccounts[0].id,
    type: 'DEPOSIT',
    symbol: null,
    shares: null,
    price: null,
    currency: 'TWD',
    total_amount: 100000,
    fee: 0,
    exchange_rate: 1,
    transaction_date: '2026-01-01T10:00:00Z',
    notes: '初始資金',
  },
  // Deposit 5000 USD to 盈透
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    currency_acct_id: createdCurrencyAccounts[2].id,
    type: 'DEPOSIT',
    symbol: null,
    shares: null,
    price: null,
    currency: 'USD',
    total_amount: 5000,
    fee: 0,
    exchange_rate: 1,
    transaction_date: '2026-01-02T10:00:00Z',
    notes: '初始資金',
  },
  // BUY 10 shares AAPL @ 150 USD
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    currency_acct_id: createdCurrencyAccounts[2].id,
    type: 'BUY',
    symbol: 'AAPL',
    shares: 10,
    price: 150,
    currency: 'USD',
    total_amount: 1500,
    fee: 5,
    exchange_rate: 1,
    transaction_date: '2026-01-03T10:00:00Z',
    notes: '買入蘋果股票',
  },
  // BUY 100 shares 0700.HK @ 350 HKD
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    currency_acct_id: createdCurrencyAccounts[3].id,
    type: 'BUY',
    symbol: '0700.HK',
    shares: 100,
    price: 350,
    currency: 'HKD',
    total_amount: 35000,
    fee: 50,
    exchange_rate: 1,
    transaction_date: '2026-01-04T10:00:00Z',
    notes: '買入騰訊',
  },
  // SELL 5 shares AAPL @ 160 USD
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    currency_acct_id: createdCurrencyAccounts[2].id,
    type: 'SELL',
    symbol: 'AAPL',
    shares: 5,
    price: 160,
    currency: 'USD',
    total_amount: 800,
    fee: 5,
    exchange_rate: 1,
    transaction_date: '2026-01-10T10:00:00Z',
    notes: '賣出部分蘋果股票',
  },
];

const txStmt = db.prepare(`
  INSERT INTO transactions (id, account_id, currency_acct_id, type, symbol, shares, price, currency, total_amount, fee, exchange_rate, transaction_date, notes, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

transactions.forEach(tx => {
  txStmt.run(
    tx.id, tx.account_id, tx.currency_acct_id, tx.type, tx.symbol, tx.shares, tx.price,
    tx.currency, tx.total_amount, tx.fee, tx.exchange_rate, tx.transaction_date, tx.notes, now
  );
});

console.log('Created transactions:', transactions.length);

// Update currency account balances after transactions
db.prepare(`
  UPDATE currency_accounts SET current_balance = current_balance + 100000 WHERE id = ?
`).run(createdCurrencyAccounts[0].id); // TWD deposit

db.prepare(`
  UPDATE currency_accounts SET current_balance = current_balance - 1500 - 5 + 800 - 5 WHERE id = ?
`).run(createdCurrencyAccounts[2].id); // USD: deposit - buy fee + sell - sell fee

db.prepare(`
  UPDATE currency_accounts SET current_balance = current_balance - 35000 - 50 WHERE id = ?
`).run(createdCurrencyAccounts[3].id); // HKD: buy - fee

// Create positions
const positions = [
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    symbol: 'AAPL',
    shares: 5,
    avg_cost: 150,
    currency: 'USD',
    last_price: 160,
    total_cost: 750,
    market_value: 800,
    unrealized_pnl: 50,
    unrealized_return: 6.67,
  },
  {
    id: uuidv4(),
    account_id: accounts[1].id,
    symbol: '0700.HK',
    shares: 100,
    avg_cost: 350,
    currency: 'HKD',
    last_price: 360,
    total_cost: 35000,
    market_value: 36000,
    unrealized_pnl: 1000,
    unrealized_return: 2.86,
  },
];

const posStmt = db.prepare(`
  INSERT INTO positions (id, account_id, symbol, shares, avg_cost, currency, last_price, last_updated, total_cost, market_value, unrealized_pnl, unrealized_return)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

positions.forEach(pos => {
  posStmt.run(
    pos.id, pos.account_id, pos.symbol, pos.shares, pos.avg_cost, pos.currency,
    pos.last_price, now, pos.total_cost, pos.market_value, pos.unrealized_pnl, pos.unrealized_return
  );
});

console.log('Created positions:', positions.map(p => `${p.symbol} (${p.shares} shares)`));

// Create exchange rates
const exchangeRates = [
  { from_currency: 'USD', to_currency: 'TWD', rate: 32.15, source: 'Central Bank' },
  { from_currency: 'HKD', to_currency: 'TWD', rate: 4.12, source: 'Central Bank' },
  { from_currency: 'CNY', to_currency: 'TWD', rate: 4.45, source: 'Central Bank' },
  { from_currency: 'EUR', to_currency: 'TWD', rate: 34.85, source: 'Central Bank' },
];

const erStmt = db.prepare(`
  INSERT INTO exchange_rates (id, from_currency, to_currency, rate, source, fetched_at, valid_until)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
exchangeRates.forEach(er => {
  erStmt.run(uuidv4(), er.from_currency, er.to_currency, er.rate, er.source, now, validUntil);
});

console.log('Created exchange rates:', exchangeRates.map(er => `${er.from_currency}/${er.to_currency}: ${er.rate}`));

// Create stock prices
const stockPrices = [
  { symbol: 'AAPL', price: 160, currency: 'USD', previous_close: 158, change: 1.27 },
  { symbol: '0700.HK', price: 360, currency: 'HKD', previous_close: 355, change: 1.41 },
  { symbol: '2330.TW', price: 1050, currency: 'TWD', previous_close: 1040, change: 0.96 },
];

const spStmt = db.prepare(`
  INSERT INTO stock_prices (id, symbol, price, currency, fetched_at, previous_close, change)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

stockPrices.forEach(sp => {
  spStmt.run(uuidv4(), sp.symbol, sp.price, sp.currency, now, sp.previous_close, sp.change);
});

console.log('Created stock prices:', stockPrices.map(sp => `${sp.symbol}: ${sp.price} ${sp.currency}`));

// Create daily snapshots for 30 days
const snapshots = [];
const baseDate = new Date();
baseDate.setDate(baseDate.getDate() - 30);

for (let i = 0; i < 30; i++) {
  const snapshotDate = new Date(baseDate);
  snapshotDate.setDate(snapshotDate.getDate() + i);
  const snapshotDateStr = snapshotDate.toISOString().split('T')[0];
  
  // Simulate portfolio growth
  const baseValue = 150000 + (i * 1000) + (Math.random() * 5000);
  const cashTwd = 100000 + (i * 50);
  const stockValueTwd = baseValue - cashTwd;
  const benchmarkValue = 100 * (1 + (i * 0.003));
  const benchmarkReturn = ((benchmarkValue - 100) / 100) * 100;

  db.prepare(`
    INSERT INTO daily_portfolio_snapshots (id, snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value, benchmark_return)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), snapshotDateStr, baseValue, cashTwd, stockValueTwd, benchmarkValue, benchmarkReturn);
  
  snapshots.push({ date: snapshotDateStr, total_value_twd: baseValue });
}

console.log('Created daily snapshots:', snapshots.length, 'days');

// Create user settings
db.prepare(`
  INSERT INTO user_settings (user_id, default_currency, benchmark_symbol, theme, encryption_key_hint)
  VALUES (?, ?, ?, ?, ?)
`).run('default', 'TWD', null, 'light', null);

console.log('\n✅ Test database created successfully!');
console.log('\nSummary:');
console.log(`- Accounts: ${accounts.length}`);
console.log(`- Currency Accounts: ${currencyAccounts.length}`);
console.log(`- Transactions: ${transactions.length}`);
console.log(`- Positions: ${positions.length}`);
console.log(`- Exchange Rates: ${exchangeRates.length}`);
console.log(`- Stock Prices: ${stockPrices.length}`);
console.log(`- Daily Snapshots: ${snapshots.length}`);

db.close();
