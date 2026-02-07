/**
 * Exchange Rate Updater
 * Integrates with Taiwan Central Bank API and provides fallback rates
 */

import type { ExchangeRate } from '../types';

// Taiwan Central Bank API (mock endpoint - using static rates for demo)
const TAIWAN_CB_API = 'https://www.cbc.gov.tw';

// Fallback static rates (TWD per 1 unit of foreign currency)
const STATIC_RATES: Record<string, number> = {
  // Major currencies (as of 2024, approximate)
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
  'SEK': 2.95,
  'DKK': 4.68,
  'NOK': 3.05,
  'MXN': 1.85,
  'BRL': 6.45,
  'ZAR': 1.65,
  'INR': 0.386,
  'THB': 0.92,
  'VND': 0.00132,
  'PHP': 0.57,
  'IDR': 0.00205,
};

// Currency display names
const CURRENCY_NAMES: Record<string, string> = {
  'USD': '美元 (USD)',
  'HKD': '港幣 (HKD)',
  'TWD': '台幣 (TWD)',
  'CNY': '人民币 (CNY)',
  'EUR': '歐元 (EUR)',
  'SGD': '新加坡幣 (SGD)',
  'JPY': '日圓 (JPY)',
  'GBP': '英鎊 (GBP)',
  'AUD': '澳幣 (AUD)',
  'CAD': '加拿大幣 (CAD)',
  'CHF': '瑞士法郎 (CHF)',
  'KRW': '韓圜 (KRW)',
  'NZD': '紐西蘭幣 (NZD)',
};

/**
 * Fetch exchange rates from Taiwan Central Bank API
 * Note: Actual API integration would require proper endpoints
 */
export async function fetchTaiwanBankRates(): Promise<Record<string, number>> {
  try {
    // In production, this would call the actual Taiwan Central Bank API
    // For now, we use static rates as fallback
    const response = await fetch(`${TAIWAN_CB_API}/tate/MajorIndex');`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch rates: ${response.status}`);
    }
    
    // Parse the response (format depends on actual API)
    const data = await response.json();
    
    // Transform API response to our format
    return transformApiResponse(data);
  } catch (error) {
    console.error('Failed to fetch Taiwan Bank rates:', error);
    return STATIC_RATES;
  }
}

/**
 * Transform API response to our rate format
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function transformApiResponse(_data: any): Record<string, number> {
  // This would be customized based on actual API response format
  // For now, return static rates
  return STATIC_RATES;
}

/**
 * Get all supported currencies
 */
export function getSupportedCurrencies(): { code: string; name: string; rate: number }[] {
  return Object.entries(STATIC_RATES).map(([code, rate]) => ({
    code,
    name: CURRENCY_NAMES[code] || code,
    rate
  }));
}

/**
 * Convert between currencies using TWD as base
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): number {
  // Convert to TWD first, then to target currency
  const fromRate = rates[fromCurrency] || 1;
  const toRate = rates[toCurrency] || 1;
  
  const amountInTWD = amount * fromRate;
  return amountInTWD / toRate;
}

/**
 * Fetch and normalize exchange rates
 */
export async function fetchExchangeRates(): Promise<ExchangeRate[]> {
  const rates = await fetchTaiwanBankRates();
  const now = new Date().toISOString();
  
  const exchangeRates: ExchangeRate[] = [];
  
  for (const [currency, rate] of Object.entries(rates)) {
    if (currency === 'TWD') continue; // Skip self-conversion
    
    exchangeRates.push({
      id: crypto.randomUUID(),
      from_currency: currency,
      to_currency: 'TWD',
      rate: rate,
      source: 'Taiwan Central Bank (Fallback)',
      fetched_at: now,
      valid_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
    });
  }
  
  return exchangeRates;
}

/**
 * Get exchange rate for a specific currency pair
 */
export function getExchangeRate(
  currency: string,
  rates: Record<string, number>
): number {
  if (currency === 'TWD') return 1;
  return rates[currency] || 1;
}

/**
 * Calculate portfolio value in TWD
 */
export function calculateTWDValue(
  value: number,
  currency: string,
  rates: Record<string, number>
): number {
  const rate = getExchangeRate(currency, rates);
  return value * rate;
}

/**
 * Format currency for display
 */
export function formatExchangeRate(rate: number, currency: string): string {
  const decimals = currency === 'JPY' ? 2 : 4;
  return `${rate.toFixed(decimals)} ${currency}`;
}

/**
 * Manual exchange rate entry validation
 */
export function validateManualRate(
  currency: string,
  rate: string
): { valid: boolean; value?: number; error?: string } {
  const value = parseFloat(rate);
  
  if (isNaN(value)) {
    return { valid: false, error: '請輸入有效的數字' };
  }
  
  if (value <= 0) {
    return { valid: false, error: '匯率必須大於 0' };
  }
  
  // Reasonable rate bounds (can be adjusted)
  const maxRates: Record<string, number> = {
    'USD': 50,
    'HKD': 10,
    'CNY': 10,
    'EUR': 50,
    'SGD': 30,
    'JPY': 1,
  };
  
  const maxRate = maxRates[currency] || 100;
  if (value > maxRate) {
    return { valid: false, error: `匯率異常，超過合理範圍 (${maxRate})` };
  }
  
  return { valid: true, value };
}

/**
 * Get last updated timestamp for rates
 */
export function getRatesLastUpdated(rates: ExchangeRate[]): Date | null {
  if (rates.length === 0) return null;
  
  const dates = rates.map(r => new Date(r.fetched_at));
  return new Date(Math.max(...dates.map(d => d.getTime())));
}
