import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';

// Simple mock translations
const mockT = (key: string) => {
  const translations: Record<string, string> = {
    'portfolio.stockSearchPlaceholder': '輸入股票代號或名稱',
    'portfolio.account': '帳戶',
    'portfolio.selectAccount': '請選擇帳戶',
    'accounts.currency': '幣別',
    'accounts.balance': '餘額',
    'transactions.totalAmount': '總金額',
    'portfolio.transactionDate': '交易日期',
    'transactions.notes': '備註',
    'form.optional': '選填',
    'form.required': '必填',
    'errors.failedToSave': '儲存失敗',
    'transactions.deposit': '入金',
    'transactions.withdrawal': '出金',
    'transactions.buy': '買入',
    'transactions.sell': '賣出',
    'transactions.title': '交易紀錄',
    'transactions.subtitle': '管理您的投資交易',
    'transactions.newTransaction': '新增交易',
    'transactions.allAccounts': '所有帳戶',
    'transactions.allTypes': '所有類型',
    'transactions.noTransactions': '暫無交易紀錄',
    'transactions.noTransactionsDesc': '開始新增您的第一筆交易吧！',
    'transactions.transactionType': '類型',
    'transactions.quantity': '數量',
    'transactions.price': '價格',
    'portfolio.symbol': '代號',
    'common.cancel': '取消',
    'common.save': '儲存',
    'common.filter': '篩選',
    'nav.dashboard': '儀表板',
    'nav.accounts': '帳戶',
    'nav.portfolio': '投資組合',
    'nav.transactions': '交易紀錄',
    'nav.settings': '設定',
    'nav.performance': '績效',
    'common.appName': '投資績效追蹤',
    'offline.title': '離線模式',
    'offline.message': '您目前沒有網路連線，部分功能可能無法使用',
    'offline.online': '在線',
    'dashboard.totalAccounts': '總帳戶數',
    'dashboard.totalValue': '總資產',
    'dashboard.unrealizedPnL': '未實現損益',
    'dashboard.totalPositions': '持倉數',
    'dashboard.totalReturn': '總報酬',
    'dashboard.cagr': '年化報酬率',
    'dashboard.maxDrawdown': '最大回撤',
    'dashboard.sharpeRatio': '夏普比率',
  };
  return translations[key] || key;
};

// Mock i18n hook
vi.mock('../../src/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => mockT(key),
    i18n: { language: 'zh-TW' },
  }),
}));

// Mock account store
const mockAccounts = [
  { id: '1', name: '永豐金', account_type: 'VIRTUAL', broker: '永豐金證券', notes: '主要台股帳戶', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: '2', name: '盈透', account_type: 'VIRTUAL', broker: 'IBKR', notes: '美股和港股帳戶', created_at: '2026-01-02T00:00:00Z', updated_at: '2026-01-02T00:00:00Z' },
];

const mockCurrencyAccounts = [
  { id: 'ca1', account_id: '1', currency: 'TWD', initial_balance: 100000, current_balance: 100000 },
  { id: 'ca2', account_id: '1', currency: 'USD', initial_balance: 0, current_balance: 0 },
  { id: 'ca3', account_id: '2', currency: 'USD', initial_balance: 5000, current_balance: 5000 },
];

vi.mock('../../src/stores/accountStore', () => ({
  useAccountStore: () => ({
    accounts: mockAccounts,
    currencyAccounts: new Map([
      ['1', [mockCurrencyAccounts[0], mockCurrencyAccounts[1]]],
      ['2', [mockCurrencyAccounts[2]]],
    ]),
    fetchAccounts: vi.fn(),
    fetchCurrencyAccounts: vi.fn(),
    addAccount: vi.fn(),
    deleteAccount: vi.fn(),
  }),
}));

// Mock db
const mockPositions = [
  { id: 'pos1', account_id: '2', symbol: 'AAPL', shares: 10, avg_cost: 150, currency: 'USD', last_price: 160, total_cost: 1500, market_value: 1600, unrealized_pnl: 100, unrealized_return: 6.67, last_updated: '2026-01-15T10:00:00Z' },
];

vi.mock('../../src/lib/db', () => ({
  getSnapshots: vi.fn(() => Promise.resolve([])),
  getAllExchangeRates: vi.fn(() => Promise.resolve([])),
  getPositions: vi.fn(() => Promise.resolve(mockPositions)),
  getUserSettings: vi.fn(() => Promise.resolve(null)),
  createTransaction: vi.fn(() => Promise.resolve({ success: true })),
  updateCurrencyAccountBalance: vi.fn(() => Promise.resolve({ success: true })),
}));

// Simple wrapper
function wrapper({ children }: { children: React.ReactNode }) {
  return <BrowserRouter>{children}</BrowserRouter>;
}

describe('Frontend Component Tests', () => {
  it('StockSearch - renders input field', async () => {
    const { StockSearch } = await import('../../src/components/StockSearch');
    render(<StockSearch />, { wrapper });
    
    // Check that search input exists
    const input = screen.getByPlaceholderText('輸入股票代號或名稱');
    expect(input).toBeTruthy();
  });

  it('AccountList - renders accounts', async () => {
    const { AccountList } = await import('../../src/components/AccountList');
    render(<AccountList />, { wrapper });
    
    // Check that account list renders
    expect(screen.getByText('永豐金')).toBeTruthy();
    expect(screen.getByText('盈透')).toBeTruthy();
  });
});
