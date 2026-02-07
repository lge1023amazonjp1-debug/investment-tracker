import { useState, useEffect, useRef } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

// Stock search result type
export interface StockSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  type?: string;
}

// Stock search component props
interface StockSearchProps {
  onSelect: (stock: StockSearchResult) => void;
  placeholder?: string;
  className?: string;
}

export function StockSearch({ onSelect, placeholder, className = '' }: StockSearchProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search stocks when query changes
  useEffect(() => {
    const searchStocks = async () => {
      if (query.length < 1) {
        setResults([]);
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch(`/api/stock/search?q=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data = await response.json();
          setResults(data.slice(0, 10)); // Limit to 10 results
        }
      } catch (error) {
        console.error('Failed to search stocks:', error);
        // Fallback: suggest common stocks based on query
        const fallbackResults = getFallbackResults(query);
        setResults(fallbackResults);
      } finally {
        setIsLoading(false);
      }
    };

    // Debounce search
    const timeoutId = setTimeout(searchStocks, 300);
    return () => clearTimeout(timeoutId);
  }, [query]);

  // Fallback stock suggestions when API is not available
  function getFallbackResults(query: string): StockSearchResult[] {
    const commonStocks: StockSearchResult[] = [
      { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: 'TSLA', name: 'Tesla Inc.', exchange: 'NASDAQ', currency: 'USD', type: 'Stock' },
      { symbol: '2330.TW', name: '台積電', exchange: 'TWSE', currency: 'TWD', type: 'Stock' },
      { symbol: '0050.TW', name: '元大台灣50', exchange: 'TWSE', currency: 'TWD', type: 'ETF' },
      { symbol: '0700.HK', name: '騰訊控股', exchange: 'HKEX', currency: 'HKD', type: 'Stock' },
      { symbol: '9988.HK', name: '阿里巴巴', exchange: 'HKEX', currency: 'HKD', type: 'Stock' },
      { symbol: 'BMW.DE', name: 'BMW AG', exchange: 'Frankfurt', currency: 'EUR', type: 'Stock' },
    ];

    const lowerQuery = query.toLowerCase();
    return commonStocks.filter(
      s => s.symbol.toLowerCase().includes(lowerQuery) || 
           s.name.toLowerCase().includes(lowerQuery)
    );
  }

  const handleSelect = (stock: StockSearchResult) => {
    setQuery(stock.symbol);
    setShowDropdown(false);
    onSelect(stock);
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          placeholder={placeholder || t('portfolio.stockSearchPlaceholder')}
          className="w-full pl-10 pr-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 animate-spin" />
        )}
      </div>

      {showDropdown && results.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-64 overflow-y-auto">
          {results.map((stock) => (
            <button
              key={stock.symbol}
              onClick={() => handleSelect(stock)}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center justify-between"
            >
              <div>
                <div className="font-medium">{stock.symbol}</div>
                <div className="text-sm text-gray-500">{stock.name}</div>
              </div>
              <div className="text-xs text-gray-400">
                {stock.exchange} · {stock.currency}
              </div>
            </button>
          ))}
        </div>
      )}

      {showDropdown && query.length >= 1 && results.length === 0 && !isLoading && (
        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg p-4 text-center text-gray-500">
          {t('errors.symbolNotFound')}
        </div>
      )}
    </div>
  );
}
