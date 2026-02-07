/**
 * Yahoo Finance API Integration for Stock Price Updates
 * Supports US, HK, TW, CN, SG, EU markets
 */

import type { StockPrice, Position } from '../types';

// Yahoo Finance API endpoints (using CORS proxy)
const YAHOO_API_BASE = 'https://query1.finance.yahoo.com/v8/finance';
const CORS_PROXY = 'https://corsproxy.io/?';

// Market suffixes for different exchanges
const MARKET_SUFFIXES: Record<string, string> = {
  US: '',      // AAPL, MSFT
  TW: '.TW',   // 2330.TW
  HK: '.HK',   // 0700.HK
  CN: '.SS',   // 600519.SS (Shanghai), 000001.SZ (Shenzhen)
  SG: '.SI',   // UOB.SI
  EU: '.DE',   // BMW.DE (Frankfurt)
  JP: '.T',    // 7203.T (Tokyo)
};

// Detect market from symbol
function detectMarket(symbol: string): string {
  // Already has suffix
  if (symbol.includes('.')) {
    const suffix = symbol.split('.').pop()?.toUpperCase();
    switch (suffix) {
      case 'TW': return 'TW';
      case 'HK': return 'HK';
      case 'SS': return 'CN';
      case 'SZ': return 'CN';
      case 'SI': return 'SG';
      case 'DE': return 'EU';
      case 'T': return 'JP';
      default: return 'US';
    }
  }
  
  // Taiwan stocks: numbers only, 4-6 digits
  if (/^\d{4,6}$/.test(symbol)) return 'TW';
  
  // HK stocks: numbers only, 4-5 digits
  if (/^\d{4,5}$/.test(symbol)) return 'HK';
  
  // US stocks: letters only, typically 1-5 chars
  if (/^[A-Z]{1,5}$/.test(symbol)) return 'US';
  
  return 'US';
}

// Convert symbol to Yahoo Finance format
function toYahooSymbol(symbol: string): string {
  const market = detectMarket(symbol);
  const suffix = MARKET_SUFFIXES[market] || '';
  return `${symbol}${suffix}`;
}

// Get currency for market
function getMarketCurrency(market: string): string {
  switch (market) {
    case 'TW': return 'TWD';
    case 'HK': return 'HKD';
    case 'CN': return 'CNY';
    case 'SG': return 'SGD';
    case 'EU': return 'EUR';
    case 'JP': return 'JPY';
    default: return 'USD';
  }
}

interface YahooQuoteResponse {
  chart: {
    result: Array<{
      meta: {
        regularMarketPrice: number;
        previousClose: number;
        symbol: string;
        currency: string;
        exchangeName: string;
      };
    }> | null;
    error?: {
      code: number;
      description: string;
    };
  };
}

/**
 * Fetch single stock price from Yahoo Finance
 */
export async function fetchStockPrice(symbol: string): Promise<StockPrice | null> {
  try {
    const market = detectMarket(symbol);
    const yahooSymbol = toYahooSymbol(symbol);
    const url = `${CORS_PROXY}${encodeURIComponent(`${YAHOO_API_BASE}/chart/${yahooSymbol}?interval=1d&range=1d`)}`;
    
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Failed to fetch price for ${symbol}: HTTP ${response.status}`);
      return null;
    }
    
    const data: YahooQuoteResponse = await response.json();
    const result = data.chart.result?.[0];
    
    if (!result || !result.meta) {
      console.error(`No data for symbol: ${symbol}`);
      return null;
    }
    
    const meta = result.meta;
    const price = meta.regularMarketPrice;
    const previousClose = meta.previousClose;
    const change = previousClose ? ((price - previousClose) / previousClose) * 100 : 0;
    
    return {
      id: crypto.randomUUID(),
      symbol: symbol,
      price: price,
      currency: meta.currency || getMarketCurrency(market),
      fetched_at: new Date().toISOString(),
      previous_close: previousClose,
      change: change
    };
  } catch (error) {
    console.error(`Error fetching price for ${symbol}:`, error);
    return null;
  }
}

/**
 * Fetch multiple stock prices in batch
 */
export async function fetchBatchPrices(symbols: string[]): Promise<Map<string, StockPrice>> {
  const results = new Map<string, StockPrice>();
  
  // Fetch in parallel with rate limiting (max 5 concurrent requests)
  const batchSize = 5;
  for (let i = 0; i < symbols.length; i += batchSize) {
    const batch = symbols.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(symbol => fetchStockPrice(symbol))
    );
    
    batchResults.forEach((price, index) => {
      if (price) {
        results.set(batch[index], price);
      }
    });
    
    // Small delay between batches to avoid rate limiting
    if (i + batchSize < symbols.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  return results;
}

/**
 * Update all positions with latest prices
 */
export async function updatePositionPrices(
  positions: Position[]
): Promise<Map<string, { price: number; marketValue: number; unrealizedPnl: number; unrealizedReturn: number }>> {
  const symbols = [...new Set(positions.map(p => p.symbol))];
  const prices = await fetchBatchPrices(symbols);
  
  const updates = new Map();
  
  for (const position of positions) {
    const priceData = prices.get(position.symbol);
    if (!priceData) continue;
    
    const marketValue = (position.shares || 0) * priceData.price;
    const totalCost = position.total_cost || (position.shares * position.avg_cost);
    const unrealizedPnl = marketValue - totalCost;
    const unrealizedReturn = totalCost > 0 ? (unrealizedPnl / totalCost) * 100 : 0;
    
    updates.set(position.symbol, {
      price: priceData.price,
      marketValue,
      unrealizedPnl,
      unrealizedReturn
    });
  }
  
  return updates;
}

/**
 * Get mock prices for demo/offline mode
 */
export function getMockPrice(symbol: string): StockPrice | null {
  const mockPrices: Record<string, number> = {
    // US Stocks
    'AAPL': 185.50,
    'MSFT': 402.30,
    'GOOGL': 141.80,
    'AMZN': 178.25,
    'NVDA': 495.20,
    'META': 505.75,
    'TSLA': 175.30,
    'BRK.B': 408.90,
    
    // TW Stocks
    '2330': 1025.00,
    '2303': 54.20,
    '2317': 105.50,
    '2454': 1040.00,
    '2881': 23.80,
    '2882': 21.45,
    '0050': 135.50,
    '0056': 28.90,
    
    // HK Stocks
    '0700': 338.50,
    '9988': 78.90,
    '3690': 158.20,
    '9618': 23.40,
    '0001': 83.50,
    
    // CN Stocks
    '600519': 1680.00,
    '000001': 2950.00,
    '600036': 52.30,
    
    // SG Stocks
    'UOB': 29.80,
    'DBS': 35.40,
    'OCBC': 13.20,
    
    // EU Stocks
    'BMW': 92.50,
    'VWAGY': 175.80,
    'SAP': 168.90,
  };
  
  const price = mockPrices[symbol];
  if (!price) return null;
  
  const market = detectMarket(symbol);
  const previousClose = price * (0.98 + Math.random() * 0.04); // ±2% from close
  
  return {
    id: crypto.randomUUID(),
    symbol: symbol,
    price: price,
    currency: getMarketCurrency(market),
    fetched_at: new Date().toISOString(),
    previous_close: previousClose,
    change: ((price - previousClose) / previousClose) * 100
  };
}

/**
 * Validate if a symbol is valid for Yahoo Finance
 */
export function isValidSymbol(symbol: string): boolean {
  const market = detectMarket(symbol);
  
  switch (market) {
    case 'TW':
      return /^\d{4,6}$/.test(symbol);
    case 'HK':
      return /^\d{4,5}$/.test(symbol);
    case 'CN':
      return /^\d{6}$/.test(symbol);
    case 'US':
      return /^[A-Z]{1,5}$/.test(symbol);
    case 'SG':
      return /^[A-Z]{1,6}$/.test(symbol);
    default:
      return /^[A-Z0-9]{1,10}$/.test(symbol);
  }
}

/**
 * Format price for display based on currency
 */
export function formatPrice(price: number, currency: string): string {
  const locale = currency === 'TWD' || currency === 'CNY' || currency === 'JPY' ? 'zh-TW' : 'en-US';
  const decimals = currency === 'JPY' ? 0 : 2;
  
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(price);
}
