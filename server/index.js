import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Import PostgreSQL utilities
import { getPool, initTables, query, closePool } from './postgres.js';

const { Pool } = pg;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from dist folder (for Railway serving frontend)
app.use(express.static(path.join(__dirname, '../dist')));

// Initialize database on startup
initTables().catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});

// ============================================
// ACCOUNTS API
// ============================================

app.get('/api/accounts', async (req, res) => {
  try {
    const result = await query('SELECT * FROM accounts ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

app.post('/api/accounts', async (req, res) => {
  try {
    const { name, account_type, broker, notes } = req.body;
    const id = uuidv4();
    const now = new Date().toISOString();
    
    const result = await query(`
      INSERT INTO accounts (id, name, account_type, broker, notes, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [id, name, account_type || 'VIRTUAL', broker || null, notes || null, now, now]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating account:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

app.put('/api/accounts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, account_type, broker, notes } = req.body;
    const now = new Date().toISOString();
    
    const result = await query(`
      UPDATE accounts SET name = $1, account_type = $2, broker = $3, notes = $4, updated_at = $5
      WHERE id = $6
      RETURNING *
    `, [name, account_type, broker || null, notes || null, now, id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating account:', error);
    res.status(500).json({ error: 'Failed to update account' });
  }
});

app.delete('/api/accounts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query('DELETE FROM accounts WHERE id = $1 RETURNING id', [id]);
    res.json({ success: result.rowCount > 0 });
  } catch (error) {
    console.error('Error deleting account:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// ============================================
// CURRENCY ACCOUNTS API
// ============================================

app.get('/api/currency-accounts', async (req, res) => {
  try {
    const { accountId } = req.query;
    let queryStr = 'SELECT * FROM currency_accounts';
    const params = [];
    
    if (accountId) {
      queryStr += ' WHERE account_id = $1';
      params.push(accountId);
    }
    
    queryStr += ' ORDER BY currency';
    const result = await query(queryStr, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching currency accounts:', error);
    res.status(500).json({ error: 'Failed to fetch currency accounts' });
  }
});

app.post('/api/currency-accounts', async (req, res) => {
  try {
    const { account_id, currency, initial_balance, current_balance, as_of } = req.body;
    const id = uuidv4();
    
    const result = await query(`
      INSERT INTO currency_accounts (id, account_id, currency, initial_balance, current_balance, as_of)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [id, account_id, currency, initial_balance || 0, current_balance || 0, as_of || null]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating currency account:', error);
    res.status(500).json({ error: 'Failed to create currency account' });
  }
});

app.put('/api/currency-accounts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { currency, initial_balance, current_balance, as_of } = req.body;
    
    const result = await query(`
      UPDATE currency_accounts SET currency = $1, initial_balance = $2, current_balance = $3, as_of = $4
      WHERE id = $5
      RETURNING *
    `, [currency, initial_balance, current_balance, as_of, id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Currency account not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating currency account:', error);
    res.status(500).json({ error: 'Failed to update currency account' });
  }
});

app.delete('/api/currency-accounts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query('DELETE FROM currency_accounts WHERE id = $1 RETURNING id', [id]);
    res.json({ success: result.rowCount > 0 });
  } catch (error) {
    console.error('Error deleting currency account:', error);
    res.status(500).json({ error: 'Failed to delete currency account' });
  }
});

// ============================================
// TRANSACTIONS API
// ============================================

app.get('/api/transactions', async (req, res) => {
  try {
    const { accountId, symbol, from, to } = req.query;
    let queryStr = 'SELECT * FROM transactions';
    const conditions = [];
    const params = [];
    let paramIndex = 1;
    
    if (accountId) {
      conditions.push(`account_id = $${paramIndex++}`);
      params.push(accountId);
    }
    if (symbol) {
      conditions.push(`symbol = $${paramIndex++}`);
      params.push(symbol);
    }
    if (from) {
      conditions.push(`transaction_date >= $${paramIndex++}`);
      params.push(from);
    }
    if (to) {
      conditions.push(`transaction_date <= $${paramIndex++}`);
      params.push(to);
    }
    
    if (conditions.length > 0) {
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }
    
    queryStr += ' ORDER BY transaction_date DESC';
    
    const result = await query(queryStr, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

app.post('/api/transactions', async (req, res) => {
  try {
    const { account_id, currency_acct_id, type, symbol, shares, price, currency, total_amount, fee, exchange_rate, transaction_date, notes } = req.body;
    const id = uuidv4();
    const now = new Date().toISOString();
    
    const result = await query(`
      INSERT INTO transactions (id, account_id, currency_acct_id, type, symbol, shares, price, currency, total_amount, fee, exchange_rate, transaction_date, notes, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *
    `, [
      id, account_id, currency_acct_id, type, symbol || null, shares || null, price || null, 
      currency || null, total_amount || null, fee || 0, exchange_rate || null, transaction_date, notes || null, now
    ]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
});

// ============================================
// POSITIONS API
// ============================================

app.get('/api/positions', async (req, res) => {
  try {
    const { accountId } = req.query;
    let queryStr = 'SELECT * FROM positions';
    const params = [];
    
    if (accountId) {
      queryStr += ' WHERE account_id = $1';
      params.push(accountId);
    }
    
    const result = await query(queryStr, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching positions:', error);
    res.status(500).json({ error: 'Failed to fetch positions' });
  }
});

app.post('/api/positions/update', async (req, res) => {
  try {
    const { account_id, symbol, shares, price, currency, type } = req.body;
    
    // Check if position exists
    const existingResult = await query(
      'SELECT * FROM positions WHERE account_id = $1 AND symbol = $2',
      [account_id, symbol]
    );
    const existingPosition = existingResult.rows[0];
    
    const totalCost = shares * price;
    const marketValue = shares * price;
    const unrealizedPnl = marketValue - totalCost;
    const unrealizedReturn = totalCost > 0 ? (unrealizedPnl / totalCost) * 100 : 0;
    
    if (existingPosition) {
      let newShares, newTotalCost;
      
      if (type === 'BUY') {
        newShares = existingPosition.shares + shares;
        newTotalCost = (existingPosition.shares * existingPosition.avg_cost) + totalCost;
      } else {
        const ratio = shares / existingPosition.shares;
        newShares = existingPosition.shares - shares;
        newTotalCost = existingPosition.total_cost * (1 - ratio);
      }
      
      const newAvgCost = newShares > 0 ? newTotalCost / newShares : 0;
      const newMarketValue = newShares * price;
      const newUnrealizedPnl = newMarketValue - newTotalCost;
      const newUnrealizedReturn = newTotalCost > 0 ? (newUnrealizedPnl / newTotalCost) * 100 : 0;
      
      if (newShares <= 0) {
        await query('DELETE FROM positions WHERE id = $1', [existingPosition.id]);
        return res.json({ success: true, deleted: true });
      }
      
      const result = await query(`
        UPDATE positions SET 
          shares = $1, avg_cost = $2, last_price = $3, last_updated = $4,
          total_cost = $5, market_value = $6, unrealized_pnl = $7, unrealized_return = $8
        WHERE id = $9
        RETURNING *
      `, [
        newShares, newAvgCost, price, new Date().toISOString(),
        newTotalCost, newMarketValue, newUnrealizedPnl, newUnrealizedReturn,
        existingPosition.id
      ]);
      
      return res.json(result.rows[0]);
    } else {
      // Create new position
      const id = uuidv4();
      
      const result = await query(`
        INSERT INTO positions (id, account_id, symbol, shares, avg_cost, currency, last_price, last_updated, total_cost, market_value, unrealized_pnl, unrealized_return)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `, [
        id, account_id, symbol, shares, price, currency, price, new Date().toISOString(),
        totalCost, marketValue, unrealizedPnl, unrealizedReturn
      ]);
      
      return res.json(result.rows[0]);
    }
  } catch (error) {
    console.error('Error updating position:', error);
    res.status(500).json({ error: 'Failed to update position' });
  }
});

// ============================================
// EXCHANGE RATES API
// ============================================

app.get('/api/exchange-rates', async (req, res) => {
  try {
    const result = await query('SELECT * FROM exchange_rates ORDER BY from_currency, to_currency');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    res.status(500).json({ error: 'Failed to fetch exchange rates' });
  }
});

app.get('/api/exchange-rates/:from/:to', async (req, res) => {
  try {
    const { from, to } = req.params;
    const result = await query(
      'SELECT * FROM exchange_rates WHERE from_currency = $1 AND to_currency = $2 ORDER BY fetched_at DESC LIMIT 1',
      [from, to]
    );
    res.json(result.rows[0] || null);
  } catch (error) {
    console.error('Error fetching exchange rate:', error);
    res.status(500).json({ error: 'Failed to fetch exchange rate' });
  }
});

app.post('/api/exchange-rates', async (req, res) => {
  try {
    const { from_currency, to_currency, rate, source, valid_until } = req.body;
    const id = uuidv4();
    const fetched_at = new Date().toISOString();
    
    const result = await query(`
      INSERT INTO exchange_rates (id, from_currency, to_currency, rate, source, fetched_at, valid_until)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE SET
        from_currency = EXCLUDED.from_currency,
        to_currency = EXCLUDED.to_currency,
        rate = EXCLUDED.rate,
        source = EXCLUDED.source,
        fetched_at = EXCLUDED.fetched_at,
        valid_until = EXCLUDED.valid_until
      RETURNING *
    `, [id, from_currency, to_currency, rate, source || 'Manual', fetched_at, valid_until || null]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error setting exchange rate:', error);
    res.status(500).json({ error: 'Failed to set exchange rate' });
  }
});

app.get('/api/exchange-rates/refresh', async (req, res) => {
  try {
    // Static rates as fallback (in production, fetch from Taiwan Central Bank API)
    const staticRates = {
      'USD': 32.15,
      'HKD': 4.12,
      'TWD': 1.00,
      'CNY': 4.45,
      'EUR': 34.85,
      'SGD': 24.05,
      'JPY': 0.212,
      'GBP': 40.75,
      'AUD': 20.85,
      'CAD': 23.75,
      'CHF': 36.45,
      'KRW': 0.024,
      'NZD': 19.15,
    };
    
    const now = new Date().toISOString();
    const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const results = [];
    
    for (const [currency, rate] of Object.entries(staticRates)) {
      if (currency === 'TWD') continue;
      
      const id = uuidv4();
      
      const existing = await query(
        'SELECT id FROM exchange_rates WHERE from_currency = $1 AND to_currency = $2',
        [currency, 'TWD']
      );
      
      if (existing.rows.length > 0) {
        await query(`
          UPDATE exchange_rates SET rate = $1, fetched_at = $2, valid_until = $3, source = 'Central Bank'
          WHERE id = $4
        `, [rate, now, validUntil, existing.rows[0].id]);
        results.push({ currency, rate, updated: true });
      } else {
        await query(`
          INSERT INTO exchange_rates (id, from_currency, to_currency, rate, source, fetched_at, valid_until)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [id, currency, 'TWD', rate, 'Central Bank (Fallback)', now, validUntil]);
        results.push({ currency, rate, inserted: true });
      }
    }
    
    res.json({ success: true, updated: results.length, results, fetched_at: now });
  } catch (error) {
    console.error('Error refreshing exchange rates:', error);
    res.status(500).json({ error: 'Failed to refresh exchange rates' });
  }
});

// ============================================
// STOCK PRICES API
// ============================================

app.get('/api/stock-prices', async (req, res) => {
  try {
    const { symbol } = req.query;
    let queryStr = 'SELECT * FROM stock_prices';
    const params = [];
    
    if (symbol) {
      queryStr += ' WHERE symbol = $1';
      params.push(symbol);
    }
    
    queryStr += ' ORDER BY fetched_at DESC';
    const result = await query(queryStr, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching stock prices:', error);
    res.status(500).json({ error: 'Failed to fetch stock prices' });
  }
});

app.get('/api/stock-prices/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const result = await query(
      'SELECT * FROM stock_prices WHERE symbol = $1 ORDER BY fetched_at DESC LIMIT 1',
      [symbol]
    );
    res.json(result.rows[0] || null);
  } catch (error) {
    console.error('Error fetching stock price:', error);
    res.status(500).json({ error: 'Failed to fetch stock price' });
  }
});

app.post('/api/stock-prices', async (req, res) => {
  try {
    const { symbol, price, currency, previous_close, change } = req.body;
    const id = uuidv4();
    const fetched_at = new Date().toISOString();
    
    const result = await query(`
      INSERT INTO stock_prices (id, symbol, price, currency, fetched_at, previous_close, change)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [id, symbol, price, currency, fetched_at, previous_close || null, change || null]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error setting stock price:', error);
    res.status(500).json({ error: 'Failed to set stock price' });
  }
});

// ============================================
// STOCK SEARCH API
// ============================================

app.get('/api/stock/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.length < 1) {
      return res.json([]);
    }

    const queryLower = q.toLowerCase();
    const results = [];

    // Mock stock data
    const mockStocks = [
      { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'TSLA', name: 'Tesla Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'META', name: 'Meta Platforms Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE', currency: 'USD', type: 'Stock' },
      { symbol: 'V', name: 'Visa Inc.', exchange: 'NYSE', currency: 'USD', type: 'Stock' },
      { symbol: 'JNJ', name: 'Johnson & Johnson', exchange: 'NYSE', currency: 'USD', type: 'Stock' },
      { symbol: '2330.TW', name: '台積電', exchange: 'TWSE', currency: 'TWD', type: 'Stock' },
      { symbol: '0050.TW', name: '元大台灣50', exchange: 'TWSE', currency: 'TWD', type: 'ETF' },
      { symbol: '0056.TW', name: '元大高股息', exchange: 'TWSE', currency: 'TWD', type: 'ETF' },
      { symbol: '2317.TW', name: '鴻海', exchange: 'TWSE', currency: 'TWD', type: 'Stock' },
      { symbol: '2609.TW', name: '長榮', exchange: 'TWSE', currency: 'TWD', type: 'Stock' },
      { symbol: '0700.HK', name: '騰訊控股', exchange: 'HKEX', currency: 'HKD', type: 'Stock' },
      { symbol: '9988.HK', name: '阿里巴巴', exchange: 'HKEX', currency: 'HKD', type: 'Stock' },
      { symbol: '0941.HK', name: '長江基建', exchange: 'HKEX', currency: 'HKD', type: 'Stock' },
      { symbol: 'BMW.DE', name: 'BMW AG', exchange: 'Frankfurt', currency: 'EUR', type: 'Stock' },
      { symbol: 'VOW3.DE', name: 'Volkswagen AG', exchange: 'Frankfurt', currency: 'EUR', type: 'Stock' },
      { symbol: 'UOB.SI', name: '新加坡大華銀行', exchange: 'SGX', currency: 'SGD', type: 'Stock' },
    ];

    // Add matching mock stocks
    for (const stock of mockStocks) {
      if (stock.symbol.toLowerCase().includes(queryLower) || stock.name.toLowerCase().includes(queryLower)) {
        results.push(stock);
      }
    }

    // If no results from mock, try Yahoo Finance search API
    if (results.length === 0) {
      try {
        const yahooSymbol = queryLower.includes('.HK') ? queryLower : `${queryLower}.HK`;
        const response = await fetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${yahooSymbol}`);
        
        if (response.ok) {
          const data = await response.json();
          if (data.quoteResponse && data.quoteResponse.result) {
            for (const quote of data.quoteResponse.result) {
              if (quote.symbol) {
                results.push({
                  symbol: quote.symbol,
                  name: quote.longName || quote.shortName || quote.symbol,
                  exchange: quote.exchange || 'Unknown',
                  currency: quote.currency || 'USD',
                  type: 'Stock'
                });
              }
            }
          }
        }
      } catch (yahooError) {
        console.log('Yahoo Finance search failed, using mock data');
      }
    }

    res.json(results.slice(0, 10));
  } catch (error) {
    console.error('Error searching stocks:', error);
    res.status(500).json({ error: 'Failed to search stocks' });
  }
});

// ============================================
// PORTFOLIO API
// ============================================

app.get('/api/portfolio/summary', async (req, res) => {
  try {
    const accountsResult = await query('SELECT * FROM accounts');
    const currencyAccountsResult = await query('SELECT * FROM currency_accounts');
    const positionsResult = await query('SELECT * FROM positions');
    const exchangeRatesResult = await query('SELECT * FROM exchange_rates');
    
    const accounts = accountsResult.rows;
    const currencyAccounts = currencyAccountsResult.rows;
    const positions = positionsResult.rows;
    const exchangeRates = exchangeRatesResult.rows;
    
    let totalCashTWD = 0;
    let totalStockValueTWD = 0;
    let unrealizedPnlTWD = 0;
    
    const usdRate = exchangeRates.find(r => r.from_currency === 'USD' && r.to_currency === 'TWD');
    const usdToTwd = usdRate ? usdRate.rate : 32;
    
    currencyAccounts.forEach((ca) => {
      if (ca.currency === 'TWD') {
        totalCashTWD += ca.current_balance || 0;
      } else if (ca.currency === 'USD') {
        totalCashTWD += (ca.current_balance || 0) * usdToTwd;
      }
    });
    
    positions.forEach((pos) => {
      if (pos.currency === 'TWD') {
        totalStockValueTWD += pos.market_value || 0;
        unrealizedPnlTWD += pos.unrealized_pnl || 0;
      } else if (pos.currency === 'USD') {
        totalStockValueTWD += (pos.market_value || 0) * usdToTwd;
        unrealizedPnlTWD += (pos.unrealized_pnl || 0) * usdToTwd;
      }
    });
    
    res.json({
      total_value_twd: totalCashTWD + totalStockValueTWD,
      cash_twd: totalCashTWD,
      stock_value_twd: totalStockValueTWD,
      unrealized_pnl_twd: unrealizedPnlTWD,
      accounts: accounts.map((acc) => ({
        account_id: acc.id,
        account_name: acc.name,
        total_value_twd: 0,
        positions_count: positions.filter((p) => p.account_id === acc.id).length
      }))
    });
  } catch (error) {
    console.error('Error fetching portfolio summary:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio summary' });
  }
});

app.get('/api/portfolio/history', async (req, res) => {
  try {
    const { days } = req.query;
    const numDays = parseInt(days) || 30;
    
    const result = await query(`
      SELECT * FROM daily_portfolio_snapshots 
      WHERE snapshot_date >= CURRENT_DATE - INTERVAL '${numDays} days'
      ORDER BY snapshot_date ASC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching portfolio history:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio history' });
  }
});

app.get('/api/portfolio/export', async (req, res) => {
  try {
    const { format } = req.query;
    
    const accountsResult = await query('SELECT * FROM accounts');
    const positionsResult = await query('SELECT * FROM positions');
    const transactionsResult = await query('SELECT * FROM transactions');
    const exchangeRatesResult = await query('SELECT * FROM exchange_rates');
    
    const accounts = accountsResult.rows;
    const positions = positionsResult.rows;
    const transactions = transactionsResult.rows;
    const exchangeRates = exchangeRatesResult.rows;
    
    if (format === 'json') {
      return res.json({
        version: '1.0',
        exportDate: new Date().toISOString(),
        accounts,
        positions,
        transactions,
        exchangeRates
      });
    }
    
    // CSV format
    let csv = '';
    
    csv += '# ACCOUNTS\n';
    csv += 'id,name,account_type,broker,notes,created_at\n';
    accounts.forEach(a => {
      csv += `${a.id},${a.name},${a.account_type},${a.broker || ''},${a.notes || ''},${a.created_at}\n`;
    });
    
    csv += '\n# POSITIONS\n';
    csv += 'id,account_id,symbol,shares,avg_cost,currency,last_price,total_cost,market_value,unrealized_pnl,unrealized_return,last_updated\n';
    positions.forEach(p => {
      csv += `${p.id},${p.account_id},${p.symbol},${p.shares},${p.avg_cost},${p.currency},${p.last_price || ''},${p.total_cost || ''},${p.market_value || ''},${p.unrealized_pnl || ''},${p.unrealized_return || ''},${p.last_updated || ''}\n`;
    });
    
    csv += '\n# TRANSACTIONS\n';
    csv += 'id,account_id,currency_acct_id,type,symbol,shares,price,currency,total_amount,fee,exchange_rate,transaction_date,notes,created_at\n';
    transactions.forEach(t => {
      csv += `${t.id},${t.account_id},${t.currency_acct_id},${t.type},${t.symbol || ''},${t.shares || ''},${t.price || ''},${t.currency || ''},${t.total_amount || ''},${t.fee || ''},${t.exchange_rate || ''},${t.transaction_date},${t.notes || ''},${t.created_at}\n`;
    });
    
    csv += '\n# EXCHANGE_RATES\n';
    csv += 'from_currency,to_currency,rate,source,fetched_at,valid_until\n';
    exchangeRates.forEach(r => {
      csv += `${r.from_currency},${r.to_currency},${r.rate},${r.source || ''},${r.fetched_at},${r.valid_until || ''}\n`;
    });
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=portfolio-${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Error exporting portfolio:', error);
    res.status(500).json({ error: 'Failed to export portfolio' });
  }
});

// ============================================
// POSITIONS BATCH REFRESH API
// ============================================

app.post('/api/positions/refresh', async (req, res) => {
  try {
    const { positions: positionsToUpdate } = req.body;
    
    if (!positionsToUpdate || !Array.isArray(positionsToUpdate)) {
      return res.status(400).json({ error: 'Invalid request: positions array required' });
    }
    
    const results = [];
    
    for (const update of positionsToUpdate) {
      const { id, symbol, last_price, shares, avg_cost, currency } = update;
      
      if (!id || !last_price) continue;
      
      const totalCost = (shares || 0) * (avg_cost || 0);
      const marketValue = (shares || 0) * last_price;
      const unrealizedPnl = marketValue - totalCost;
      const unrealizedReturn = totalCost > 0 ? (unrealizedPnl / totalCost) * 100 : 0;
      const lastUpdated = new Date().toISOString();
      
      await query(`
        UPDATE positions SET 
          last_price = $1, last_updated = $2, market_value = $3, unrealized_pnl = $4, unrealized_return = $5
        WHERE id = $6
      `, [last_price, lastUpdated, marketValue, unrealizedPnl, unrealizedReturn, id]);
      
      results.push({ id, last_price, marketValue, unrealizedPnl, unrealizedReturn, lastUpdated });
    }
    
    res.json({ success: true, updated: results.length, results });
  } catch (error) {
    console.error('Error refreshing positions:', error);
    res.status(500).json({ error: 'Failed to refresh positions' });
  }
});

// ============================================
// USER SETTINGS API
// ============================================

app.get('/api/user-settings', async (req, res) => {
  try {
    const userId = req.query.userId || 'default';
    const result = await query('SELECT * FROM user_settings WHERE user_id = $1', [userId]);
    res.json(result.rows[0] || null);
  } catch (error) {
    console.error('Error fetching user settings:', error);
    res.status(500).json({ error: 'Failed to fetch user settings' });
  }
});

app.post('/api/user-settings', async (req, res) => {
  try {
    const { user_id, default_currency, benchmark_symbol, theme, encryption_key_hint } = req.body;
    
    const result = await query(`
      INSERT INTO user_settings (user_id, default_currency, benchmark_symbol, theme, encryption_key_hint)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id) DO UPDATE SET
        default_currency = COALESCE(EXCLUDED.default_currency, user_settings.default_currency),
        benchmark_symbol = COALESCE(EXCLUDED.benchmark_symbol, user_settings.benchmark_symbol),
        theme = COALESCE(EXCLUDED.theme, user_settings.theme),
        encryption_key_hint = COALESCE(EXCLUDED.encryption_key_hint, user_settings.encryption_key_hint)
      RETURNING *
    `, [user_id || 'default', default_currency || 'TWD', benchmark_symbol || null, theme || 'light', encryption_key_hint || null]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error saving user settings:', error);
    res.status(500).json({ error: 'Failed to save user settings' });
  }
});

// ============================================
// DAILY PORTFOLIO SNAPSHOTS API
// ============================================

app.get('/api/snapshots', async (req, res) => {
  try {
    const { days } = req.query;
    const numDays = parseInt(days) || 30;
    
    const result = await query(`
      SELECT * FROM daily_portfolio_snapshots 
      WHERE snapshot_date >= CURRENT_DATE - INTERVAL '${numDays} days'
      ORDER BY snapshot_date ASC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

app.post('/api/snapshots', async (req, res) => {
  try {
    const { snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value, benchmark_return } = req.body;
    const id = uuidv4();
    
    const result = await query(`
      INSERT INTO daily_portfolio_snapshots (id, snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value, benchmark_return)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [id, snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value || null, benchmark_return || null]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating snapshot:', error);
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
});

// ============================================
// HEALTH CHECK & FALLBACK
// ============================================

// Health check endpoint for Railway
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve React app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing connections...');
  await closePool();
  process.exit(0);
});

export default app;
