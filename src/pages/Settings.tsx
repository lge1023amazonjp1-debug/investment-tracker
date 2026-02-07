import { useState, useEffect } from 'react';
import { Save, Upload, Download, TrendingUp, Lock, Globe, FileText } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { importFromCSV, validateCSV, generateCSVTemplates } from '../lib/csvImporter';
import { 
  positionsToCSV, 
  exportPortfolioToCSV, 
  downloadFile, 
  getExportFilename,
  calculateExportSummary,
  formatExportSummary 
} from '../lib/csvExporter';
import type { UserSettings, Position } from '../types';

const BENCHMARK_OPTIONS = [
  { value: '^TWII', label: '🇹🇼 台股指數 (^TWII)' },
  { value: '^GSPC', label: '🇺🇸 S&P 500 (^GSPC)' },
  { value: '^IXIC', label: '🇺🇸 NASDAQ (^IXIC)' },
  { value: '^HSI', label: '🇭🇰 恆生指數 (^HSI)' },
  { value: '^N225', label: '🇯🇵 日經225 (^N225)' },
  { value: '^SSEC', label: '🇨🇳 上證指數 (^SSEC)' },
  { value: '^STOXX50E', label: '🇪🇺 歐洲斯托克50 (^STOXX50E)' },
  { value: '^STI', label: '🇸🇬 海峽時報 (^STI)' },
  { value: '', label: '不使用比較基準' },
];

export function Settings() {
  const { t } = useTranslation();
  
  const [settings, setSettings] = useState<UserSettings>({
    user_id: 'default',
    default_currency: 'TWD',
    benchmark_symbol: '',
    theme: 'light',
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Import/Export states
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [importContent, setImportContent] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importResult, setImportResult] = useState<{ success: boolean; message: string } | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);

  useEffect(() => {
    loadSettings();
    loadPositions();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await fetch('/api/user-settings?userId=default');
      if (response.ok) {
        const data = await response.json();
        if (data) setSettings({ ...settings, ...data });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPositions = async () => {
    try {
      const data = await fetch('/api/positions').then(r => r.json());
      setPositions(data);
    } catch (error) {
      console.error('Failed to load positions:', error);
    }
  };

  const saveSettings = async () => {
    setIsSaving(true);
    try {
      await fetch('/api/user-settings', {
        method: 'POST',
        body: JSON.stringify(settings),
      });
      setSaveMessage({ type: 'success', text: t('success.saved') });
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (error) {
      setSaveMessage({ type: 'error', text: t('errors.failedToSave') });
    } finally {
      setIsSaving(false);
    }
  };

  const handleImport = async () => {
    if (!importContent.trim()) {
      setImportResult({ success: false, message: '請輸入或貼上 CSV 內容' });
      return;
    }

    const validation = validateCSV(importContent);
    if (!validation.valid) {
      setImportResult({ success: false, message: validation.errors[0] });
      return;
    }

    const result = await importFromCSV(importContent, 'default');
    if (result.success) {
      setImportResult({ success: true, message: `成功匯入 ${result.positions?.length || 0} 筆持倉` });
      // TODO: Save imported positions to server
      setTimeout(() => {
        setShowImportModal(false);
        setImportContent('');
        setImportResult(null);
      }, 2000);
    } else {
      setImportResult({ success: false, message: result.errors?.join(', ') || '匯入失敗' });
    }
  };

  const handleExport = () => {
    const csvContent = positionsToCSV(positions);
    downloadFile(csvContent, getExportFilename('positions'));
    setShowExportModal(false);
  };

  const handleFullExport = async () => {
    try {
      const [accounts, transactions, exchangeRates] = await Promise.all([
        fetch('/api/accounts').then(r => r.json()),
        fetch('/api/transactions').then(r => r.json()),
        fetch('/api/exchange-rates').then(r => r.json()),
      ]);

      const exportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        accounts,
        positions,
        transactions,
        exchangeRates,
      };

      const csvContent = exportPortfolioToCSV(exportData);
      downloadFile(csvContent, getExportFilename('portfolio'));
      setShowExportModal(false);
    } catch (error) {
      console.error('Failed to export:', error);
    }
  };

  const exportSummary = calculateExportSummary(positions, [], []);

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
          <h1 className="text-2xl font-bold">{t('settings.title')}</h1>
          <p className="text-gray-500">{t('settings.subtitle')}</p>
        </div>
        {saveMessage && (
          <div className={`px-4 py-2 rounded-md text-sm ${
            saveMessage.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}>
            {saveMessage.text}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* General Settings */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Globe size={20} /> {t('settings.general')}
          </h2>
          
          <div className="space-y-4">
            {/* Default Currency */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('settings.defaultCurrency')}
              </label>
              <select
                value={settings.default_currency}
                onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="TWD">🇹🇼 TWD - 台幣</option>
                <option value="USD">🇺🇸 USD - 美元</option>
                <option value="HKD">🇭🇰 HKD - 港幣</option>
                <option value="CNY">🇨🇳 CNY - 人民币</option>
                <option value="EUR">🇪🇺 EUR - 歐元</option>
                <option value="SGD">🇸🇬 SGD - 新加坡幣</option>
              </select>
            </div>

            {/* Theme */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('settings.theme')}
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="theme"
                    value="light"
                    checked={settings.theme === 'light'}
                    onChange={() => setSettings({ ...settings, theme: 'light' })}
                    className="focus:ring-blue-500"
                  />
                  <span>{t('settings.light')}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="theme"
                    value="dark"
                    checked={settings.theme === 'dark'}
                    onChange={() => setSettings({ ...settings, theme: 'dark' })}
                    className="focus:ring-blue-500"
                  />
                  <span>{t('settings.dark')}</span>
                </label>
              </div>
            </div>

            {/* Benchmark */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                <TrendingUp size={16} /> {t('settings.benchmark')}
              </label>
              <select
                value={settings.benchmark_symbol || ''}
                onChange={(e) => setSettings({ ...settings, benchmark_symbol: e.target.value })}
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {BENCHMARK_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                {t('settings.benchmarkPlaceholder')}
              </p>
            </div>

            <button
              onClick={saveSettings}
              disabled={isSaving}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save size={18} />
              {isSaving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </div>

        {/* Import/Export */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText size={20} /> {t('settings.import')} / {t('settings.export')}
          </h2>
          
          <div className="space-y-4">
            {/* Import Section */}
            <div className="p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <Upload size={16} /> {t('settings.import')}
              </h3>
              <p className="text-sm text-gray-600 mb-3">
                匯入 CSV 格式的持倉資料
              </p>
              <button
                onClick={() => setShowImportModal(true)}
                className="w-full px-4 py-2 border rounded-md hover:bg-gray-50 flex items-center justify-center gap-2"
              >
                <Upload size={16} />
                {t('settings.importData')}
              </button>
            </div>

            {/* Export Section */}
            <div className="p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <Download size={16} /> {t('settings.export')}
              </h3>
              <p className="text-sm text-gray-600 mb-3">
                匯出持倉資料為 CSV 檔案
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleExport}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <FileText size={16} />
                  持倉 CSV
                </button>
                <button
                  onClick={handleFullExport}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <Download size={16} />
                  完整備份
                </button>
              </div>
            </div>

            {/* Summary */}
            <div className="p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium mb-2">📊 {t('settings.export')}</h3>
              <div className="text-sm text-blue-800 space-y-1">
                <p>📈 {t('portfolio.positions')}: {exportSummary.totalPositions}</p>
                <p>💵 {t('portfolio.totalCost')}: NT$ {exportSummary.totalCost.toLocaleString()}</p>
                <p>📊 {t('portfolio.unrealizedPnL')}: NT$ {exportSummary.unrealizedPnL.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Encryption */}
        <div className="bg-white rounded-lg border p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Lock size={20} /> {t('settings.encryption')}
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('settings.encryptionHint')}
              </label>
              <input
                type="text"
                value={settings.encryption_key_hint || ''}
                onChange={(e) => setSettings({ ...settings, encryption_key_hint: e.target.value })}
                placeholder="例如：我的密碼提示"
                className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">
                設定加密金鑰提示，幫助您記住密碼
              </p>
            </div>
            
            <div className="flex items-center">
              <div className="p-4 bg-green-50 rounded-lg">
                <div className="flex items-center gap-2 text-green-700 font-medium">
                  <Lock size={16} />
                  AES-256 加密
                </div>
                <p className="text-sm text-green-600 mt-1">
                  您的資料使用軍規級加密保護
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4">
            <h2 className="text-xl font-bold mb-4">{t('settings.importData')}</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CSV 內容
                </label>
                <textarea
                  value={importContent}
                  onChange={(e) => setImportContent(e.target.value)}
                  placeholder={generateCSVTemplates()}
                  rows={10}
                  className="w-full px-3 py-2 border rounded-md font-mono text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  密碼（選填，適用於加密檔案）
                </label>
                <input
                  type="password"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                  placeholder="如果不是加密檔案，可以留空"
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>

              {importResult && (
                <div className={`p-3 rounded-md ${
                  importResult.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}>
                  {importResult.message}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowImportModal(false);
                    setImportContent('');
                    setImportResult(null);
                  }}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleImport}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {t('settings.import')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h2 className="text-xl font-bold mb-4">{t('settings.exportData')}</h2>
            
            <div className="space-y-4">
              <pre className="bg-gray-100 p-4 rounded-md text-sm overflow-auto max-h-60">
                {formatExportSummary(exportSummary)}
              </pre>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowExportModal(false)}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleExport}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {t('settings.export')} CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
