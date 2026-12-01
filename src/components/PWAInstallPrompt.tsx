import React from 'react';
import { Download, Smartphone, X, Share, PlusSquare, CheckCircle2 } from 'lucide-react';
import { Language } from '../types';

interface PWAInstallPromptProps {
  language: Language;
  show: boolean;
  isIOS: boolean;
  isInstalled: boolean;
  hasNativePrompt: boolean;
  onInstall: () => Promise<boolean>;
  onDismiss: () => void;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  language,
  show,
  isIOS,
  isInstalled,
  hasNativePrompt,
  onInstall,
  onDismiss,
}) => {
  if (!show || isInstalled) return null;
  const isUrdu = language === 'ur';

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:w-[400px] z-50 rounded-2xl bg-[#111827]/95 backdrop-blur-xl border border-[#D4AF6E]/50 shadow-2xl shadow-black/80 p-4 text-slate-100 animate-in fade-in slide-in-from-bottom-4"
      role="dialog"
      aria-label="Install Mosque App"
    >
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#D4AF6E]/60 bg-[#0B1220] shrink-0 shadow-md">
          <img
            src="/pwa-192x192.png"
            alt="Jamia Masjid App Icon"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-white leading-snug">
              {isUrdu
                ? 'جامع مسجد عثمان غنیؓ موبائل ایپ انسٹال کریں'
                : 'Install Jamia Masjid Usman-e-Ghani R.A. App'}
            </h4>
            <button
              type="button"
              onClick={onDismiss}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            {isUrdu
              ? 'اوقاتِ نماز، اسلامی تاریخ اور ہنگامی اعلانات فوری اور آف لائن دیکھنے کے لیے ایپ ہوم اسکرین پر شامل کریں۔'
              : 'Quick access to Hanafi prayer times, Hijri calendar, and instant masjid alerts — even offline.'}
          </p>
        </div>
      </div>

      {isIOS && !hasNativePrompt ? (
        <div className="mt-3 p-3 rounded-xl bg-[#0B1220] border border-slate-700/80 text-xs text-slate-200 space-y-2">
          <p className="font-semibold text-[#D4AF6E] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5" />
            <span>
              {isUrdu
                ? 'آئی فون (Safari) پر انسٹال کرنے کا طریقہ:'
                : 'How to install on iPhone / iPad (Safari):'}
            </span>
          </p>
          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <Share className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isUrdu
                ? '1. نیچے Safari کے Share آئیکن پر ٹیپ کریں'
                : '1. Tap the Share button in Safari'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isUrdu
                ? '2. "Add to Home Screen" منتخب کریں اور Add دبائیں'
                : '2. Scroll and tap "Add to Home Screen", then Add'}
            </span>
          </div>
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={onDismiss}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              {isUrdu ? 'ابھی نہیں' : 'Not Now'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
          >
            {isUrdu ? 'ابھی نہیں' : 'Not Now'}
          </button>
          <button
            type="button"
            onClick={() => onInstall()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'ایپ انسٹال کریں' : 'Install App'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

interface PWAInstallButtonProps {
  language: Language;
  isInstallable: boolean;
  isInstalled: boolean;
  onTriggerInstall: () => void;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  isInstallable,
  isInstalled,
  onTriggerInstall,
  compact = false,
}) => {
  const isUrdu = language === 'ur';

  if (isInstalled) {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/70 text-emerald-300 border border-emerald-700/60 text-xs font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{isUrdu ? 'ایپ انسٹال ہے' : 'App Installed'}</span>
      </span>
    );
  }

  if (!isInstallable) return null;

  return (
    <button
      type="button"
      onClick={onTriggerInstall}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#1E293B] text-[#D4AF6E] border border-[#D4AF6E]/50 text-xs font-bold transition-all shadow-sm shrink-0 min-h-[38px]"
      title={isUrdu ? 'موبائل ایپ انسٹال کریں' : 'Install Mosque Mobile App'}
    >
      <Download className="w-3.5 h-3.5 shrink-0" />
      <span>{isUrdu ? 'ایپ انسٹال' : 'Install App'}</span>
    </button>
  );
};
