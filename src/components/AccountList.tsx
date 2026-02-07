import { useState } from 'react';
import { Plus, Pencil, Trash2, Wallet, MoreVertical } from 'lucide-react';
import { useAccountStore } from '../stores/accountStore';
import { useTranslation } from '../hooks/useTranslation';
import { AccountForm } from './AccountForm';
import { CurrencyAccountForm } from './CurrencyAccountForm';
import type { Account, CurrencyAccount } from '../types';

interface AccountCardProps {
  account: Account;
  currencyAccounts: CurrencyAccount[];
  onEdit: () => void;
  onDelete: () => void;
  onAddCurrency: () => void;
  onEditCurrency: (ca: CurrencyAccount) => void;
  onDeleteCurrency: (id: string) => void;
}

function AccountCard({ account, currencyAccounts, onEdit, onDelete, onAddCurrency, onEditCurrency, onDeleteCurrency }: AccountCardProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="bg-white rounded-lg border shadow-sm">
      <div className="px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-full">
            <Wallet className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-medium">{account.name}</h3>
            {account.broker && (
              <p className="text-sm text-gray-500">{account.broker}</p>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setExpanded(!expanded)}
            className="px-3 py-1 text-sm text-blue-600 hover:bg-blue-50 rounded"
          >
            {expanded ? t('common.hide') : t('common.show')} ({currencyAccounts.length})
          </button>
          
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2 hover:bg-gray-100 rounded"
            >
              <MoreVertical size={18} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-1 w-40 bg-white border rounded-md shadow-lg z-20">
                  <button
                    onClick={() => { onEdit(); setMenuOpen(false); }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                  >
                    <Pencil size={14} /> {t('common.edit')}
                  </button>
                  <button
                    onClick={() => { onDelete(); setMenuOpen(false); }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-red-600 flex items-center gap-2"
                  >
                    <Trash2 size={14} /> {t('common.delete')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      
      {expanded && (
        <div className="px-4 pb-4 border-t pt-3">
          <div className="flex justify-between items-center mb-3">
            <h4 className="text-sm font-medium text-gray-600">{t('accounts.currencyAccounts')}</h4>
            <button
              onClick={onAddCurrency}
              className="text-sm text-blue-600 hover:bg-blue-50 px-2 py-1 rounded flex items-center gap-1"
            >
              <Plus size={14} /> {t('accounts.addCurrency')}
            </button>
          </div>
          
          {currencyAccounts.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              {t('accounts.noCurrencyAccounts')}
            </p>
          ) : (
            <div className="space-y-2">
              {currencyAccounts.map((ca) => (
                <div key={ca.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{ca.currency}</span>
                    <span className="text-sm text-gray-500">
                      {t('accounts.balance')}: {ca.current_balance.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onEditCurrency(ca)}
                      className="p-1 hover:bg-gray-200 rounded"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onDeleteCurrency(ca.id)}
                      className="p-1 hover:bg-red-100 text-red-600 rounded"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AccountList() {
  const { t } = useTranslation();
  const { accounts, currencyAccounts, addAccount, updateAccount, removeAccount, addCurrencyAccount, updateCurrencyAccount, removeCurrencyAccount } = useAccountStore();
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [showCurrencyForm, setShowCurrencyForm] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<CurrencyAccount | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const handleAddAccount = (data: { name: string; broker?: string; notes?: string }) => {
    addAccount(data);
    setShowAccountForm(false);
  };

  const handleUpdateAccount = (data: { name: string; broker?: string; notes?: string }) => {
    if (editingAccount) {
      updateAccount(editingAccount.id, data);
      setEditingAccount(null);
    }
  };

  const handleDeleteAccount = (id: string) => {
    if (confirm(t('accounts.deleteAccountConfirm'))) {
      removeAccount(id);
    }
  };

  const handleAddCurrency = (accountId: string) => {
    setSelectedAccountId(accountId);
    setEditingCurrency(null);
    setShowCurrencyForm(true);
  };

  const handleEditCurrency = (ca: CurrencyAccount) => {
    setSelectedAccountId(ca.account_id);
    setEditingCurrency(ca);
    setShowCurrencyForm(true);
  };

  const handleCurrencySubmit = (data: { account_id: string; currency: string; initial_balance: number; current_balance: number }) => {
    if (editingCurrency) {
      updateCurrencyAccount(editingCurrency.id, data);
    } else {
      addCurrencyAccount(data);
    }
    setShowCurrencyForm(false);
    setEditingCurrency(null);
  };

  const handleDeleteCurrency = (id: string) => {
    if (confirm(t('accounts.deleteCurrencyConfirm'))) {
      removeCurrencyAccount(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t('accounts.title')}</h1>
          <p className="text-gray-500">{t('accounts.subtitle')}</p>
        </div>
        <button
          onClick={() => setShowAccountForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus size={18} /> {t('accounts.newAccount')}
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border">
          <Wallet className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">{t('accounts.noAccounts')}</h3>
          <p className="text-gray-500 mb-4">{t('accounts.noAccountsDesc')}</p>
          <button
            onClick={() => setShowAccountForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            {t('accounts.createAccount')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {accounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              currencyAccounts={currencyAccounts.get(account.id) || []}
              onEdit={() => setEditingAccount(account)}
              onDelete={() => handleDeleteAccount(account.id)}
              onAddCurrency={() => handleAddCurrency(account.id)}
              onEditCurrency={handleEditCurrency}
              onDeleteCurrency={handleDeleteCurrency}
            />
          ))}
        </div>
      )}

      {showAccountForm && (
        <AccountForm
          onSubmit={handleAddAccount}
          onClose={() => setShowAccountForm(false)}
        />
      )}

      {editingAccount && (
        <AccountForm
          initialData={{
            name: editingAccount.name,
            broker: editingAccount.broker,
            notes: editingAccount.notes
          }}
          onSubmit={handleUpdateAccount}
          onClose={() => setEditingAccount(null)}
        />
      )}

      {showCurrencyForm && selectedAccountId && (
        <CurrencyAccountForm
          accountId={selectedAccountId}
          initialData={editingCurrency || undefined}
          onSubmit={handleCurrencySubmit}
          onClose={() => {
            setShowCurrencyForm(false);
            setEditingCurrency(null);
          }}
        />
      )}
    </div>
  );
}
