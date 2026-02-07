import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { StockSearch, type StockSearchResult } from './StockSearch';
import { useAccountStore } from '../stores/accountStore';
import type { Account, CurrencyAccount } from '../types';

interface BuyFormProps {
  onClose: () => void;
  onSuccess: () => void;
  initialSymbol?: string;
}

export function BuyForm({ onClose, onSuccess, initialSymbol }: BuyFormProps) {
  const { t } = useTranslation();
  const { accounts, currencyAccounts, fetchAccounts } = useAccountStore();

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [selectedStock, setSelectedStock] = useState<StockSearchResult | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [selectedCurrencyAccount, setSelectedCurrencyAccount] = useState<string>('');
  const [shares, setShares] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [fee, setFee] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  // Fetch accounts on mount
  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  // Set initial symbol if provided
  useEffect(() => {
    if (initialSymbol) {
      setSelectedStock({
        symbol: initialSymbol,
        name: '',
        exchange: '',
        currency: 'USD'
      });
    }
  }, [initialSymbol]);

  // Get available currency accounts for selected account
  const availableCurrencyAccounts = currencyAccounts.get(selectedAccount) || [];

  // Calculate total amount
  const sharesNum = parseFloat(shares) || 0;
  const priceNum = parseFloat(price) || 0;
  const feeNum = parseFloat(fee) || 0;
  const totalAmount = sharesNum * priceNum + feeNum;

  // Get selected currency account balance
  const selectedCA = availableCurrencyAccounts.find(ca => ca.id === selectedCurrencyAccount);
  const hasEnoughBalance = selectedCA ? selectedCA.current_balance >= totalAmount : true;

  const handleStockSelect = (stock: StockSearchResult) => {
    setSelectedStock(stock);
    setPrice('');
    setStep(2);
  };

  const handleAccountSelect = (accountId: string) => {
    setSelectedAccount(accountId);
    setSelectedCurrencyAccount('');
  };

  const handleSubmit = async () => {
    if (!selectedStock || !selectedCurrencyAccount || !shares || !price) {
      setError(t('form.required'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Create transaction
      const transactionResponse = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: selectedAccount,
          currency_acct_id: selectedCurrencyAccount,
          type: 'BUY',
          symbol: selectedStock.symbol,
          shares: parseFloat(shares),
          price: parseFloat(price),
          currency: selectedStock.currency,
          total_amount: totalAmount,
          fee: feeNum,
          exchange_rate: 1,
          transaction_date: transactionDate,
          notes: notes || null
        })
      });

      if (!transactionResponse.ok) {
        throw new Error('Failed to create transaction');
      }

      // Update position
      const positionResponse = await fetch('/api/positions/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: selectedAccount,
          symbol: selectedStock.symbol,
          shares: parseFloat(shares),
          price: parseFloat(price),
          currency: selectedStock.currency,
          type: 'BUY'
        })
      });

      if (!positionResponse.ok) {
        throw new Error('Failed to update position');
      }

      // Update currency account balance
      await fetch(`/api/currency-accounts/${selectedCurrencyAccount}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency: selectedCA?.currency,
          initial_balance: selectedCA?.initial_balance,
          current_balance: (selectedCA?.current_balance || 0) - totalAmount,
          as_of: selectedCA?.as_of
        })
      });

      onSuccess();
      onClose();
    } catch (err) {
      setError(t('errors.failedToSave'));
      console.error('Failed to record purchase:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-lg font-semibold">
            {step === 1 ? t('portfolio.buyStock') : t('portfolio.buyStock')}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={20} />
          </button>
        </div>

        {/* Progress indicator */}
        <div className="flex items-center justify-center py-4 border-b">
          <div className={`flex items-center ${step >= 1 ? 'text-blue-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= 1 ? 'bg-blue-100' : 'bg-gray-100'
            }`}>1</div>
            <span className="ml-2 text-sm">{t('portfolio.stockSearch')}</span>
          </div>
          <div className={`w-12 h-0.5 mx-2 ${step >= 2 ? 'bg-blue-600' : 'bg-gray-200'}`} />
          <div className={`flex items-center ${step >= 2 ? 'text-blue-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= 2 ? 'bg-blue-100' : 'bg-gray-100'
            }`}>2</div>
            <span className="ml-2 text-sm">{t('portfolio.purchasePrice')}</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 rounded-md text-sm">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('portfolio.symbol')}
                </label>
                <StockSearch
                  onSelect={handleStockSelect}
                  placeholder={t('portfolio.stockSearchPlaceholder')}
                />
              </div>
            </div>
          )}

          {step === 2 && selectedStock && (
            <div className="space-y-4">
              {/* Selected stock info */}
              <div className="p-3 bg-gray-50 rounded-md">
                <div className="font-medium">{selectedStock.symbol}</div>
                <div className="text-sm text-gray-500">{selectedStock.name || selectedStock.exchange}</div>
              </div>

              {/* Account selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('portfolio.account')}
                </label>
                <select
                  value={selectedAccount}
                  onChange={(e) => handleAccountSelect(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t('portfolio.selectAccount')}</option>
                  {accounts.map((account: Account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Currency account selection */}
              {selectedAccount && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('accounts.currency')}
                  </label>
                  <select
                    value={selectedCurrencyAccount}
                    onChange={(e) => setSelectedCurrencyAccount(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">{t('accounts.currency')}</option>
                    {availableCurrencyAccounts.map((ca: CurrencyAccount) => (
                      <option key={ca.id} value={ca.id}>
                        {ca.currency} - {t('accounts.balance')}: {ca.current_balance.toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Shares */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('portfolio.shares')}
                </label>
                <input
                  type="number"
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  placeholder="0"
                  min="0"
                  step="0.001"
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Price */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('portfolio.purchasePrice')} ({selectedStock.currency})
                </label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Fee */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('transactions.fee')}
                </label>
                <input
                  type="number"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="0"
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Transaction date */}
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

              {/* Total amount */}
              <div className="p-3 bg-blue-50 rounded-md">
                <div className="flex justify-between text-sm">
                  <span>{t('transactions.totalAmount')}:</span>
                  <span className="font-medium">
                    {selectedStock.currency} {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                {!hasEnoughBalance && (
                  <div className="text-red-600 text-sm mt-1">
                    {t('errors.failedToSave')}: {t('accounts.balance')}不足
                  </div>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('transactions.notes')} ({t('form.optional')})
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('transactions.notesPlaceholder')}
                  rows={2}
                  className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3 border-t">
          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            >
              {t('common.cancel')}
            </button>
          )}
          {step === 2 && (
            <button
              onClick={handleSubmit}
              disabled={isLoading || !selectedCurrencyAccount || !shares || !price || !hasEnoughBalance}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isLoading && <Loader2 size={16} className="animate-spin" />}
              {t('common.save')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
