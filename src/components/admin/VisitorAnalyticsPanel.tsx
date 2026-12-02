import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Users,
  Eye,
  TrendingUp,
  TrendingDown,
  Smartphone,
  Monitor,
  Tablet,
  Globe,
  Activity,
  Download,
  Printer,
  RefreshCw,
  Shield,
  Calendar,
  FileText,
  Clock,
} from 'lucide-react';
import { Language } from '../../types';

interface AnalyticsSummaryResponse {
  success: boolean;
  range: string;
  window: { startIso: string; endIso: string };
  overview: {
    todayVisitors: number;
    todayPageViews: number;
    weeklyVisitors: number;
    weeklyPageViews: number;
    monthlyVisitors: number;
    monthlyPageViews: number;
    totalVisitors: number;
    totalPageViews: number;
    uniqueVisitors: number;
    returningVisitors: number;
    avgPagesPerVisit: number;
    windowVisitors: number;
    windowPageViews: number;
    visitorGrowthPct: number;
    pageviewGrowthPct: number;
  };
  charts: {
    daily: Array<{ date: string; pageviews: number; visitors: number }>;
    weekly: Array<{ period: string; pageviews: number; visitors: number }>;
    monthly: Array<{ period: string; pageviews: number; visitors: number }>;
  };
  topPages: Array<{
    path: string;
    pageTitle: string;
    views: number;
    uniqueVisitors: number;
    percentage: number;
  }>;
  devices: Array<{ label: string; count: number }>;
  operatingSystems: Array<{ label: string; count: number }>;
  browsers: Array<{ label: string; count: number }>;
  geography: {
    countries: Array<{ label: string; visitors: number; views: number }>;
    cities: Array<{ label: string; country: string; visitors: number; views: number }>;
  };
  realtime: {
    estimatedActiveVisitors: number;
    verifiedUniqueToday: number;
    activeWindowMinutes: number;
    activeSessions: Array<{
      sessionId: string;
      path: string;
      pageTitle: string;
      deviceType: string;
      browser: string;
      country: string;
      city: string;
      lastActivityAt: string;
    }>;
    recentActivity: Array<{
      id: number;
      path: string;
      pageTitle: string;
      deviceType: string;
      browser: string;
      os: string;
      country: string;
      city: string;
      createdAt: string;
    }>;
    lastActivityAt: string | null;
  };
  settings: {
    trackingEnabled: boolean;
    consentBannerEnabled: boolean;
    excludeAdminTraffic: boolean;
    retentionDays: number;
  };
}

interface VisitorAnalyticsPanelProps {
  language: Language;
  authToken: string;
}

export const VisitorAnalyticsPanel: React.FC<VisitorAnalyticsPanelProps> = ({
  language,
  authToken,
}) => {
  const isUrdu = language === 'ur';
  const [range, setRange] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState<string>(
    new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState<string>(new Date().toISOString().slice(0, 10));
  const [chartView, setChartView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [data, setData] = useState<AnalyticsSummaryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [exportingCsv, setExportingCsv] = useState<boolean>(false);
  const [showMonthlyReportModal, setShowMonthlyReportModal] = useState<boolean>(false);

  const loadSummary = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('startDate', customStart);
        params.set('endDate', customEnd);
      }
      const res = await fetch(`/api/admin/analytics/summary?${params.toString()}`, {
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load analytics');
      }
      const json = (await res.json()) as AnalyticsSummaryResponse;
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Error loading analytics');
    } finally {
      setLoading(false);
    }
  }, [authToken, range, customStart, customEnd]);

  useEffect(() => {
    loadSummary();
    const timer = setInterval(loadSummary, 20000);
    return () => clearInterval(timer);
  }, [loadSummary]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('startDate', customStart);
        params.set('endDate', customEnd);
      }
      const res = await fetch(`/api/admin/analytics/export?${params.toString()}`, {
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jamia-masjid-analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e?.message || 'Could not export CSV');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleUpdatePrivacy = async (patch: Record<string, any>) => {
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/analytics/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        await loadSummary();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const seriesData =
    chartView === 'weekly'
      ? (data?.charts.weekly || []).map((w) => ({
          label: w.period,
          visitors: w.visitors,
          pageviews: w.pageviews,
        }))
      : chartView === 'monthly'
      ? (data?.charts.monthly || []).map((m) => ({
          label: m.period,
          visitors: m.visitors,
          pageviews: m.pageviews,
        }))
      : (data?.charts.daily || []).map((d) => ({
          label: d.date,
          visitors: d.visitors,
          pageviews: d.pageviews,
        }));

  const maxChartVal = Math.max(
    1,
    ...seriesData.map((item) => Math.max(item.visitors, item.pageviews))
  );

  const overview = data?.overview;

  return (
    <div className="space-y-5 max-h-[64vh] overflow-y-auto pr-1" dir={isUrdu ? 'rtl' : 'ltr'}>
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B1220] border border-slate-800">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#D4AF6E]" />
            <span>
              {isUrdu
                ? 'وزیٹر اینالیٹکس ڈیش بورڈ (حقیقی ڈیٹا)'
                : 'Visitor Analytics Dashboard (Real-Time SQL Data)'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isUrdu
              ? 'خالص حقیقی وزیٹر ڈیٹا — ایڈمن ٹریفک اور ذاتی IP پتے محفوظ نہیں کیے جاتے۔'
              : '100% real visitor telemetry — admin traffic excluded & no raw IP addresses stored.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSummary}
            className="px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#1E293B] text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{isUrdu ? 'ریفریش' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            disabled={exportingCsv}
            onClick={handleExportCsv}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'CSV ایکسپورٹ' : 'Export CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-2.5 py-1.5 rounded-lg bg-[#172033] hover:bg-[#1E293B] text-[#D4AF6E] border border-[#D4AF6E]/40 text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'PDF / پرنٹ' : 'Print / PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMonthlyReportModal(true)}
            className="px-2.5 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/70 text-[#D4AF6E] border border-[#D4AF6E]/50 text-xs font-semibold flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'ماہانہ رپورٹ' : 'Monthly Report'}</span>
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'today', en: 'Today', ur: 'آج' },
            { id: '7d', en: 'Last 7 Days', ur: 'گزشتہ 7 دن' },
            { id: '30d', en: 'Last 30 Days', ur: 'گزشتہ 30 دن' },
            { id: '90d', en: 'Last 90 Days', ur: 'گزشتہ 90 دن' },
            { id: 'custom', en: 'Custom Range', ur: 'مخصوص تاریخ' },
          ] as const
        ).map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setRange(btn.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              range === btn.id
                ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold'
                : 'bg-[#172033] text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {isUrdu ? btn.ur : btn.en}
          </button>
        ))}

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto bg-[#0B1220] p-1.5 rounded-lg border border-slate-700">
            <Calendar className="w-3.5 h-3.5 text-[#D4AF6E]" />
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-[#172033] text-white text-xs px-2 py-1 rounded border border-slate-700"
            />
            <span className="text-slate-400 text-xs">→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-[#172033] text-white text-xs px-2 py-1 rounded border border-slate-700"
            />
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 text-xs">
          {error}
        </div>
      )}

      {/* A. Overview KPI Cards */}
      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                label: isUrdu ? 'آج کے وزیٹرز / پیجز' : "Today's Visitors / Views",
                value: `${overview.todayVisitors} / ${overview.todayPageViews}`,
                sub: isUrdu ? 'آج' : 'Today',
              },
              {
                label: isUrdu ? 'ہفتہ وار وزیٹرز / پیجز' : 'Weekly Visitors / Views',
                value: `${overview.weeklyVisitors} / ${overview.weeklyPageViews}`,
                sub: isUrdu ? '7 دن' : '7 Days',
              },
              {
                label: isUrdu ? 'ماہانہ وزیٹرز / پیجز' : 'Monthly Visitors / Views',
                value: `${overview.monthlyVisitors} / ${overview.monthlyPageViews}`,
                sub: isUrdu ? '30 دن' : '30 Days',
              },
              {
                label: isUrdu ? 'کل وزیٹرز / پیج ویوز' : 'Total Visitors / Views',
                value: `${overview.totalVisitors} / ${overview.totalPageViews}`,
                sub: isUrdu ? 'کل ریکارڈ' : 'All Recorded',
              },
            ].map((card, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-[#172033] border border-slate-700/80 space-y-1"
              >
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{card.label}</span>
                  <span className="text-[10px] font-mono text-[#D4AF6E]">{card.sub}</span>
                </div>
                <div className="text-lg font-extrabold text-white font-mono">{card.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isUrdu ? 'منفرد وزیٹرز' : 'Unique Visitors'}</span>
              </div>
              <div className="text-xl font-black text-emerald-300 font-mono mt-1">
                {overview.uniqueVisitors}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5 text-[#D4AF6E]" />
                <span>{isUrdu ? 'دوبارہ آنے والے وزیٹرز' : 'Returning Visitors'}</span>
              </div>
              <div className="text-xl font-black text-[#D4AF6E] font-mono mt-1">
                {overview.returningVisitors}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                <span>{isUrdu ? 'اوسط صفحات فی وزٹ' : 'Avg Pages / Visit'}</span>
              </div>
              <div className="text-xl font-black text-white font-mono mt-1">
                {overview.avgPagesPerVisit}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B1220] border border-slate-800">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                {overview.visitorGrowthPct >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                )}
                <span>{isUrdu ? 'نمو بمقابلہ گزشتہ دورانیہ' : 'Period Growth'}</span>
              </div>
              <div
                className={`text-xl font-black font-mono mt-1 ${
                  overview.visitorGrowthPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {overview.visitorGrowthPct >= 0 ? '+' : ''}
                {overview.visitorGrowthPct}%
              </div>
              <div className="text-[10px] text-slate-500">
                Views: {overview.pageviewGrowthPct >= 0 ? '+' : ''}
                {overview.pageviewGrowthPct}%
              </div>
            </div>
          </div>
        </>
      )}

      {/* B. Real-Time Analytics Box */}
      {data?.realtime && (
        <div className="p-3.5 rounded-xl bg-[#111827] border border-emerald-700/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <h5 className="text-xs font-bold text-white uppercase tracking-wide">
                {isUrdu ? 'ریئل ٹائم ٹریفک مانیٹر' : 'Real-Time Traffic Activity'}
              </h5>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-mono font-bold">
                {isUrdu ? 'تخمینی فعال (5 منٹ):' : 'Estimated Active (5m):'}{' '}
                {data.realtime.estimatedActiveVisitors}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#172033] text-[#D4AF6E] border border-[#D4AF6E]/40 font-mono font-bold">
                {isUrdu ? 'آج مصدقہ منفرد:' : 'Verified Unique Today:'}{' '}
                {data.realtime.verifiedUniqueToday}
              </span>
              {data.realtime.lastActivityAt && (
                <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3" />
                  {new Date(data.realtime.lastActivityAt).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>

          {data.realtime.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isUrdu
                ? 'ابھی تک کوئی عوامی سرگرمی ریکارڈ نہیں ہوئی۔ عوامی ویب سائٹ دیکھنے پر ڈیٹا یہاں ظاہر ہوگا۔'
                : 'No recorded public visitor events yet. Public visits will appear here in real time.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
              {data.realtime.recentActivity.slice(0, 8).map((act) => (
                <div
                  key={act.id}
                  className="p-2 rounded-lg bg-[#0B1220] border border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{act.pageTitle}</div>
                    <div className="text-slate-400 truncate font-mono">
                      {act.path} • {act.deviceType} • {act.browser} ({act.city}, {act.country})
                    </div>
                  </div>
                  <span className="text-slate-500 font-mono shrink-0">
                    {new Date(act.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* C. Interactive Traffic Charts */}
      <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#D4AF6E]" />
            <h5 className="text-xs font-bold text-white uppercase">
              {isUrdu ? 'ٹریفک رجحانات (وزیٹرز بمقابلہ ویوز)' : 'Traffic Trends (Visitors vs Page Views)'}
            </h5>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'daily', en: 'Daily', ur: 'روزانہ' },
                { id: 'weekly', en: 'Weekly', ur: 'ہفتہ وار' },
                { id: 'monthly', en: 'Monthly', ur: 'ماہانہ' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setChartView(t.id);
                  setHoveredIdx(null);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                  chartView === t.id
                    ? 'bg-[#D4AF6E] text-slate-950 font-bold'
                    : 'bg-[#172033] text-slate-300 hover:bg-slate-800'
                }`}
              >
                {isUrdu ? t.ur : t.en}
              </button>
            ))}
          </div>
        </div>

        {seriesData.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {isUrdu
              ? 'منتخب مدت کے لیے کوئی ٹریفک ریکارڈ موجود نہیں ہے۔'
              : 'No recorded traffic for the selected date range yet.'}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                  {isUrdu ? 'پیج ویوز' : 'Page Views'}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#D4AF6E] inline-block" />
                  {isUrdu ? 'منفرد وزیٹرز' : 'Unique Visitors'}
                </span>
              </div>
              {hoveredIdx !== null && seriesData[hoveredIdx] && (
                <span className="font-mono text-white bg-[#172033] px-2 py-0.5 rounded border border-slate-700">
                  {seriesData[hoveredIdx].label}: {seriesData[hoveredIdx].visitors} visitors /{' '}
                  {seriesData[hoveredIdx].pageviews} views
                </span>
              )}
            </div>

            <div className="w-full overflow-x-auto">
              <div className="min-w-[420px] h-44 flex items-end gap-1.5 pt-4 pb-1 px-1 border-b border-slate-800">
                {seriesData.map((pt, idx) => {
                  const viewPct = Math.max(4, Math.round((pt.pageviews / maxChartVal) * 100));
                  const visPct = Math.max(4, Math.round((pt.visitors / maxChartVal) * 100));
                  return (
                    <div
                      key={pt.label}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end group cursor-pointer"
                    >
                      <div className="w-full flex items-end justify-center gap-0.5 h-32">
                        <div
                          style={{ height: `${viewPct}%` }}
                          className="w-1/2 max-w-[14px] rounded-t bg-emerald-500/80 group-hover:bg-emerald-400 transition-all"
                          title={`${pt.label}: ${pt.pageviews} views`}
                        />
                        <div
                          style={{ height: `${visPct}%` }}
                          className="w-1/2 max-w-[14px] rounded-t bg-[#D4AF6E]/90 group-hover:bg-amber-300 transition-all"
                          title={`${pt.label}: ${pt.visitors} visitors`}
                        />
                      </div>
                      <span className="text-[9px] text-slate-400 font-mono truncate max-w-full">
                        {pt.label.slice(-5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* D. Most Visited Pages */}
      <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3">
        <h5 className="text-xs font-bold text-white uppercase">
          {isUrdu ? 'سب سے زیادہ دیکھے جانے والے صفحات' : 'Most Visited Pages'}
        </h5>
        {!data?.topPages.length ? (
          <p className="text-xs text-slate-400">
            {isUrdu ? 'ابھی تک کوئی ڈیٹا نہیں۔' : 'No page visits recorded in this period.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">{isUrdu ? 'صفحہ' : 'Page Name'}</th>
                  <th className="py-2 pr-3">URL</th>
                  <th className="py-2 pr-3">{isUrdu ? 'کل ویوز' : 'Total Views'}</th>
                  <th className="py-2 pr-3">{isUrdu ? 'منفرد وزیٹرز' : 'Unique Visitors'}</th>
                  <th className="py-2">% Traffic</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.topPages.map((p) => (
                  <tr key={p.path} className="text-slate-200">
                    <td className="py-2 pr-3 font-semibold text-white">{p.pageTitle}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">{p.path}</td>
                    <td className="py-2 pr-3 font-mono font-bold text-emerald-300">{p.views}</td>
                    <td className="py-2 pr-3 font-mono text-[#D4AF6E]">{p.uniqueVisitors}</td>
                    <td className="py-2 font-mono">{p.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* E. Device, OS, Browser & Geographic Analytics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3">
          <h5 className="text-xs font-bold text-white uppercase flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span>{isUrdu ? 'ڈیوائسز، سسٹم اور براؤزرز' : 'Devices, OS & Browsers'}</span>
          </h5>

          <div className="space-y-2 text-xs">
            <div className="text-[11px] text-slate-400 font-semibold">Devices</div>
            {(data?.devices || []).length === 0 ? (
              <p className="text-xs text-slate-500">No device data yet.</p>
            ) : (
              data?.devices.map((d) => (
                <div key={d.label} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-200 capitalize">
                    {d.label === 'mobile' ? (
                      <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                    ) : d.label === 'tablet' ? (
                      <Tablet className="w-3.5 h-3.5 text-[#D4AF6E]" />
                    ) : (
                      <Monitor className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    {d.label}
                  </span>
                  <span className="font-mono font-bold text-white">{d.count}</span>
                </div>
              ))
            )}

            <div className="text-[11px] text-slate-400 font-semibold pt-2 border-t border-slate-800">
              Operating Systems & Browsers
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                {(data?.operatingSystems || []).map((o) => (
                  <div key={o.label} className="flex justify-between text-[11px]">
                    <span className="text-slate-300">{o.label}</span>
                    <span className="font-mono text-[#D4AF6E]">{o.count}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                {(data?.browsers || []).map((b) => (
                  <div key={b.label} className="flex justify-between text-[11px]">
                    <span className="text-slate-300">{b.label}</span>
                    <span className="font-mono text-emerald-300">{b.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3">
          <h5 className="text-xs font-bold text-white uppercase flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#D4AF6E]" />
            <span>{isUrdu ? 'جغرافیائی تفصیلات (ممالک و شہر)' : 'Geographic Analytics'}</span>
          </h5>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400 font-semibold">Countries</div>
              {(data?.geography.countries || []).length === 0 ? (
                <p className="text-slate-500 text-[11px]">No data yet</p>
              ) : (
                data?.geography.countries.map((c) => (
                  <div key={c.label} className="flex justify-between">
                    <span className="text-slate-200 truncate">{c.label}</span>
                    <span className="font-mono text-emerald-300">{c.visitors}</span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400 font-semibold">Cities</div>
              {(data?.geography.cities || []).length === 0 ? (
                <p className="text-slate-500 text-[11px]">No data yet</p>
              ) : (
                data?.geography.cities.map((c, idx) => (
                  <div key={`${c.label}-${idx}`} className="flex justify-between">
                    <span className="text-slate-200 truncate">{c.label}</span>
                    <span className="font-mono text-[#D4AF6E]">{c.visitors}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* F. Privacy & Data Protection Controls */}
      {data?.settings && (
        <div className="p-4 rounded-xl bg-[#172033] border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-white uppercase flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>
                {isUrdu
                  ? 'رازداری اور ڈیٹا پروٹیکشن کنٹرولز'
                  : 'Privacy & Data Retention Controls'}
              </span>
            </h5>
            {savingSettings && (
              <span className="text-[11px] text-emerald-300 font-mono">Saving...</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-[#0B1220] border border-slate-800">
              <input
                type="checkbox"
                checked={data.settings.trackingEnabled}
                onChange={(e) => handleUpdatePrivacy({ trackingEnabled: e.target.checked })}
                className="accent-emerald-500"
              />
              <span className="text-slate-200">
                {isUrdu ? 'وزیٹر ٹریکنگ فعال' : 'Analytics Tracking'}
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-[#0B1220] border border-slate-800">
              <input
                type="checkbox"
                checked={data.settings.consentBannerEnabled}
                onChange={(e) => handleUpdatePrivacy({ consentBannerEnabled: e.target.checked })}
                className="accent-emerald-500"
              />
              <span className="text-slate-200">
                {isUrdu ? 'اجازت بینر دکھائیں' : 'Consent Banner'}
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-[#0B1220] border border-slate-800">
              <input
                type="checkbox"
                checked={data.settings.excludeAdminTraffic}
                onChange={(e) => handleUpdatePrivacy({ excludeAdminTraffic: e.target.checked })}
                className="accent-emerald-500"
              />
              <span className="text-slate-200">
                {isUrdu ? 'ایڈمن وزٹس خارج کریں' : 'Exclude Admin Visits'}
              </span>
            </label>

            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#0B1220] border border-slate-800">
              <span className="text-slate-300">{isUrdu ? 'مدتِ محفوظی:' : 'Retention:'}</span>
              <select
                value={data.settings.retentionDays}
                onChange={(e) =>
                  handleUpdatePrivacy({ retentionDays: parseInt(e.target.value, 10) })
                }
                className="bg-[#172033] text-white px-2 py-1 rounded border border-slate-700"
              >
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
                <option value={180}>180 Days</option>
                <option value={365}>365 Days</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Report Modal */}
      {showMonthlyReportModal && data && (
        <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-[#D4AF6E]/50 rounded-2xl max-w-lg w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white">
                {isUrdu
                  ? 'جامع مسجد عثمان غنیؓ — ماہانہ اینالیٹکس رپورٹ'
                  : 'Monthly Visitor Analytics Report'}
              </h4>
              <button
                type="button"
                onClick={() => setShowMonthlyReportModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-slate-200">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span>Monthly Visitors (30d)</span>
                <strong className="font-mono text-emerald-300">{data.overview.monthlyVisitors}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span>Monthly Page Views (30d)</span>
                <strong className="font-mono text-emerald-300">{data.overview.monthlyPageViews}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span>Unique Visitors (All Time)</span>
                <strong className="font-mono text-[#D4AF6E]">{data.overview.uniqueVisitors}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span>Returning Visitors</span>
                <strong className="font-mono text-[#D4AF6E]">{data.overview.returningVisitors}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span>Top Page</span>
                <strong className="font-mono">{data.topPages[0]?.pageTitle || 'N/A'}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowMonthlyReportModal(false);
                  window.print();
                }}
                className="px-3.5 py-2 rounded-lg bg-[#D4AF6E] text-slate-950 font-bold"
              >
                Print / Save as PDF
              </button>
              <button
                type="button"
                onClick={() => setShowMonthlyReportModal(false)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
