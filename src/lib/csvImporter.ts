/**
 * CSV Importer for Investment Portfolio
 * Supports importing positions from CSV files
 */

import { decrypt } from './encryption';
import type { Position } from '../types';

// CSV column headers (normalized)
const REQUIRED_HEADERS = ['symbol', 'shares', 'avg_cost', 'currency'];
// OPTIONAL_HEADERS is kept for documentation purposes
const OPTIONAL_HEADERS: string[] = ['purchase_date', 'account', 'notes'];
// eslint-disable-next-line @typescript-eslint/no-unused-vars
void OPTIONAL_HEADERS;

interface CSVRow {
  symbol: string;
  shares: number;
  avg_cost: number;
  currency: string;
  purchase_date?: string;
  account?: string;
  notes?: string;
}

interface ImportResult {
  success: boolean;
  positions?: Position[];
  errors?: string[];
  warnings?: string[];
}

/**
 * Parse CSV content to array of rows
 */
function parseCSV(content: string): CSVRow[] {
  const lines = content.trim().split('\n');
  if (lines.length < 2) {
    throw new Error('CSV 檔案必須包含標題列和資料列');
  }

  // Parse header
  const headerLine = lines[0].toLowerCase();
  const headers = headerLine.split(',').map(h => h.trim().replace(/"/g, ''));
  
  // Validate required headers
  const normalizedHeaders = headers.map(h => h.toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter(h => !normalizedHeaders.includes(h));
  
  if (missingHeaders.length > 0) {
    throw new Error(`缺少必要欄位: ${missingHeaders.join(', ')}`);
  }

  // Create header index map
  const headerIndex: Record<string, number> = {};
  headers.forEach((h, i) => {
    headerIndex[h.toLowerCase()] = i;
  });

  // Parse data rows
  const rows: CSVRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Handle quoted fields
    const fields = parseCSVLine(line);
    
    if (fields.length < REQUIRED_HEADERS.length) {
      errors.push(`第 ${i + 1} 行：欄位數量不足`);
      continue;
    }

    try {
      const row: CSVRow = {
        symbol: fields[headerIndex['symbol']]?.trim().toUpperCase() || '',
        shares: parseNumber(fields[headerIndex['shares']]),
        avg_cost: parseNumber(fields[headerIndex['avg_cost']]),
        currency: (fields[headerIndex['currency']]?.trim().toUpperCase() || 'USD'),
        purchase_date: fields[headerIndex['purchase_date']]?.trim(),
        account: fields[headerIndex['account']]?.trim(),
        notes: fields[headerIndex['notes']]?.trim(),
      };

      // Validate row
      if (!row.symbol) {
        errors.push(`第 ${i + 1} 行：股票代號不能為空`);
        continue;
      }

      if (isNaN(row.shares) || row.shares <= 0) {
        errors.push(`第 ${i + 1} 行：股數必須為正數`);
        continue;
      }

      if (isNaN(row.avg_cost) || row.avg_cost <= 0) {
        errors.push(`第 ${i + 1} 行：平均成本必須為正數`);
        continue;
      }

      // Validate currency
      const validCurrencies = ['USD', 'HKD', 'TWD', 'CNY', 'EUR', 'SGD', 'JPY', 'GBP', 'AUD', 'CAD', 'CHF'];
      if (!validCurrencies.includes(row.currency)) {
        errors.push(`第 ${i + 1} 行：不支援的幣別: ${row.currency}`);
        continue;
      }

      rows.push(row);
    } catch (e) {
      errors.push(`第 ${i + 1} 行：解析錯誤 - ${e instanceof Error ? e.message : '未知錯誤'}`);
    }
  }

  if (rows.length === 0 && errors.length === 0) {
    throw new Error('CSV 檔案中沒有有效的資料列');
  }

  return rows;
}

/**
 * Parse a CSV line handling quoted fields
 */
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  fields.push(current);
  return fields;
}

/**
 * Parse number from string (handles commas, currency symbols)
 */
function parseNumber(value: string | undefined): number {
  if (!value) return NaN;
  // Remove commas, spaces, and currency symbols
  const cleaned = value.replace(/[,\s$€£¥]/g, '');
  return parseFloat(cleaned);
}

/**
 * Convert CSV rows to Position objects
 */
function csvRowsToPositions(rows: CSVRow[], defaultAccountId: string): Omit<Position, 'id'>[] {
  return rows.map(row => {
    const total_cost = row.shares * row.avg_cost;
    
    return {
      account_id: defaultAccountId,
      symbol: row.symbol,
      shares: row.shares,
      avg_cost: row.avg_cost,
      currency: row.currency,
      total_cost: total_cost,
      market_value: total_cost, // Initially set to cost, will be updated with actual price
      unrealized_pnl: 0,
      unrealized_return: 0,
      last_updated: new Date().toISOString()
    };
  });
}

/**
 * Import portfolio from plain CSV
 */
export async function importFromCSV(
  csvContent: string,
  defaultAccountId: string = 'default'
): Promise<ImportResult> {
  try {
    const rows = parseCSV(csvContent);
    const positions = csvRowsToPositions(rows, defaultAccountId);
    
    return {
      success: true,
      positions: positions as Position[],
      warnings: rows.filter(r => !r.purchase_date).length > 0 
        ? ['部分資料缺少購買日期'] 
        : []
    };
  } catch (error) {
    return {
      success: false,
      errors: [error instanceof Error ? error.message : '解析 CSV 失敗']
    };
  }
}

/**
 * Import portfolio from encrypted CSV
 */
export async function importFromEncryptedCSV(
  encryptedContent: string,
  password: string,
  defaultAccountId: string = 'default'
): Promise<ImportResult> {
  try {
    const decryptedContent = decrypt(encryptedContent, password);
    return importFromCSV(decryptedContent, defaultAccountId);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Decryption failed')) {
      return {
        success: false,
        errors: ['密碼錯誤，無法解密檔案']
      };
    }
    return {
      success: false,
      errors: [error instanceof Error ? error.message : '解密失敗']
    };
  }
}

/**
 * Detect CSV format and import accordingly
 */
export async function detectAndImport(
  content: string,
  password?: string,
  defaultAccountId: string = 'default'
): Promise<ImportResult> {
  // Check if it's encrypted (starts with JSON structure)
  const trimmed = content.trim();
  
  if (trimmed.startsWith('{') && trimmed.includes('ciphertext')) {
    if (!password) {
      return {
        success: false,
        errors: ['此檔案已加密，請提供密碼']
      };
    }
    return importFromEncryptedCSV(trimmed, password, defaultAccountId);
  }
  
  // Regular CSV
  return importFromCSV(trimmed, defaultAccountId);
}

/**
 * Generate sample CSV template
 */
export function generateCSVTemplates(): string {
  const headers = ['symbol', 'shares', 'avg_cost', 'currency', 'purchase_date', 'account', 'notes'];
  const exampleRow = 'AAPL,10,175.50,USD,2024-01-15,美股帳戶,範例資料';
  
  return `${headers.join(',')}\n${exampleRow}`;
}

/**
 * Validate CSV content before import
 */
export function validateCSV(content: string): { valid: boolean; rowCount: number; errors: string[] } {
  try {
    const rows = parseCSV(content);
    return {
      valid: true,
      rowCount: rows.length,
      errors: []
    };
  } catch (error) {
    return {
      valid: false,
      rowCount: 0,
      errors: [error instanceof Error ? error.message : '驗證失敗']
    };
  }
}
