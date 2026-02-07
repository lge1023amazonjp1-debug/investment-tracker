import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

export function OfflineIndicator() {
  const { t } = useTranslation();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOffline) {
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 flex items-center gap-3 shadow-lg">
        <WifiOff size={20} className="text-yellow-600" />
        <div>
          <p className="text-sm font-medium text-yellow-800">{t('offline.title')}</p>
          <p className="text-xs text-yellow-600">{t('offline.message')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-green-50 border border-green-200 rounded-lg px-3 py-2 flex items-center gap-2 shadow-lg">
      <Wifi size={16} className="text-green-600" />
      <span className="text-xs text-green-700">{t('offline.online')}</span>
    </div>
  );
}
