import type { VercelRequest, VercelResponse } from '@vercel/node';
import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

// Initialize database
let db: Database.Database | null = null;

function getDb() {
  if (!db) {
    db = new Database('data/investment.db');
    db.pragma('journal_mode = WAL');
  }
  return db;
}

// Utility functions
function initTables(database: Database.Database) {
  // Daily Portfolio Snapshots table
  database.exec(`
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
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse
) {
  const method = request.method;
  const { days } = request.query;

  try {
    const database = getDb();
    initTables(database);

    if (method === 'GET') {
      // GET /api/snapshots - Get snapshots
      const numDays = parseInt(days as string) || 30;
      
      const snapshots = database.prepare(`
        SELECT * FROM daily_portfolio_snapshots 
        WHERE snapshot_date >= date('now', '-${numDays} days')
        ORDER BY snapshot_date ASC
      `).all();
      
      return response.status(200).json(snapshots);
    }

    if (method === 'POST') {
      // POST /api/snapshots - Create a new snapshot
      const { snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value, benchmark_return } = request.body;
      
      if (!snapshot_date || total_value_twd === undefined) {
        return response.status(400).json({ error: 'Missing required fields' });
      }

      const id = uuidv4();
      
      database.prepare(`
        INSERT INTO daily_portfolio_snapshots (id, snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value, benchmark_return)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, snapshot_date, total_value_twd, cash_twd, stock_value_twd, benchmark_value || null, benchmark_return || null);
      
      return response.status(201).json({
        id,
        snapshot_date,
        total_value_twd,
        cash_twd,
        stock_value_twd,
        benchmark_value,
        benchmark_return
      });
    }

    return response.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Snapshot API error:', error);
    return response.status(500).json({ error: error.message || 'Internal server error' });
  }
}
