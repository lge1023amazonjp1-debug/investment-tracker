import { useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

interface CurrencyAccountFormProps {
  accountId: string;
  onSubmit: (data: { account_id: string; currency: string; initial_balance: number; current_balance: number }) => void;
  onClose: () => void;
  initialData?: { id: string; currency: string; initial_balance: number; current_balance: number };
}

const CURRENCIES = ['USD', 'HKD', 'TWD', 'CNY', 'EUR', 'SGD', 'JPY', 'GBP'];

export function CurrencyAccountForm({ accountId, onSubmit, onClose, initialData }: CurrencyAccountFormProps) {
  const { t } = useTranslation();
  const [currency, setCurrency] = useState(initialData?.currency || '');
  const [initialBalance, setInitialBalance] = useState(initialData?.initial_balance?.toString() || '0');
  const [currentBalance, setCurrentBalance] = useState(initialData?.current_balance?.toString() || '0');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currency) return;
    onSubmit({
      account_id: accountId,
      currency,
      initial_balance: parseFloat(initialBalance) || 0,
      current_balance: parseFloat(currentBalance) || 0
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-lg font-semibold">
            {initialData ? t('common.edit') : t('accounts.addCurrency')}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('accounts.currency')} *
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">{t('accounts.selectAccount')}</option>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('accounts.initialBalance')}
            </label>
            <input
              type="number"
              step="0.0001"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('accounts.currentBalance')}
            </label>
            <input
              type="number"
              step="0.0001"
              value={currentBalance}
              onChange={(e) => setCurrentBalance(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
