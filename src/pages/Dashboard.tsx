import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Wallet, DollarSign, PieChart, Activity, Target } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/accountStore';
import { getSnapshots, getAllExchangeRates, getPositions, getUserSettings } from '../lib/db';
import type { DailyPortfolioSnapshot, ExchangeRate, Position, UserSettings } from '../types';

function StatCard({ title, value, icon: Icon, trend }: { title: string; value: string; icon: React.ElementType; trend?: { value: number; positive: boolean } }) {
  return (
    <div className="bg-white rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {trend && (
            <p className={`text-sm mt-1 flex items-center gap-1 ${trend.positive ? 'text-green-600' : 'text-red-600'}`}>
              {trend.positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {trend.value.toFixed(2)}%
            </p>
          )}
        </div>
        <div className="p-3 bg-blue-100 rounded-full">
          <Icon className="h-6 w-6 text-blue-600" />
        </div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { t } = useTranslation();
  const { accounts, currencyAccounts, fetchAccounts } = useAccountStore();
  const [snapshots, setSnapshots] = useState<DailyPortfolioSnapshot[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [benchmarkData, setBenchmarkData] = useState<{ date: string; portfolio: number; benchmark: number }[]>([]);

  useEffect(() => {
    async function loadData() {
      setDataLoading(true);
      await fetchAccounts();
      try {
        const [snapshotsData, ratesData, positionsData, settingsData] = await Promise.all([
          getSnapshots(30),
          getAllExchangeRates(),
          getPositions(),
          getUserSettings('default'),
        ]);
        setSnapshots(snapshotsData);
        setExchangeRates(ratesData);
        setPositions(positionsData);
        setSettings(settingsData || null);

        // Generate benchmark comparison data
        if (snapshotsData.length > 0) {
          generateBenchmarkComparison(snapshotsData, settingsData?.benchmark_symbol);
        }
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        setDataLoading(false);
      }
    }
    loadData();
  }, [fetchAccounts]);

  const generateBenchmarkComparison = async (
    snapshotData: DailyPortfolioSnapshot[],
    benchmarkSymbol?: string
  ) => {
    if (!benchmarkSymbol) {
      // No benchmark, just use portfolio data
      setBenchmarkData(snapshotData.map(s => ({
        date: new Date(s.snapshot_date).toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' }),
        portfolio: s.total_value_twd,
        benchmark: 100, // Normalized to 100
      })));
      return;
    }

    // In production, fetch benchmark data from API
    // For now, simulate benchmark with random movement
    const baseBenchmark = 100;

    const data = snapshotData.map((s, index) => {
      // Simulate benchmark performance (±1.5% daily variance)
      const dailyChange = (Math.random() - 0.48) * 3; 
      const benchmarkValue = baseBenchmark * Math.pow(1 + dailyChange / 100, index);
      
      return {
        date: new Date(s.snapshot_date).toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' }),
        portfolio: s.total_value_twd,
        benchmark: benchmarkValue,
      };
    });

    setBenchmarkData(data);
  };

  const totalAccounts = accounts.length;
  const totalCurrencyAccounts = Array.from(currencyAccounts.values()).flat().length;
  const totalPositions = positions.length;

  // Calculate total value in TWD
  const totalValueTwd = positions.reduce((sum, p) => {
    const rate = exchangeRates.find(r => r.from_currency === p.currency && r.to_currency === 'TWD')?.rate || 1;
    return sum + (p.market_value || 0) * rate;
  }, 0);

  const totalCostTwd = positions.reduce((sum, p) => {
    const rate = exchangeRates.find(r => r.from_currency === p.currency && r.to_currency === 'TWD')?.rate || 1;
    return sum + (p.total_cost || 0) * rate;
  }, 0);

  const unrealizedPnl = totalValueTwd - totalCostTwd;
  const pnlPercent = totalCostTwd > 0 ? (unrealizedPnl / totalCostTwd) * 100 : 0;

  // Prepare chart data (portfolio value)
  const chartData = snapshots.map(s => ({
    date: new Date(s.snapshot_date).toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' }),
    value: s.total_value_twd
  })).reverse();

  // Prepare comparison chart data
  const comparisonData = benchmarkData.length > 0 ? benchmarkData : chartData.map((d) => ({
    date: d.date,
    portfolio: d.value,
    benchmark: 100,
  }));

  // Calculate benchmark return
  const benchmarkReturn = comparisonData.length > 1 
    ? ((comparisonData[comparisonData.length - 1].benchmark - comparisonData[0].benchmark) / comparisonData[0].benchmark) * 100
    : 0;

  if (dataLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('dashboard.title')}</h1>
        <p className="text-gray-500">{t('dashboard.subtitle')}</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('dashboard.totalAccounts')}
          value={totalAccounts.toString()}
          icon={Wallet}
        />
        <StatCard
          title={t('dashboard.totalValue')}
          value={`$${totalValueTwd.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
          icon={DollarSign}
          trend={{ value: pnlPercent, positive: unrealizedPnl >= 0 }}
        />
        <StatCard
          title={t('dashboard.unrealizedPnL')}
          value={`${unrealizedPnl >= 0 ? '+' : ''}${unrealizedPnl.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={unrealizedPnl >= 0 ? TrendingUp : TrendingDown}
          trend={{ value: Math.abs(pnlPercent), positive: unrealizedPnl >= 0 }}
        />
        <StatCard
          title={t('dashboard.positions')}
          value={totalPositions.toString()}
          icon={PieChart}
        />
      </div>

      {/* Charts and Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Portfolio vs Benchmark Chart */}
        <div className="lg:col-span-2 bg-white rounded-lg border p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Activity size={20} /> 
              {t('dashboard.portfolioValue')} 
              {settings?.benchmark_symbol && (
                <span className="text-sm font-normal text-gray-500">
                  vs {settings.benchmark_symbol}
                </span>
              )}
            </h2>
            {settings?.benchmark_symbol && (
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                  <span>{t('dashboard.portfolioValue')}</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded-full bg-orange-500"></div>
                  <span>{settings.benchmark_symbol}</span>
                </div>
              </div>
            )}
          </div>
          
          {comparisonData.length > 1 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={comparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
                <YAxis 
                  stroke="#9ca3af" 
                  fontSize={12} 
                  tickFormatter={(v) => {
                    if (typeof v === 'number' && v > 1000) {
                      return `${(v / 10000).toFixed(0)}w`;
                    }
                    return v.toFixed(0);
                  }}
                />
                <Tooltip 
                  formatter={(value: number | undefined, name: string | number | undefined) => {
                    const nameStr = String(name || '');
                    if (nameStr === 'benchmark') {
                      return [`${(value || 0).toFixed(2)}`, nameStr];
                    }
                    return [`$${(value || 0).toLocaleString('zh-TW')}`, nameStr];
                  }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="portfolio" 
                  stroke="#2563eb" 
                  strokeWidth={2}
                  dot={false}
                  name={t('dashboard.portfolioValue')}
                />
                {settings?.benchmark_symbol && (
                  <Line 
                    type="monotone" 
                    dataKey="benchmark" 
                    stroke="#f97316" 
                    strokeWidth={2}
                    dot={false}
                    strokeDasharray="5 5"
                    name={settings.benchmark_symbol}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-gray-500">
              {t('dashboard.noData')}
            </div>
          )}

          {/* Performance Comparison Summary */}
          {comparisonData.length > 1 && (
            <div className="mt-4 grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <p className="text-sm text-gray-500">{t('dashboard.portfolioValue')}</p>
                <p className={`text-lg font-bold ${pnlPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">
                  {settings?.benchmark_symbol || 'Benchmark'}
                </p>
                <p className={`text-lg font-bold ${benchmarkReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {benchmarkReturn >= 0 ? '+' : ''}{benchmarkReturn.toFixed(2)}%
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div className="bg-white rounded-lg border p-4">
          <h2 className="text-lg font-semibold mb-4">{t('dashboard.quickStats')}</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-600">{t('dashboard.activeAccounts')}</span>
              <span className="font-medium">{totalAccounts}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-600">{t('dashboard.currencyAccounts')}</span>
              <span className="font-medium">{totalCurrencyAccounts}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-600">{t('dashboard.totalPositions')}</span>
              <span className="font-medium">{totalPositions}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-600">{t('dashboard.exchangeRates')}</span>
              <span className="font-medium">{exchangeRates.length}</span>
            </div>

            {/* Benchmark Info */}
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded">
              <span className="text-gray-600 flex items-center gap-1">
                <Target size={14} /> 比較基準
              </span>
              <span className="font-medium text-blue-600">
                {settings?.benchmark_symbol || '未設定'}
              </span>
            </div>
          </div>

          {/* Exchange Rates */}
          {exchangeRates.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-700 mb-2">{t('dashboard.exchangeRatesSubtitle')}</h3>
              <div className="space-y-2">
                {exchangeRates.slice(0, 5).map(r => (
                  <div key={r.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">{r.from_currency}</span>
                    <span className="font-medium">{r.rate.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Positions */}
      {positions.length > 0 && (
        <div className="bg-white rounded-lg border p-4">
          <h2 className="text-lg font-semibold mb-4">{t('dashboard.recentPositions')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b">
                  <th className="pb-2 font-medium">{t('portfolio.symbol')}</th>
                  <th className="pb-2 font-medium">{t('portfolio.shares')}</th>
                  <th className="pb-2 font-medium">{t('portfolio.averageCost')}</th>
                  <th className="pb-2 font-medium">{t('portfolio.currentPrice')}</th>
                  <th className="pb-2 font-medium text-right">{t('portfolio.unrealizedPnL')}</th>
                </tr>
              </thead>
              <tbody>
                {positions.slice(0, 5).map((p) => {
                  const pnl = p.unrealized_pnl || 0;
                  const pnlClass = pnl >= 0 ? 'text-green-600' : 'text-red-600';
                  return (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="py-2 font-medium">{p.symbol}</td>
                      <td className="py-2">{p.shares.toLocaleString()}</td>
                      <td className="py-2">{p.avg_cost.toFixed(2)} {p.currency}</td>
                      <td className="py-2">{p.last_price?.toFixed(2) || '-'} {p.currency}</td>
                      <td className={`py-2 text-right ${pnlClass}`}>
                        {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Empty State */}
      {accounts.length === 0 && (
        <div className="bg-blue-50 rounded-lg p-6 text-center">
          <h3 className="text-lg font-medium text-blue-900 mb-2">{t('dashboard.welcome')}</h3>
          <p className="text-blue-700">
            {t('dashboard.welcomeDesc')}
          </p>
        </div>
      )}
    </div>
  );
}
