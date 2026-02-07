import { create } from 'zustand';
import {
  createAccount as apiCreateAccount,
  getAccounts as apiGetAccounts,
  updateAccount as apiUpdateAccount,
  deleteAccount as apiDeleteAccount,
  createCurrencyAccount as apiCreateCurrencyAccount,
  getCurrencyAccountsByAccountId,
  updateCurrencyAccount as apiUpdateCurrencyAccount,
  deleteCurrencyAccount as apiDeleteCurrencyAccount,
} from '../lib/db';
import type { Account, CurrencyAccount } from '../types';

interface AccountState {
  accounts: Account[];
  currencyAccounts: Map<string, CurrencyAccount[]>;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchAccounts: () => Promise<void>;
  addAccount: (account: { name: string; broker?: string; notes?: string }) => Promise<Account | null>;
  updateAccount: (id: string, updates: Partial<Account>) => Promise<Account | null>;
  removeAccount: (id: string) => Promise<boolean>;
  fetchCurrencyAccounts: (accountId: string) => Promise<void>;
  addCurrencyAccount: (acct: { account_id: string; currency: string; initial_balance: number; current_balance: number }) => Promise<CurrencyAccount | null>;
  updateCurrencyAccount: (id: string, updates: Partial<CurrencyAccount>) => Promise<CurrencyAccount | null>;
  removeCurrencyAccount: (id: string) => Promise<boolean>;
  clearError: () => void;
}

export const useAccountStore = create<AccountState>((set, get) => ({
  accounts: [],
  currencyAccounts: new Map(),
  loading: false,
  error: null,
  
  fetchAccounts: async () => {
    try {
      set({ loading: true, error: null });
      const accounts = await apiGetAccounts();
      set({ accounts, loading: false });
      
      // Also fetch currency accounts for each account
      for (const account of accounts) {
        get().fetchCurrencyAccounts(account.id);
      }
    } catch (error) {
      set({ error: 'Failed to fetch accounts', loading: false });
    }
  },
  
  addAccount: async (accountData) => {
    try {
      set({ error: null });
      const account = await apiCreateAccount({
        ...accountData,
        account_type: 'VIRTUAL'
      });
      
      set(state => ({
        accounts: [account, ...state.accounts]
      }));
      
      return account;
    } catch (error) {
      set({ error: 'Failed to create account' });
      return null;
    }
  },
  
  updateAccount: async (id, updates) => {
    try {
      set({ error: null });
      const updatedAccount = await apiUpdateAccount(id, updates);
      
      if (updatedAccount) {
        set(state => ({
          accounts: state.accounts.map(acc => 
            acc.id === id ? updatedAccount : acc
          )
        }));
        return updatedAccount;
      }
      return null;
    } catch (error) {
      set({ error: 'Failed to update account' });
      return null;
    }
  },
  
  removeAccount: async (id) => {
    try {
      set({ error: null });
      const success = await apiDeleteAccount(id);
      
      if (success) {
        set(state => ({
          accounts: state.accounts.filter(acc => acc.id !== id),
          currencyAccounts: new Map([...state.currencyAccounts].filter(([key]) => key !== id))
        }));
        return true;
      }
      return false;
    } catch (error) {
      set({ error: 'Failed to delete account' });
      return false;
    }
  },
  
  fetchCurrencyAccounts: async (accountId) => {
    try {
      const currencyAccounts = await getCurrencyAccountsByAccountId(accountId);
      set(state => {
        const newMap = new Map(state.currencyAccounts);
        newMap.set(accountId, currencyAccounts);
        return { currencyAccounts: newMap };
      });
    } catch (error) {
      console.error('Failed to fetch currency accounts:', error);
    }
  },
  
  addCurrencyAccount: async (acctData) => {
    try {
      set({ error: null });
      const currencyAccount = await apiCreateCurrencyAccount(acctData);
      
      set(state => {
        const newMap = new Map(state.currencyAccounts);
        const existing = newMap.get(acctData.account_id) || [];
        newMap.set(acctData.account_id, [...existing, currencyAccount]);
        return { currencyAccounts: newMap };
      });
      
      return currencyAccount;
    } catch (error) {
      set({ error: 'Failed to create currency account' });
      return null;
    }
  },
  
  updateCurrencyAccount: async (id, updates) => {
    try {
      set({ error: null });
      const updated = await apiUpdateCurrencyAccount(id, updates);
      
      if (updated) {
        set(state => {
          const newMap = new Map(state.currencyAccounts);
          state.currencyAccounts.forEach((accounts, accountId) => {
            newMap.set(accountId, accounts.map(acc => 
              acc.id === id ? updated : acc
            ));
          });
          return { currencyAccounts: newMap };
        });
        return updated;
      }
      return null;
    } catch (error) {
      set({ error: 'Failed to update currency account' });
      return null;
    }
  },
  
  removeCurrencyAccount: async (id) => {
    try {
      set({ error: null });
      const success = await apiDeleteCurrencyAccount(id);
      
      if (success) {
        set(state => {
          const newMap = new Map(state.currencyAccounts);
          state.currencyAccounts.forEach((accounts, accountId) => {
            newMap.set(accountId, accounts.filter(acc => acc.id !== id));
          });
          return { currencyAccounts: newMap };
        });
        return true;
      }
      return false;
    } catch (error) {
      set({ error: 'Failed to delete currency account' });
      return false;
    }
  },
  
  clearError: () => set({ error: null })
}));
