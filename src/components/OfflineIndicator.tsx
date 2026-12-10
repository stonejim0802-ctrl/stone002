import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-[#1A1D24] border border-[#E5A93C]/40 px-4 py-2.5 text-xs font-medium text-[#F4F5F7] shadow-2xl"
    >
      <WifiOff className="w-4 h-4 text-[#E5A93C] shrink-0" aria-hidden="true" />
      <span>離線模式 · 目前使用快取內容，連線恢復後即可繼續 AI 對話</span>
    </div>
  );
}
