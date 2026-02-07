import { useState, useEffect } from 'react';
import { 
  Line, BarChart as RechartsBarChart, Bar, PieChart as RechartsPieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Area, ReferenceLine
} from 'recharts';
import { 
  TrendingUp, TrendingDown, Activity, Clock, PieChart, BarChart3, Percent, Info
} from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { takeManualSnapshot } from '../lib/snapshotScheduler';
import type { Position, DailyPortfolioSnapshot } from '../types';

type DateRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';

interface ChartDataPoint {
  date: string;
  value: number;
  benchmark?: number;
}

interface AllocationDataPoint {
  name: string;
  value: number;
  color: string;
}

export function Performance() {
  const { t } = useTranslation();
  const [snapshots, setSnapshots] = useState<DailyPortfolioSnapshot[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>('1M');
  const [isLoading, setIsLoading] = useState(true);
  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false);

  useEffect(() => {
    loadData();
  }, [dateRange]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const days = getDaysFromRange(dateRange);
      const [snapshotsData, positionsData] = await Promise.all([
        fetch(`/api/portfolio/history?days=${days}`).then(r => r.json()),
        fetch('/api/positions').then(r => r.json())
      ]);
      setSnapshots(snapshotsData);
      setPositions(positionsData);
    } catch (error) {
      console.error('Failed to load performance data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getDaysFromRange = (range: DateRange): number => {
    switch (range) {
      case '1M': return 30;
      case '3M': return 90;
      case '6M': return 180;
      case '1Y': return 365;
      case 'ALL': return 365 * 5;
      default: return 30;
    }
  };

  const handleTakeSnapshot = async () => {
    setIsTakingSnapshot(true);
    try {
      await takeManualSnapshot();
      await loadData();
    } catch (error) {
      console.error('Failed to take snapshot:', error);
    } finally {
      setIsTakingSnapshot(false);
    }
  };

  // Calculate metrics
  const calculateMetrics = () => {
    if (snapshots.length === 0) {
      return {
        totalReturn: 0,
        cagr: 0,
        maxDrawdown: 0,
        sharpeRatio: 0
      };
    }

    const firstValue = snapshots[0]?.total_value_twd || 0;
    const lastValue = snapshots[snapshots.length - 1]?.total_value_twd || 0;
    const totalReturn = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0;

    // Calculate CAGR
    const days = snapshots.length;
    const years = days / 365;
    const cagr = years > 0 && firstValue > 0 
      ? (Math.pow(lastValue / firstValue, 1 / years) - 1) * 100 
      : 0;

    // Calculate Max Drawdown
    let maxDrawdown = 0;
    let peak = firstValue;
    for (const s of snapshots) {
      if (s.total_value_twd > peak) {
        peak = s.total_value_twd;
      }
      const drawdown = (peak - s.total_value_twd) / peak;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    }

    // Simplified Sharpe Ratio (assuming 2% risk-free rate)
    const returns = snapshots.map((s, i) => 
      i > 0 ? (s.total_value_twd - snapshots[i-1].total_value_twd) / snapshots[i-1].total_value_twd : 0
    ).filter(r => !isNaN(r));
    const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const stdDev = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length);
    const sharpeRatio = stdDev > 0 ? (avgReturn - 0.02 / 252) / stdDev * Math.sqrt(252) : 0;

    return {
      totalReturn,
      cagr,
      maxDrawdown: maxDrawdown * 100,
      sharpeRatio
    };
  };

  const metrics = calculateMetrics();

  // Prepare chart data
  const portfolioChartData: ChartDataPoint[] = snapshots.map(s => ({
    date: s.snapshot_date,
    value: s.total_value_twd,
    benchmark: s.benchmark_value
  }));

  // Asset allocation data
  const allocationData: AllocationDataPoint[] = [
    { name: t('performance.cash'), value: snapshots[snapshots.length - 1]?.cash_twd || 0, color: '#3B82F6' },
    { name: t('performance.stocks'), value: snapshots[snapshots.length - 1]?.stock_value_twd || 0, color: '#10B981' }
  ];

  // Monthly returns
  const monthlyReturns = snapshots.reduce((acc: any[], s, i) => {
    if (i === 0) return acc;
    const prevValue = snapshots[i-1]?.total_value_twd || 0;
    const returnRate = prevValue > 0 ? ((s.total_value_twd - prevValue) / prevValue) * 100 : 0;
    
    const month = new Date(s.snapshot_date).toLocaleString('zh-TW', { month: 'short' });
    const existing = acc.find(a => a.month === month);
    if (existing) {
      existing.value += returnRate;
    } else {
      acc.push({ month, value: returnRate });
    }
    return acc;
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('performance.title')}</h1>
          <p className="text-gray-500">{t('performance.subtitle')}</p>
        </div>
        <div className="flex gap-2 items-center">
          {/* Date Range Selector */}
          <div className="flex bg-gray-100 rounded-lg p-1">
            {(['1M', '3M', '6M', '1Y', 'ALL'] as DateRange[]).map(range => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  dateRange === range 
                    ? 'bg-white shadow text-gray-900' 
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
          
          {/* Take Snapshot Button */}
          <button
            onClick={handleTakeSnapshot}
            disabled={isTakingSnapshot}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
          >
            <Activity size={18} />
            {isTakingSnapshot ? t('common.loading') : t('performance.takeSnapshot')}
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={t('performance.totalReturn')}
          value={`${metrics.totalReturn >= 0 ? '+' : ''}${metrics.totalReturn.toFixed(2)}%`}
          icon={metrics.totalReturn >= 0 ? TrendingUp : TrendingDown}
          positive={metrics.totalReturn >= 0}
          tooltip={t('performance.totalReturnDesc')}
        />
        <MetricCard
          title={t('performance.cagr')}
          value={`${metrics.cagr >= 0 ? '+' : ''}${metrics.cagr.toFixed(2)}%`}
          icon={Activity}
          positive={metrics.cagr >= 0}
          tooltip={t('performance.cagrDesc')}
        />
        <MetricCard
          title={t('performance.maxDrawdown')}
          value={`-${metrics.maxDrawdown.toFixed(2)}%`}
          icon={TrendingDown}
          positive={false}
          tooltip={t('performance.maxDrawdownDesc')}
        />
        <MetricCard
          title={t('performance.sharpeRatio')}
          value={metrics.sharpeRatio.toFixed(2)}
          icon={Percent}
          positive={metrics.sharpeRatio >= 1}
          tooltip={t('performance.sharpeRatioDesc')}
        />
      </div>

      {/* Portfolio Value Over Time */}
      <div className="bg-white rounded-lg border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <TrendingUp size={20} className="text-blue-600" />
            {t('performance.portfolioValue')}
          </h2>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Info size={14} />
            <span>{t('performance.valueOverTime')}</span>
          </div>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={portfolioChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis 
                dataKey="date" 
                tickFormatter={(value) => new Date(value).toLocaleDateString('zh-TW')}
                stroke="#9CA3AF"
                fontSize={12}
              />
              <YAxis 
                tickFormatter={(value) => `$${(value / 10000).toFixed(0)}萬`}
                stroke="#9CA3AF"
                fontSize={12}
              />
              <Tooltip 
                formatter={(value?: number) => [`$${(value || 0).toLocaleString()}`, '']}
                labelFormatter={(label) => new Date(label).toLocaleDateString('zh-TW')}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey="value" 
                name={t('performance.portfolio')}
                stroke="#3B82F6" 
                fill="#3B82F6" 
                fillOpacity={0.1}
              />
              {portfolioChartData.some(d => d.benchmark) && (
                <Line 
                  type="monotone" 
                  dataKey="benchmark" 
                  name={t('performance.benchmark')}
                  stroke="#EF4444" 
                  strokeWidth={2}
                  dot={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Asset Allocation */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <PieChart size={20} className="text-purple-600" />
            {t('performance.assetAllocation')}
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsPieChart>
                <Pie
                  data={allocationData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                >
                  {allocationData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value?: number) => [`$${(value || 0).toLocaleString()}`, '']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
              </RechartsPieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-4">
            {allocationData.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-gray-600">
                  {item.name}: ${(item.value / 10000).toFixed(1)}萬
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Returns */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <BarChart3 size={20} className="text-green-600" />
            {t('performance.monthlyReturns')}
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsBarChart data={monthlyReturns.slice(-12)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" stroke="#9CA3AF" fontSize={12} />
                <YAxis 
                  tickFormatter={(value?: number) => `${(value || 0).toFixed(1)}%`}
                  stroke="#9CA3AF"
                  fontSize={12}
                />
                <Tooltip 
                  formatter={(value?: number) => [`${(value || 0).toFixed(2)}%`, t('performance.monthlyReturn')]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
                />
                <ReferenceLine y={0} stroke="#9CA3AF" />
                <Bar 
                  dataKey="value" 
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                >
                  {monthlyReturns.slice(-12).map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.value >= 0 ? '#10B981' : '#EF4444'} 
                    />
                  ))}
                </Bar>
              </RechartsBarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* P&L Distribution */}
      <div className="bg-white rounded-lg border p-6">
        <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
          <Activity size={20} className="text-orange-600" />
          {t('performance.pnlDistribution')}
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsBarChart data={positions.map(p => ({
              name: p.symbol,
              pnl: (p.unrealized_pnl || 0) / 10000
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="name" stroke="#9CA3AF" fontSize={12} />
              <YAxis 
                tickFormatter={(value?: number) => `$${(value || 0)}萬`}
                stroke="#9CA3AF"
                fontSize={12}
              />
              <Tooltip 
                formatter={(value?: number) => [`$${((value || 0) * 10000).toLocaleString()}`, 'P&L']}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB' }}
              />
              <ReferenceLine y={0} stroke="#9CA3AF" />
              <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                {positions.map((p, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={(p.unrealized_pnl || 0) >= 0 ? '#10B981' : '#EF4444'} 
                  />
                ))}
              </Bar>
            </RechartsBarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Snapshot History */}
      <div className="bg-white rounded-lg border p-6">
        <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
          <Clock size={20} className="text-gray-600" />
          {t('performance.snapshotHistory')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-left text-sm text-gray-500 border-b">
                <th className="px-4 py-3 font-medium">{t('performance.date')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('performance.totalValue')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('performance.cash')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('performance.stocks')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('performance.dailyReturn')}</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.slice(-10).reverse().map((snapshot, index) => {
                const prevSnapshot = snapshots[snapshots.length - 1 - index - 1];
                const dailyReturn = prevSnapshot 
                  ? ((snapshot.total_value_twd - prevSnapshot.total_value_twd) / prevSnapshot.total_value_twd) * 100
                  : 0;
                
                return (
                  <tr key={snapshot.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {new Date(snapshot.snapshot_date).toLocaleDateString('zh-TW')}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      ${snapshot.total_value_twd.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      ${snapshot.cash_twd.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      ${snapshot.stock_value_twd.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-right font-medium ${
                      dailyReturn >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {dailyReturn >= 0 ? '+' : ''}{dailyReturn.toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Metric Card Component
function MetricCard({ 
  title, 
  value, 
  icon: Icon, 
  positive, 
  tooltip 
}: { 
  title: string; 
  value: string; 
  icon: any; 
  positive: boolean;
  tooltip: string;
}) {
  return (
    <div className="bg-white rounded-lg border p-4 relative group">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-500">{title}</span>
        <Icon size={18} className={positive ? 'text-green-600' : 'text-red-600'} />
      </div>
      <p className={`text-2xl font-bold ${positive ? 'text-gray-900' : 'text-gray-900'}`}>
        {value}
      </p>
      {/* Tooltip */}
      <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block w-48 bg-gray-900 text-white text-xs p-2 rounded shadow-lg z-10">
        {tooltip}
      </div>
    </div>
  );
}
