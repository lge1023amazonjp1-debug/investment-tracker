/**
 * CSV Exporter for Investment Portfolio
 * Supports exporting positions and transactions to CSV
 */

import { encrypt } from './encryption';
import type { Position, Transaction, Account, ExchangeRate } from '../types';

/**
 * Convert positions to CSV format
 */
export function positionsToCSV(
  positions: Position[],
  includeHeader: boolean = true
): string {
  const headers = ['symbol', 'shares', 'avg_cost', 'currency', 'total_cost', 'market_value', 'unrealized_pnl', 'unrealized_return', 'last_updated'];
  
  const rows = positions.map(p => [
    p.symbol,
    p.shares.toString(),
    p.avg_cost.toFixed(4),
    p.currency,
    (p.total_cost || 0).toFixed(4),
    (p.market_value || 0).toFixed(4),
    (p.unrealized_pnl || 0).toFixed(4),
    (p.unrealized_return || 0).toFixed(2),
    p.last_updated || ''
  ]);
  
  if (includeHeader) {
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
  
  return rows.map(r => r.join(',')).join('\n');
}

/**
 * Convert transactions to CSV format
 */
export function transactionsToCSV(
  transactions: Transaction[],
  includeHeader: boolean = true
): string {
  const headers = ['id', 'account_id', 'type', 'symbol', 'shares', 'price', 'currency', 'total_amount', 'fee', 'exchange_rate', 'transaction_date', 'notes', 'created_at'];
  
  const rows = transactions.map(t => [
    t.id,
    t.account_id,
    t.type,
    t.symbol || '',
    (t.shares || 0).toString(),
    (t.price || 0).toFixed(4),
    t.currency || '',
    (t.total_amount || 0).toFixed(4),
    (t.fee || 0).toFixed(4),
    (t.exchange_rate || 1).toFixed(6),
    t.transaction_date,
    t.notes || '',
    t.created_at
  ]);
  
  if (includeHeader) {
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
  
  return rows.map(r => r.join(',')).join('\n');
}

/**
 * Convert accounts to CSV format
 */
export function accountsToCSV(
  accounts: Account[],
  includeHeader: boolean = true
): string {
  const headers = ['id', 'name', 'account_type', 'broker', 'notes', 'created_at'];
  
  const rows = accounts.map(a => [
    a.id,
    a.name,
    a.account_type,
    a.broker || '',
    a.notes || '',
    a.created_at
  ]);
  
  if (includeHeader) {
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
  
  return rows.map(r => r.join(',')).join('\n');
}

/**
 * Combined portfolio export (all data)
 */
export interface PortfolioExportData {
  version: string;
  exportDate: string;
  accounts: Account[];
  positions: Position[];
  transactions: Transaction[];
  exchangeRates: ExchangeRate[];
}

export function exportPortfolioToCSV(data: PortfolioExportData): string {
  const sections: string[] = [];
  
  // Section 1: Accounts
  sections.push('# ACCOUNTS');
  sections.push(accountsToCSV(data.accounts));
  
  // Section 2: Positions
  sections.push('\n# POSITIONS');
  sections.push(positionsToCSV(data.positions));
  
  // Section 3: Transactions
  sections.push('\n# TRANSACTIONS');
  sections.push(transactionsToCSV(data.transactions));
  
  // Section 4: Exchange Rates (simplified)
  sections.push('\n# EXCHANGE_RATES');
  sections.push(exchangeRatesToCSV(data.exchangeRates));
  
  return sections.join('\n');
}

/**
 * Convert exchange rates to CSV format
 */
export function exchangeRatesToCSV(
  rates: ExchangeRate[],
  includeHeader: boolean = true
): string {
  const headers = ['from_currency', 'to_currency', 'rate', 'source', 'fetched_at'];
  
  const rows = rates.map(r => [
    r.from_currency,
    r.to_currency,
    r.rate.toFixed(8),
    r.source || '',
    r.fetched_at
  ]);
  
  if (includeHeader) {
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
  
  return rows.map(r => r.join(',')).join('\n');
}

/**
 * Export and encrypt portfolio data
 */
export function exportPortfolioToEncryptedCSV(
  data: PortfolioExportData,
  password: string
): string {
  const plainCSV = exportPortfolioToCSV(data);
  return encrypt(plainCSV, password);
}

/**
 * Generate download file
 */
export function createDownloadFile(
  content: string,
  _filename: string,
  mimeType: string = 'text/csv'
): Blob {
  return new Blob([content], { type: mimeType });
}

/**
 * Trigger file download
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType: string = 'text/csv'
): void {
  const blob = createDownloadFile(content, filename, mimeType);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export with filename timestamp
 */
export function getExportFilename(
  type: 'portfolio' | 'positions' | 'transactions' | 'accounts',
  encrypted: boolean = false
): string {
  const date = new Date().toISOString().split('T')[0];
  const extension = encrypted ? 'encrypted' : 'csv';
  return `investment-tracker-${type}-${date}.${extension}`;
}

/**
 * Summary statistics for export
 */
export interface ExportSummary {
  totalPositions: number;
  totalAccounts: number;
  totalTransactions: number;
  totalValue: number;
  totalCost: number;
  unrealizedPnL: number;
  currencies: string[];
}

export function calculateExportSummary(
  positions: Position[],
  accounts: Account[],
  transactions: Transaction[]
): ExportSummary {
  const totalCost = positions.reduce((sum, p) => sum + (p.total_cost || 0), 0);
  const totalValue = positions.reduce((sum, p) => sum + (p.market_value || 0), 0);
  const currencies = [...new Set(positions.map(p => p.currency))];
  
  return {
    totalPositions: positions.length,
    totalAccounts: accounts.length,
    totalTransactions: transactions.length,
    totalValue,
    totalCost,
    unrealizedPnL: totalValue - totalCost,
    currencies
  };
}

/**
 * Pretty print summary for export confirmation
 */
export function formatExportSummary(summary: ExportSummary): string {
  const lines = [
    `📊 投資組合匯出摘要`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📁 帳戶數量: ${summary.totalAccounts}`,
    `📈 持倉數量: ${summary.totalPositions}`,
    `💰 交易筆數: ${summary.totalTransactions}`,
    `💵 總市值: $${summary.totalValue.toLocaleString()}`,
    `📉 總成本: $${summary.totalCost.toLocaleString()}`,
    `📊 未實現損益: $${summary.unrealizedPnL.toLocaleString()}`,
    `🌐 幣別: ${summary.currencies.join(', ')}`,
  ];
  
  return lines.join('\n');
}
