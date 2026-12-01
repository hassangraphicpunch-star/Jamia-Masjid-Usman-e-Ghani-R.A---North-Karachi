import React, { useEffect, useState } from 'react';
import { Shield, X } from 'lucide-react';
import { Language } from '../types';
import { getAnalyticsConsent, setAnalyticsConsent } from '../services/analyticsClient';

interface PrivacyConsentBannerProps {
  language: Language;
  onConsentAccepted: () => void;
}

export const PrivacyConsentBanner: React.FC<PrivacyConsentBannerProps> = ({
  language,
  onConsentAccepted,
}) => {
  const [visible, setVisible] = useState(false);
  const isUrdu = language === 'ur';

  useEffect(() => {
    const existing = getAnalyticsConsent();
    if (existing !== null) return;

    fetch('/api/analytics/config')
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg?.trackingEnabled && cfg?.consentBannerEnabled) {
          setVisible(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!visible) return null;

  const handleChoice = (choice: 'accepted' | 'declined') => {
    setAnalyticsConsent(choice);
    setVisible(false);
    if (choice === 'accepted') {
      onConsentAccepted();
    }
  };

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className="fixed bottom-3 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-md z-40 rounded-2xl bg-[#111827]/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl p-3.5 text-xs text-slate-200"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-emerald-950 border border-emerald-700/60 flex items-center justify-center shrink-0">
          <Shield className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <h5 className="font-bold text-white">
              {isUrdu ? 'رازداری اور وزیٹر شماریات' : 'Privacy & Anonymous Analytics'}
            </h5>
            <button
              type="button"
              onClick={() => handleChoice('declined')}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Dismiss privacy notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            {isUrdu
              ? 'مسجد کی ویب سائٹ کو بہتر بنانے کے لیے ہم صرف گمنام وزٹ کے اعدادوشمار محفوظ کرتے ہیں (کوئی ذاتی ڈیٹا یا IP پتہ محفوظ نہیں ہوتا)۔'
              : 'We measure anonymous page visits to improve mosque services. No personal info or raw IP addresses are ever stored.'}
          </p>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleChoice('declined')}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-colors"
            >
              {isUrdu ? 'انکار' : 'Decline'}
            </button>
            <button
              type="button"
              onClick={() => handleChoice('accepted')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold transition-colors"
            >
              {isUrdu ? 'قبول کریں' : 'Accept'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
