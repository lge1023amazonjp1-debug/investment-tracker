import type { VercelRequest, VercelResponse } from '@vercel/node';
import Database from 'better-sqlite3';

let db: Database.Database | null = null;

function getDb() {
  if (!db) {
    db = new Database('data/investment.db');
    db.pragma('journal_mode = WAL');
  }
  return db;
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse
) {
  try {
    const database = getDb();

    // GET /api/portfolio/summary
    if (request.method === 'GET') {
      const accounts = database.prepare('SELECT * FROM accounts').all();
      const currencyAccounts = database.prepare('SELECT * FROM currency_accounts').all();
      const positions = database.prepare('SELECT * FROM positions').all();
      const exchangeRates = database.prepare('SELECT * FROM exchange_rates').all() as Array<{from_currency: string, to_currency: string, rate: number}>;

      let totalCashTWD = 0;
      let totalStockValueTWD = 0;
      let unrealizedPnlTWD = 0;

      const usdRate = exchangeRates.find((r) => r.from_currency === 'USD' && r.to_currency === 'TWD');
      const usdToTwd = usdRate ? usdRate.rate : 32;

      for (const ca of currencyAccounts as Array<{currency: string, current_balance: number}>) {
        if (ca.currency === 'TWD') {
          totalCashTWD += ca.current_balance || 0;
        } else if (ca.currency === 'USD') {
          totalCashTWD += (ca.current_balance || 0) * usdToTwd;
        }
      }

      for (const pos of positions as Array<{currency: string, market_value: number, unrealized_pnl: number}>) {
        if (pos.currency === 'TWD') {
          totalStockValueTWD += pos.market_value || 0;
          unrealizedPnlTWD += pos.unrealized_pnl || 0;
        } else if (pos.currency === 'USD') {
          totalStockValueTWD += (pos.market_value || 0) * usdToTwd;
          unrealizedPnlTWD += (pos.unrealized_pnl || 0) * usdToTwd;
        }
      }

      return response.status(200).json({
        total_value_twd: totalCashTWD + totalStockValueTWD,
        cash_twd: totalCashTWD,
        stock_value_twd: totalStockValueTWD,
        unrealized_pnl_twd: unrealizedPnlTWD,
        accounts: (accounts as Array<{id: number, name: string}>).map((acc) => ({
          account_id: acc.id,
          account_name: acc.name,
          total_value_twd: 0,
          positions_count: (positions as Array<{account_id: number}>).filter((p) => p.account_id === acc.id).length
        }))
      });
    }

    return response.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Portfolio API error:', error);
    return response.status(500).json({ error: error.message || 'Internal server error' });
  }
}
