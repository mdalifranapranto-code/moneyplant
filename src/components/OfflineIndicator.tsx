import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-14 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/95 px-3.5 py-2 text-xs font-semibold text-rose-800 shadow-lg backdrop-blur-md whitespace-nowrap"
    >
      <WifiOff className="h-3.5 w-3.5 text-rose-600 shrink-0" />
      <span>Offline — Connect to internet to sync with Google Sheets</span>
    </div>
  );
};
