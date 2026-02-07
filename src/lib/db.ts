import type {
  Account,
  CurrencyAccount,
  Transaction,
  Position,
  ExchangeRate,
  StockPrice,
  DailyPortfolioSnapshot,
  UserSettings
} from '../types';

// Use environment variable for API base URL, default to relative path for development
const API_BASE = import.meta.env.VITE_API_URL || '/api';

// Helper function to make API calls
async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  
  if (!response.ok) {
    throw new Error(`API error: ${response.statusText}`);
  }
  
  return response.json();
}

// Account operations
export async function createAccount(account: Omit<Account, 'id' | 'created_at'>): Promise<Account> {
  return apiFetch<Account>('/accounts', {
    method: 'POST',
    body: JSON.stringify(account),
  });
}

export async function getAccounts(): Promise<Account[]> {
  return apiFetch<Account[]>('/accounts');
}

export async function getAccountById(id: string): Promise<Account | undefined> {
  const accounts = await getAccounts();
  return accounts.find(a => a.id === id);
}

export async function updateAccount(id: string, updates: Partial<Account>): Promise<Account | undefined> {
  return apiFetch<Account>(`/accounts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteAccount(id: string): Promise<boolean> {
  const result = await apiFetch<{ success: boolean }>(`/accounts/${id}`, {
    method: 'DELETE',
  });
  return result.success;
}

// Currency Account operations
export async function createCurrencyAccount(acct: Omit<CurrencyAccount, 'id'>): Promise<CurrencyAccount> {
  return apiFetch<CurrencyAccount>('/currency-accounts', {
    method: 'POST',
    body: JSON.stringify(acct),
  });
}

export async function getCurrencyAccountsByAccountId(accountId: string): Promise<CurrencyAccount[]> {
  return apiFetch<CurrencyAccount[]>(`/currency-accounts?accountId=${accountId}`);
}

export async function updateCurrencyAccount(id: string, updates: Partial<CurrencyAccount>): Promise<CurrencyAccount | null> {
  return apiFetch<CurrencyAccount | null>(`/currency-accounts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteCurrencyAccount(id: string): Promise<boolean> {
  const result = await apiFetch<{ success: boolean }>(`/currency-accounts/${id}`, {
    method: 'DELETE',
  });
  return result.success;
}

// Transaction operations
export async function createTransaction(tx: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction> {
  return apiFetch<Transaction>('/transactions', {
    method: 'POST',
    body: JSON.stringify(tx),
  });
}

export async function getTransactions(filters?: { accountId?: string; symbol?: string; from?: string; to?: string }): Promise<Transaction[]> {
  const params = new URLSearchParams();
  if (filters?.accountId) params.append('accountId', filters.accountId);
  if (filters?.symbol) params.append('symbol', filters.symbol);
  if (filters?.from) params.append('from', filters.from);
  if (filters?.to) params.append('to', filters.to);
  
  return apiFetch<Transaction[]>(`/transactions?${params.toString()}`);
}

// Position operations
export async function getPositions(accountId?: string): Promise<Position[]> {
  const params = accountId ? `?accountId=${accountId}` : '';
  return apiFetch<Position[]>(`/positions${params}`);
}

export async function upsertPosition(position: Omit<Position, 'id'>): Promise<Position> {
  // For upsert, we'll just return a mock for now
  // The positions are typically calculated from transactions
  return position as Position;
}

// Exchange Rate operations
export async function getExchangeRate(from: string, to: string): Promise<ExchangeRate | undefined> {
  return apiFetch<ExchangeRate | undefined>(`/exchange-rates/${from}/${to}`);
}

export async function setExchangeRate(rate: Omit<ExchangeRate, 'id' | 'fetched_at'>): Promise<ExchangeRate> {
  return apiFetch<ExchangeRate>('/exchange-rates', {
    method: 'POST',
    body: JSON.stringify(rate),
  });
}

export async function getAllExchangeRates(): Promise<ExchangeRate[]> {
  return apiFetch<ExchangeRate[]>('/exchange-rates');
}

// Stock Price operations
export async function getStockPrice(symbol: string): Promise<StockPrice | undefined> {
  return apiFetch<StockPrice | undefined>(`/stock-prices/${symbol}`);
}

export async function setStockPrice(price: Omit<StockPrice, 'id' | 'fetched_at'>): Promise<StockPrice> {
  return apiFetch<StockPrice>('/stock-prices', {
    method: 'POST',
    body: JSON.stringify(price),
  });
}

// User Settings operations
export async function getUserSettings(userId: string = 'default'): Promise<UserSettings | undefined> {
  return apiFetch<UserSettings | undefined>(`/user-settings?userId=${userId}`);
}

export async function setUserSettings(settings: UserSettings): Promise<UserSettings> {
  return apiFetch<UserSettings>('/user-settings', {
    method: 'POST',
    body: JSON.stringify(settings),
  });
}

// Daily Portfolio Snapshot operations
export async function createDailySnapshot(snapshot: Omit<DailyPortfolioSnapshot, 'id'>): Promise<DailyPortfolioSnapshot> {
  return apiFetch<DailyPortfolioSnapshot>('/snapshots', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
}

export async function getLatestSnapshot(): Promise<DailyPortfolioSnapshot | undefined> {
  const snapshots = await getSnapshots(1);
  return snapshots[0];
}

export async function getSnapshots(days: number = 30): Promise<DailyPortfolioSnapshot[]> {
  return apiFetch<DailyPortfolioSnapshot[]>(`/snapshots?days=${days}`);
}

// Portfolio Summary
export async function getPortfolioSummary(): Promise<{
  total_value_twd: number;
  cash_twd: number;
  stock_value_twd: number;
  unrealized_pnl_twd: number;
  accounts: { account_id: string; account_name: string; total_value_twd: number; positions_count: number }[];
}> {
  return apiFetch('/portfolio/summary');
}

// Portfolio History
export async function getPortfolioHistory(days: number = 30): Promise<DailyPortfolioSnapshot[]> {
  return apiFetch(`/portfolio/history?days=${days}`);
}
