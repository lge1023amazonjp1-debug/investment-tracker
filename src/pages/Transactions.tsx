import { useState, useEffect } from 'react';
import { Plus, Filter, Wallet } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/accountStore';
import type { Transaction, Account } from '../types';
import { format } from 'date-fns';
import { zhTW } from 'date-fns/locale';

interface TransactionFormProps {
  onClose: () => void;
  onSuccess: () => void;
  accounts: Account[];
  initialType?: 'DEPOSIT' | 'WITHDRAWAL';
}

function TransactionForm({ onClose, onSuccess, accounts, initialType }: TransactionFormProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [type, setType] = useState<'DEPOSIT' | 'WITHDRAWAL'>(initialType || 'DEPOSIT');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [currency, setCurrency] = useState<string>('USD');
  const [amount, setAmount] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState<string>('');

  const { currencyAccounts, fetchCurrencyAccounts } = useAccountStore();
  const availableCurrencyAccounts = currencyAccounts.get(selectedAccount) || [];

  const handleSubmit = async () => {
    if (!selectedAccount || !amount) {
      setError(t('form.required'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const totalAmount = parseFloat(amount);
      
      // Find or create currency account
      let currencyAccount = availableCurrencyAccounts.find(ca => ca.currency === currency);
      
      if (!currencyAccount) {
        // Create new currency account if it doesn't exist
        const createCaResponse = await fetch('/api/currency-accounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            account_id: selectedAccount,
            currency,
            initial_balance: 0,
            current_balance: 0
          })
        });
        
        if (!createCaResponse.ok) {
          throw new Error('Failed to create currency account');
        }
        
        // Refresh currency accounts and get the new one
        await fetchCurrencyAccounts(selectedAccount);
        const updatedAccounts = currencyAccounts.get(selectedAccount) || [];
        currencyAccount = updatedAccounts.find(ca => ca.currency === currency);
      }

      if (!currencyAccount) {
        setError('找不到對應的幣別帳戶');
        setIsLoading(false);
        return;
      }

      // Create transaction
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: selectedAccount,
          currency_acct_id: currencyAccount.id,
          type,
          currency,
          total_amount: type === 'DEPOSIT' ? totalAmount : -totalAmount,
          fee: 0,
          exchange_rate: 1,
          transaction_date: transactionDate,
          notes: notes || null
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create transaction');
      }

      // Update currency account balance
      const newBalance = type === 'DEPOSIT'
        ? (currencyAccount.current_balance || 0) + totalAmount
        : (currencyAccount.current_balance || 0) - totalAmount;

      await fetch(`/api/currency-accounts/${currencyAccount.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency: currencyAccount.currency,
          initial_balance: currencyAccount.initial_balance,
          current_balance: newBalance,
          as_of: currencyAccount.as_of
        })
      });

      onSuccess();
      onClose();
    } catch (err) {
      setError(t('errors.failedToSave'));
      console.error('Failed to create transaction:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-lg font-semibold">
            {type === 'DEPOSIT' ? t('transactions.deposit') : t('transactions.withdrawal')}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            ×
          </button>
        </div>

        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-md text-sm">
              {error}
            </div>
          )}

          {/* Type tabs */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType('DEPOSIT')}
              className={`flex-1 py-2 rounded-md text-sm font-medium ${
                type === 'DEPOSIT'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {t('transactions.deposit')}
            </button>
            <button
              type="button"
              onClick={() => setType('WITHDRAWAL')}
              className={`flex-1 py-2 rounded-md text-sm font-medium ${
                type === 'WITHDRAWAL'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {t('transactions.withdrawal')}
            </button>
          </div>

          {/* Account selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('portfolio.account')}
            </label>
            <select
              value={selectedAccount}
              onChange={(e) => {
                setSelectedAccount(e.target.value);
                const ca = currencyAccounts.get(e.target.value)?.[0];
                if (ca) setCurrency(ca.currency);
              }}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('portfolio.selectAccount')}</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>

          {/* Currency */}
          {selectedAccount && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('accounts.currency')}
              </label>
              {availableCurrencyAccounts.length > 0 ? (
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {availableCurrencyAccounts.map((ca) => (
                    <option key={ca.id} value={ca.currency}>
                      {ca.currency} - {t('accounts.balance')}: {ca.current_balance.toLocaleString()}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="TWD">TWD - 新台幣</option>
                    <option value="USD">USD - 美元</option>
                    <option value="HKD">HKD - 港幣</option>
                    <option value="CNY">CNY - 人民幣</option>
                    <option value="EUR">EUR - 歐元</option>
                    <option value="SGD">SGD - 新加坡幣</option>
                    <option value="JPY">JPY - 日幣</option>
                  </select>
                  <p className="mt-1 text-xs text-blue-600">
                    系統將自動為您建立此幣別帳戶
                  </p>
                </>
              )}
            </div>
          )}

          {/* Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('transactions.totalAmount')}
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              min="0"
              step="0.01"
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('portfolio.transactionDate')}
            </label>
            <input
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('transactions.notes')} ({t('form.optional')})
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 px-4 py-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || !selectedAccount || !amount}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Transactions() {
  const { t } = useTranslation();
  const { accounts, fetchAccounts } = useAccountStore();
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterAccount, setFilterAccount] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('');

  useEffect(() => {
    loadTransactions();
    fetchAccounts();
  }, []);

  const loadTransactions = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/transactions');
      if (response.ok) {
        const data = await response.json();
        setTransactions(data);
      }
    } catch (error) {
      console.error('Failed to load transactions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getAccountName = (accountId: string) => {
    return accounts.find(a => a.id === accountId)?.name || accountId.slice(0, 8);
  };

  const filteredTransactions = transactions.filter(transaction => {
    if (filterAccount && transaction.account_id !== filterAccount) return false;
    if (filterType && transaction.type !== filterType) return false;
    return true;
  });

  const formatAmount = (transaction: Transaction) => {
    const amount = transaction.total_amount || 0;
    const currency = transaction.currency || '';
    const prefix = transaction.type === 'WITHDRAWAL' ? '-' : 
                   transaction.type === 'DEPOSIT' ? '+' : 
                   transaction.type === 'SELL' ? '+' : '-';
    return `${prefix}${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ${currency}`;
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'BUY': return 'text-red-600 bg-red-50';
      case 'SELL': return 'text-green-600 bg-green-50';
      case 'DEPOSIT': return 'text-blue-600 bg-blue-50';
      case 'WITHDRAWAL': return 'text-orange-600 bg-orange-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('transactions.title')}</h1>
          <p className="text-gray-500">{t('transactions.subtitle')}</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus size={18} />
          {t('transactions.newTransaction')}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-gray-400" />
            <span className="text-sm font-medium">{t('common.filter')}</span>
          </div>
          <select
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            className="px-3 py-1.5 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">{t('transactions.allAccounts')}</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>{acc.name}</option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-1.5 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">{t('transactions.allTypes')}</option>
            <option value="BUY">{t('transactions.buy')}</option>
            <option value="SELL">{t('transactions.sell')}</option>
            <option value="DEPOSIT">{t('transactions.deposit')}</option>
            <option value="WITHDRAWAL">{t('transactions.withdrawal')}</option>
          </select>
        </div>
      </div>

      {/* Transactions List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="bg-white rounded-lg border p-12 text-center">
          <Wallet className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">{t('transactions.noTransactions')}</h3>
          <p className="text-gray-500">{t('transactions.noTransactionsDesc')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 text-left text-sm text-gray-500 border-b">
                  <th className="px-4 py-3 font-medium">{t('portfolio.transactionDate')}</th>
                  <th className="px-4 py-3 font-medium">{t('transactions.transactionType')}</th>
                  <th className="px-4 py-3 font-medium">{t('portfolio.symbol')}</th>
                  <th className="px-4 py-3 font-medium">{t('transactions.quantity')}</th>
                  <th className="px-4 py-3 font-medium">{t('transactions.price')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('transactions.totalAmount')}</th>
                  <th className="px-4 py-3 font-medium">{t('portfolio.account')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((transaction) => (
                  <tr key={transaction.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {format(new Date(transaction.transaction_date), 'yyyy/MM/dd HH:mm', { locale: zhTW })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(transaction.type)}`}>
                        {transaction.type === 'BUY' ? t('transactions.buy') :
                         transaction.type === 'SELL' ? t('transactions.sell') :
                         transaction.type === 'DEPOSIT' ? t('transactions.deposit') :
                         transaction.type === 'WITHDRAWAL' ? t('transactions.withdrawal') : transaction.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{transaction.symbol || '-'}</td>
                    <td className="px-4 py-3">{transaction.shares?.toLocaleString() || '-'}</td>
                    <td className="px-4 py-3">{transaction.price?.toFixed(2) || '-'}</td>
                    <td className={`px-4 py-3 text-right font-medium ${
                      (transaction.total_amount || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatAmount(transaction)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {getAccountName(transaction.account_id)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transaction Form Modal */}
      {showForm && (
        <TransactionForm
          onClose={() => setShowForm(false)}
          onSuccess={loadTransactions}
          accounts={accounts}
        />
      )}
    </div>
  );
}
