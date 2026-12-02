import React, { useState, useEffect, useCallback } from 'react';
import {
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  WifiOff,
  Bell,
  Download,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Language } from '../../types';

interface PWAStatsResponse {
  success: boolean;
  funnel: {
    promptShown: number;
    installed: number;
    dismissed: number;
  };
  installsByBrowser: Array<{ browser: string; deviceType: string; count: number }>;
  push: {
    vapidConfigured: boolean;
    activeSubscribers: number;
    totalSubscribers: number;
  };
  offlineSettings: {
    cachePrayerTimes: boolean;
    cacheAnnouncements: boolean;
  };
}

interface PWAManagementPanelProps {
  language: Language;
  authToken: string;
  isAppInstalled: boolean;
  canTriggerInstall: boolean;
  onTriggerInstall: () => void;
}

export const PWAManagementPanel: React.FC<PWAManagementPanelProps> = ({
  language,
  authToken,
  isAppInstalled,
  canTriggerInstall,
  onTriggerInstall,
}) => {
  const isUrdu = language === 'ur';
  const [stats, setStats] = useState<PWAStatsResponse | null>(null);
  const [swActive, setSwActive] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        setSwActive(regs.some((r) => Boolean(r.active || r.waiting || r.installing)));
      }
      const res = await fetch('/api/admin/pwa/stats', {
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (res.ok) {
        setStats(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const toggleOfflineOption = async (field: 'offlineCachePrayerTimes' | 'offlineCacheAnnouncements', value: boolean) => {
    setSaving(true);
    try {
      await fetch('/api/admin/analytics/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ [field]: value }),
      });
      await loadStats();
    } finally {
      setSaving(false);
    }
  };

  const conversionRate =
    stats && stats.funnel.promptShown > 0
      ? Math.round((stats.funnel.installed / stats.funnel.promptShown) * 100)
      : 0;

  return (
    <div className="space-y-5 max-h-[64vh] overflow-y-auto pr-1" dir={isUrdu ? 'rtl' : 'ltr'}>
      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#D4AF6E]" />
            <span>
              {isUrdu
                ? 'پروگریسو ویب ایپ (PWA) اور آف لائن سسٹم'
                : 'Progressive Web App (PWA) & Offline Control'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isUrdu
              ? 'موبائل ایپ انسٹالیشن، سروس ورکر کی صحت، پش سبسکرائبرز اور آف لائن کیش سیٹنگز۔'
              : 'Monitor installability, Service Worker health, Web Push readiness, and offline cache rules.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canTriggerInstall && !isAppInstalled && (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF6E] text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isUrdu ? 'اس ڈیوائس پر انسٹال کریں' : 'Install App'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadStats}
            className="px-2.5 py-1.5 rounded-lg bg-[#172033] text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{isUrdu ? 'ریفریش' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Health Checks */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-[#172033] border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Service Worker</span>
            {swActive ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div className="font-bold text-white">
            {swActive ? 'Registered & Active' : 'Pending / Dev Mode'}
          </div>
          <div className="text-[11px] text-slate-400">Offline precache + Push worker</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#172033] border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Web App Manifest</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-bold text-white">Jamia Masjid (#0B1220)</div>
          <div className="text-[11px] text-slate-400">
            192px, 512px, Maskable & 180px iOS PNG
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#172033] border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Web Push (VAPID)</span>
            {stats?.push.vapidConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div className="font-bold text-white">
            {stats?.push.vapidConfigured ? 'Configured & Ready' : 'VAPID Keys Not Set'}
          </div>
          <div className="text-[11px] text-slate-400">
            Active Subscribers: {stats?.push.activeSubscribers ?? 0}
          </div>
        </div>
      </div>

      {!stats?.push.vapidConfigured && (
        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-600/50 text-xs text-amber-100 space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-[#D4AF6E]">
            <Bell className="w-4 h-4" />
            <span>
              {isUrdu
                ? 'پش نوٹیفکیشنز چالو کرنے کے لیے VAPID کیز درکار ہیں'
                : 'VAPID Keys Required for Real Web Push Notifications'}
            </span>
          </div>
          <p className="text-slate-300 text-[11px]">
            Generate keys with{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/40 text-amber-300">
              npx web-push generate-vapid-keys
            </code>{' '}
            and set <code className="text-amber-300">VAPID_PUBLIC_KEY</code>,{' '}
            <code className="text-amber-300">VAPID_PRIVATE_KEY</code>, and{' '}
            <code className="text-amber-300">VAPID_SUBJECT</code> in your server environment.
          </p>
        </div>
      )}

      {/* Install Funnel Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">{isUrdu ? 'پرامپٹ دکھایا گیا' : 'Prompts Shown'}</div>
            <div className="text-xl font-black text-white font-mono mt-1">
              {stats.funnel.promptShown}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">{isUrdu ? 'ایپ انسٹالز' : 'Total Installs'}</div>
            <div className="text-xl font-black text-emerald-400 font-mono mt-1">
              {stats.funnel.installed}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">{isUrdu ? 'مسترد شدہ' : 'Dismissed'}</div>
            <div className="text-xl font-black text-slate-300 font-mono mt-1">
              {stats.funnel.dismissed}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">{isUrdu ? 'انسٹال شرح' : 'Install Rate'}</div>
            <div className="text-xl font-black text-[#D4AF6E] font-mono mt-1">
              {conversionRate}%
            </div>
          </div>
        </div>
      )}

      {/* Offline Cache Policy Controls */}
      {stats && (
        <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h5 className="font-bold text-white flex items-center gap-1.5">
              <WifiOff className="w-4 h-4 text-[#D4AF6E]" />
              <span>{isUrdu ? 'آف لائن کیش سیٹنگز' : 'Offline Cache Configuration'}</span>
            </h5>
            {saving && <span className="text-emerald-300 font-mono">Saving...</span>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#172033] border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={stats.offlineSettings.cachePrayerTimes}
                onChange={(e) =>
                  toggleOfflineOption('offlineCachePrayerTimes', e.target.checked)
                }
                className="accent-emerald-500"
              />
              <div>
                <div className="font-semibold text-white">
                  {isUrdu ? 'اوقاتِ نماز آف لائن محفوظ کریں' : 'Cache Prayer Timetable Offline'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Stores latest timetable & Hijri date for offline access
                </div>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#172033] border border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={stats.offlineSettings.cacheAnnouncements}
                onChange={(e) =>
                  toggleOfflineOption('offlineCacheAnnouncements', e.target.checked)
                }
                className="accent-emerald-500"
              />
              <div>
                <div className="font-semibold text-white">
                  {isUrdu ? 'اعلانات آف لائن محفوظ کریں' : 'Cache Announcements Offline'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Stores previously loaded announcements; admin data never cached
                </div>
              </div>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
