import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';

interface OfflineIndicatorProps {
  lang: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const t = TRANSLATIONS[lang];

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg bg-[#1C1917] border border-[#C58B17]/50 px-3.5 py-2 text-xs font-medium text-[#FBF9F5] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#C58B17] shrink-0" />
      <span>{t.offlineNotice}</span>
    </div>
  );
};
