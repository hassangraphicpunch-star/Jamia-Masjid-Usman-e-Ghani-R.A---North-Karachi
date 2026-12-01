import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  BellOff,
  Info,
  X,
  Clock,
  Megaphone,
} from 'lucide-react';
import { Language } from '../types';

export interface ActiveEmergencyAnnouncement {
  id: number;
  title: string;
  message: string;
  category: string;
  priority: 'Critical' | 'High' | 'Normal';
  language: 'ur' | 'en' | 'both';
  startsAt: string;
  expiresAt: string | null;
  createdAt: string;
}

const DISMISSED_IDS_KEY = 'jamia_dismissed_emergency_ids';

function loadDismissedIds(): number[] {
  try {
    const raw = localStorage.getItem(DISMISSED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

interface EmergencyAlertBannerProps {
  language: Language;
  pushSupported: boolean;
  vapidConfigured: boolean;
  isSubscribedPush: boolean;
  pushBusy: boolean;
  pushStatusMessage: string | null;
  onSubscribePush: () => void;
  onUnsubscribePush: () => void;
}

export const EmergencyAlertBanner: React.FC<EmergencyAlertBannerProps> = ({
  language,
  pushSupported,
  vapidConfigured,
  isSubscribedPush,
  pushBusy,
  pushStatusMessage,
  onSubscribePush,
  onUnsubscribePush,
}) => {
  const [announcements, setAnnouncements] = useState<ActiveEmergencyAnnouncement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<number[]>(() => loadDismissedIds());
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const isUrdu = language === 'ur';

  const fetchActive = useCallback(async () => {
    try {
      const res = await fetch('/api/emergency/active');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.announcements)) {
          setAnnouncements(data.announcements);
        }
      }
    } catch {
      // Offline fallback handled by Service Worker NetworkFirst cache
    }
  }, []);

  useEffect(() => {
    fetchActive();
    const timer = setInterval(fetchActive, 45000);
    const handleRefresh = () => fetchActive();
    window.addEventListener('jamia_emergency_updated', handleRefresh);

    // Check URL ?emergency=<id> deep-link from push notification click
    try {
      const params = new URLSearchParams(window.location.search);
      const emId = parseInt(params.get('emergency') || '', 10);
      if (!Number.isNaN(emId) && emId > 0) {
        setHighlightedId(emId);
        setDismissedIds((prev) => prev.filter((id) => id !== emId));
      }
    } catch {}

    const handleSwMsg = (e: MessageEvent) => {
      if (e.data?.type === 'EMERGENCY_NOTIFICATION_CLICK') {
        fetchActive();
        try {
          const u = new URL(e.data.url, window.location.origin);
          const emId = parseInt(u.searchParams.get('emergency') || '', 10);
          if (!Number.isNaN(emId) && emId > 0) {
            setHighlightedId(emId);
            setDismissedIds((prev) => prev.filter((id) => id !== emId));
          }
        } catch {}
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMsg);
    }

    return () => {
      clearInterval(timer);
      window.removeEventListener('jamia_emergency_updated', handleRefresh);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMsg);
      }
    };
  }, [fetchActive]);

  const dismissOne = (id: number) => {
    setDismissedIds((prev) => {
      const next = Array.from(new Set([...prev, id]));
      try {
        localStorage.setItem(DISMISSED_IDS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const reopenAll = () => {
    setDismissedIds([]);
    try {
      localStorage.removeItem(DISMISSED_IDS_KEY);
    } catch {}
  };

  const visibleAnnouncements = announcements.filter((a) => !dismissedIds.includes(a.id));
  const hiddenCount = announcements.length - visibleAnnouncements.length;

  return (
    <div dir={isUrdu ? 'rtl' : 'ltr'} className="w-full">
      {/* Website-wide Emergency Alert Banner(s) */}
      {visibleAnnouncements.length > 0 && (
        <div className="w-full bg-[#0B1220] border-b border-slate-800 px-3 py-2.5 space-y-2">
          <div className="max-w-7xl mx-auto space-y-2">
            {visibleAnnouncements.map((item) => {
              const isCritical = item.priority === 'Critical';
              const isHigh = item.priority === 'High';
              const isHighlighted = highlightedId === item.id;

              const containerCls = isCritical
                ? 'bg-gradient-to-r from-red-950/95 via-rose-950/90 to-red-950/95 border-red-500/80 text-red-50 shadow-lg shadow-red-950/50'
                : isHigh
                ? 'bg-gradient-to-r from-[#172033] via-amber-950/50 to-[#172033] border-[#D4AF6E]/70 text-amber-50'
                : 'bg-[#172033] border-emerald-600/50 text-slate-100';

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 sm:p-3.5 transition-all ${containerCls} ${
                    isHighlighted ? 'ring-2 ring-[#D4AF6E]' : ''
                  }`}
                  role="alert"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isCritical
                            ? 'bg-red-500/20 text-red-300 border border-red-400/50 animate-pulse'
                            : isHigh
                            ? 'bg-[#D4AF6E]/20 text-[#D4AF6E] border border-[#D4AF6E]/40'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        }`}
                      >
                        {isCritical ? (
                          <AlertOctagon className="w-4 h-4" />
                        ) : isHigh ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : (
                          <Info className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-1.5 mb-1">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                              isCritical
                                ? 'bg-red-600 text-white border-red-400'
                                : isHigh
                                ? 'bg-[#D4AF6E] text-slate-950 border-amber-300'
                                : 'bg-emerald-600 text-slate-950 border-emerald-400'
                            }`}
                          >
                            {item.priority}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-300 bg-black/30 px-2 py-0.5 rounded-md border border-white/10">
                            {item.category}
                          </span>
                          <span className="text-[11px] text-slate-300/80 flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3" />
                            {new Date(item.startsAt).toLocaleString()}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-200/95 mt-1 leading-relaxed whitespace-pre-line">
                          {item.message}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => dismissOne(item.id)}
                      className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-slate-300 hover:text-white transition-colors shrink-0"
                      aria-label={isUrdu ? 'اعلان بند کریں' : 'Dismiss alert'}
                      title={isUrdu ? 'اعلان چھپائیں' : 'Dismiss'}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Reopen Bar when active alerts were dismissed OR Push Notification Quick Opt-In Strip */}
      {(hiddenCount > 0 || (pushSupported && vapidConfigured)) && (
        <div className="w-full bg-[#070D18] border-b border-slate-800/80 px-3 py-1.5 text-[11px]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={reopenAll}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 text-[#D4AF6E] border border-[#D4AF6E]/40 font-semibold transition-colors"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>
                    {isUrdu
                      ? `ہنگامی اعلانات دوبارہ دیکھیں (${hiddenCount})`
                      : `Reopen Active Alerts (${hiddenCount})`}
                  </span>
                </button>
              )}
              {pushStatusMessage && (
                <span className="text-emerald-300 font-medium">{pushStatusMessage}</span>
              )}
            </div>

            {pushSupported && vapidConfigured && (
              <div className="flex items-center gap-2 ml-auto">
                {isSubscribedPush ? (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={onUnsubscribePush}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-700/50 font-semibold transition-colors disabled:opacity-50"
                  >
                    <BellOff className="w-3 h-3" />
                    <span>
                      {isUrdu ? 'پش الرٹس فعال ہیں (بند کریں)' : 'Alerts Enabled (Unsubscribe)'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={onSubscribePush}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/50 font-semibold transition-colors disabled:opacity-50"
                  >
                    <Bell className="w-3 h-3 animate-pulse" />
                    <span>
                      {isUrdu
                        ? 'فوری مسجد الرٹس فعال کریں'
                        : 'Enable Notifications'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
