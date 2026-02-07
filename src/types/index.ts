// Core Types for Investment Tracker

export interface Account {
  id: string;
  name: string;
  account_type: 'VIRTUAL';
  broker?: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface CurrencyAccount {
  id: string;
  account_id: string;
  currency: string;
  initial_balance: number;
  current_balance: number;
  as_of?: string;
}

export interface Transaction {
  id: string;
  account_id: string;
  currency_acct_id: string;
  type: 'BUY' | 'SELL' | 'DEPOSIT' | 'WITHDRAWAL';
  symbol?: string;
  shares?: number;
  price?: number;
  currency?: string;
  total_amount?: number;
  fee?: number;
  exchange_rate?: number;
  transaction_date: string;
  notes?: string;
  created_at: string;
}

export interface Position {
  id: string;
  account_id: string;
  symbol: string;
  shares: number;
  avg_cost: number;
  currency: string;
  last_price?: number;
  last_updated?: string;
  total_cost?: number;
  market_value?: number;
  unrealized_pnl?: number;
  unrealized_return?: number;
}

export interface ExchangeRate {
  id: string;
  from_currency: string;
  to_currency: string;
  rate: number;
  source?: string;
  fetched_at: string;
  valid_until?: string;
}

export interface StockPrice {
  id: string;
  symbol: string;
  price: number;
  currency: string;
  fetched_at: string;
  previous_close?: number;
  change?: number;
}

export interface DailyPortfolioSnapshot {
  id: string;
  snapshot_date: string;
  total_value_twd: number;
  cash_twd: number;
  stock_value_twd: number;
  benchmark_value?: number;
  benchmark_return?: number;
}

export interface UserSettings {
  user_id: string;
  default_currency: string;
  benchmark_symbol?: string;
  theme: 'light' | 'dark';
  encryption_key_hint?: string;
}

// API Response Types
export interface PortfolioSummary {
  total_value_twd: number;
  cash_twd: number;
  stock_value_twd: number;
  unrealized_pnl_twd: number;
  accounts: AccountSummary[];
}

export interface AccountSummary {
  account_id: string;
  account_name: string;
  total_value_twd: number;
  positions_count: number;
}
