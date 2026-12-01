import React, { useState } from 'react';
import { WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { Language } from '../types';

interface OfflineAndUpdateBannersProps {
  language: Language;
  isOffline: boolean;
  lastSyncedAt: string | null;
  updateAvailable: boolean;
  hasUnsavedAdminChanges: boolean;
  onUpdateNow: () => Promise<boolean>;
}

export const OfflineAndUpdateBanners: React.FC<OfflineAndUpdateBannersProps> = ({
  language,
  isOffline,
  lastSyncedAt,
  updateAvailable,
  hasUnsavedAdminChanges,
  onUpdateNow,
}) => {
  const [deferredWarning, setDeferredWarning] = useState(false);
  const [updating, setUpdating] = useState(false);
  const isUrdu = language === 'ur';

  const handleClickUpdate = async () => {
    if (hasUnsavedAdminChanges) {
      setDeferredWarning(true);
      return;
    }
    setUpdating(true);
    await onUpdateNow();
  };

  if (!isOffline && !updateAvailable) return null;

  return (
    <div className="w-full z-40" dir={isUrdu ? 'rtl' : 'ltr'}>
      {isOffline && (
        <div className="bg-[#172033] border-b border-amber-500/40 text-amber-200 px-3 py-2 text-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-semibold">
                {isUrdu
                  ? 'آپ اس وقت آف لائن ہیں۔ محفوظ شدہ معلومات دکھائی جا رہی ہیں۔'
                  : 'You are currently offline. Showing saved information.'}
              </span>
            </div>
            {lastSyncedAt && (
              <span className="text-[11px] font-mono text-slate-400">
                {isUrdu ? 'آخری اپڈیٹ:' : 'Saved:'}{' '}
                {new Date(lastSyncedAt).toLocaleString()}
              </span>
            )}
          </div>
        </div>
      )}

      {updateAvailable && (
        <div className="bg-emerald-950/95 border-b border-emerald-500/50 text-emerald-100 px-3 py-2 text-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="font-semibold">
                  {isUrdu
                    ? 'مسجد ایپ کا نیا ورژن دستیاب ہے۔'
                    : 'A new version of Jamia Masjid App is available.'}
                </span>
                {deferredWarning && (
                  <span className="ml-2 inline-flex items-center gap-1 text-amber-300 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {isUrdu
                      ? 'ایڈمن پینل میں غیر محفوظ تبدیلیاں موجود ہیں؛ پہلے محفوظ کریں۔'
                      : 'Unsaved Admin changes detected — save before updating.'}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={updating}
              onClick={handleClickUpdate}
              className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
              <span>{isUrdu ? 'ابھی اپڈیٹ کریں' : 'Update Now'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
