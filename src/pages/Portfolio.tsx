import { useState, useEffect, useCallback } from 'react';
import { Plus, RefreshCw, TrendingUp, TrendingDown, ArrowUpCircle, ArrowDownCircle, Clock, Camera } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/accountStore';
import { BuyForm } from '../components/BuyForm';
import { SellForm } from '../components/SellForm';
import { fetchBatchPrices } from '../lib/priceUpdater';
import { takeManualSnapshot } from '../lib/snapshotScheduler';
import type { Position } from '../types';

const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

export function Portfolio() {
  const { t } = useTranslation();
  const { fetchAccounts } = useAccountStore();
  
  const [positions, setPositions] = useState<Position[]>([]);
  const [exchangeRates, setExchangeRates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false);
  const [showBuyForm, setShowBuyForm] = useState(false);
  const [showSellForm, setShowSellForm] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [nextRefresh, setNextRefresh] = useState<number>(AUTO_REFRESH_INTERVAL / 1000);

  useEffect(() => {
    loadData();
    
    // Auto-refresh timer
    const refreshTimer = setInterval(() => {
      setNextRefresh(prev => {
        if (prev <= 1) {
          refreshPrices();
          return AUTO_REFRESH_INTERVAL / 1000;
        }
        return prev - 1;
      });
    }, 1000);
    
    return () => clearInterval(refreshTimer);
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      await fetchAccounts();
      const [positionsData, ratesData] = await Promise.all([
        fetch('/api/positions').then(r => r.json()),
        fetch('/api/exchange-rates').then(r => r.json())
      ]);
      setPositions(positionsData);
      setExchangeRates(ratesData);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Failed to load portfolio data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshPrices = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const symbols = [...new Set(positions.map(p => p.symbol))];
      if (symbols.length === 0) return;

      const prices = await fetchBatchPrices(symbols);
      
      setPositions(prev => prev.map(position => {
        const priceData = prices.get(position.symbol);
        if (!priceData) return position;

        const marketValue = (position.shares || 0) * priceData.price;
        const totalCost = position.total_cost || (position.shares * position.avg_cost);
        const unrealizedPnl = marketValue - totalCost;
        const unrealizedReturn = totalCost > 0 ? (unrealizedPnl / totalCost) * 100 : 0;

        return {
          ...position,
          last_price: priceData.price,
          market_value: marketValue,
          unrealized_pnl: unrealizedPnl,
          unrealized_return: unrealizedReturn,
          last_updated: new Date().toISOString()
        };
      }));

      setLastUpdated(new Date());
      setNextRefresh(AUTO_REFRESH_INTERVAL / 1000);
    } catch (error) {
      console.error('Failed to refresh prices:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [positions]);

  const getExchangeRate = (currency: string) => {
    if (currency === 'TWD') return 1;
    const rate = exchangeRates.find(r => r.from_currency === currency && r.to_currency === 'TWD');
    return rate?.rate || 1;
  };

  const formatCurrency = (value: number, currency: string) => {
    const rate = getExchangeRate(currency);
    const twdValue = value * rate;
    return `NT$ ${twdValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  };

  const formatTimeRemaining = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTakeSnapshot = async () => {
    setIsTakingSnapshot(true);
    try {
      await takeManualSnapshot();
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Failed to take snapshot:', error);
    } finally {
      setIsTakingSnapshot(false);
    }
  };

  const totalValue = positions.reduce((sum, p) => sum + (p.market_value || 0), 0);
  const totalCost = positions.reduce((sum, p) => sum + (p.total_cost || 0), 0);
  const totalPnL = totalValue - totalCost;
  const totalPnLPercent = totalCost > 0 ? (totalPnL / totalCost) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('portfolio.title')}</h1>
          <p className="text-gray-500">{t('portfolio.subtitle')}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={handleTakeSnapshot}
            disabled={isTakingSnapshot}
            className="px-4 py-2 border rounded-md hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
            title={t('performance.takeSnapshot')}
          >
            <Camera size={18} className={isTakingSnapshot ? 'animate-pulse' : ''} />
            {t('performance.takeSnapshot')}
          </button>
          <button
            onClick={refreshPrices}
            disabled={isRefreshing}
            className="px-4 py-2 border rounded-md hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
            {t('common.refresh')}
          </button>
          <button
            onClick={() => setShowBuyForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2"
          >
            <Plus size={18} />
            {t('portfolio.buyStock')}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">{t('portfolio.totalCost')}</p>
          <p className="text-2xl font-bold mt-1">
            NT$ {totalCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">{t('portfolio.marketValue')}</p>
          <p className="text-2xl font-bold mt-1">
            NT$ {totalValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className={`rounded-lg border p-4 ${
          totalPnL >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
        }`}>
          <p className="text-sm text-gray-500">{t('portfolio.unrealizedPnL')}</p>
          <p className={`text-2xl font-bold mt-1 flex items-center gap-2 ${
            totalPnL >= 0 ? 'text-green-600' : 'text-red-600'
          }`}>
            {totalPnL >= 0 ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
            {totalPnL >= 0 ? '+' : ''}{totalPnL.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            <span className="text-lg font-normal">
              ({totalPnLPercent >= 0 ? '+' : ''}{totalPnLPercent.toFixed(2)}%)
            </span>
          </p>
        </div>
      </div>

      {/* Positions Table */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : positions.length === 0 ? (
        <div className="bg-white rounded-lg border p-12 text-center">
          <TrendingUp className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">{t('portfolio.noPositions')}</h3>
          <p className="text-gray-500 mb-4">{t('portfolio.noPositionsDesc')}</p>
          <button
            onClick={() => setShowBuyForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            {t('portfolio.buyStock')}
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 text-left text-sm text-gray-500 border-b">
                  <th className="px-4 py-3 font-medium">{t('portfolio.symbol')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.shares')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.averageCost')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.currentPrice')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.marketValue')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.unrealizedPnL')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('portfolio.returnRate')}</th>
                  <th className="px-4 py-3 font-medium text-center">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((position) => {
                  const pnl = position.unrealized_pnl || 0;
                  const pnlPercent = position.unrealized_return || 0;
                  const isPositive = pnl >= 0;

                  return (
                    <tr key={position.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium">{position.symbol}</div>
                        <div className="text-xs text-gray-400">{position.currency}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {position.shares.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {position.avg_cost.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {position.last_price?.toFixed(2) || '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatCurrency(position.market_value || 0, position.currency)}
                      </td>
                      <td className={`px-4 py-3 text-right font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                        <div className="flex items-center justify-end gap-1">
                          {isPositive ? <ArrowUpCircle size={14} /> : <ArrowDownCircle size={14} />}
                          {formatCurrency(Math.abs(pnl), position.currency)}
                        </div>
                      </td>
                      <td className={`px-4 py-3 text-right font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                        {isPositive ? '+' : ''}{pnlPercent.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => setShowSellForm(true)}
                          className="px-3 py-1 text-sm border rounded hover:bg-gray-50"
                        >
                          {t('transactions.sell')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Last Updated & Auto-refresh Status */}
      {positions.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-gray-400">
          <div className="flex items-center gap-2">
            <Clock size={14} />
            <span>
              {t('portfolio.lastUpdated')}: {lastUpdated ? lastUpdated.toLocaleString('zh-TW') : '-'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <RefreshCw size={14} />
            <span>
              {t('portfolio.autoRefresh')} {formatTimeRemaining(nextRefresh)}
            </span>
          </div>
        </div>
      )}

      {/* Buy Form Modal */}
      {showBuyForm && (
        <BuyForm
          onClose={() => setShowBuyForm(false)}
          onSuccess={loadData}
        />
      )}

      {/* Sell Form Modal */}
      {showSellForm && (
        <SellForm
          onClose={() => setShowSellForm(false)}
          onSuccess={loadData}
          positions={positions}
        />
      )}
    </div>
  );
}
