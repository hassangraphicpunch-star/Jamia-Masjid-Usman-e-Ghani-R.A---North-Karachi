import crypto from 'crypto';
import type { Express, Request } from 'express';
import { getDb, getAnalyticsSettings, pruneOldAnalytics } from './db';
import { requireAdminAuth, isRequestAdminAuthenticated } from './auth';

const EPHEMERAL_IP_SALT = crypto.randomBytes(16).toString('hex');

function sanitizeShortText(val: unknown, fallback: string, maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[<>]/g, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function inferGeoFromHeaders(req: Request): { country: string; city: string } {
  // Privacy-friendly IP geolocation via reverse proxy / CDN headers (Vercel, Cloudflare)
  // Raw IP addresses are never persisted to the database.
  const vercelCountry = req.headers['x-vercel-ip-country'];
  const vercelCity = req.headers['x-vercel-ip-city'];
  const cfCountry = req.headers['cf-ipcountry'];
  const cfCity = req.headers['cf-ipcity'];

  const countryRaw = (vercelCountry || cfCountry) as string | undefined;
  const cityRaw = (vercelCity || cfCity) as string | undefined;

  const country = countryRaw
    ? sanitizeShortText(decodeURIComponent(countryRaw), 'Local / Direct', 64)
    : 'Direct / Unknown';
  const city = cityRaw
    ? sanitizeShortText(decodeURIComponent(cityRaw), 'Unknown', 64)
    : 'Unknown';

  return { country, city };
}

function deriveAnonId(req: Request, providedId: unknown, prefix: string): string {
  if (typeof providedId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(providedId)) {
    return providedId;
  }
  const salt = process.env.ANALYTICS_IP_SALT || EPHEMERAL_IP_SALT;
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const ua = (req.headers['user-agent'] || '').slice(0, 120);
  const digest = crypto
    .createHash('sha256')
    .update(`${prefix}:${salt}:${ip}:${ua}`)
    .digest('hex')
    .slice(0, 24);
  return `${prefix}_${digest}`;
}

function parseUserAgentDetails(ua: string): {
  deviceType: 'mobile' | 'tablet' | 'desktop';
  os: string;
  browser: string;
} {
  const lower = ua.toLowerCase();
  let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    deviceType = 'mobile';
  }

  let os = 'Other';
  if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ios')) os = 'iOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('mac os') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('linux')) os = 'Linux';

  let browser = 'Other';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('opr/') || lower.includes('opera')) browser = 'Opera';
  else if (lower.includes('samsungbrowser')) browser = 'Samsung Internet';
  else if (lower.includes('chrome') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('firefox')) browser = 'Firefox';
  else if (lower.includes('safari') && !lower.includes('chrome')) browser = 'Safari';

  return { deviceType, os, browser };
}

function getDateWindow(
  range: string,
  customStart?: string,
  customEnd?: string
): { startIso: string; endIso: string; prevStartIso: string; prevEndIso: string } {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);

  if (range === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (range === '7d') {
    start = new Date(now.getTime() - 7 * 86400000);
  } else if (range === '90d') {
    start = new Date(now.getTime() - 90 * 86400000);
  } else if (range === 'custom' && customStart && customEnd) {
    const parsedStart = new Date(customStart);
    const parsedEnd = new Date(customEnd);
    if (!Number.isNaN(parsedStart.getTime()) && !Number.isNaN(parsedEnd.getTime())) {
      start = parsedStart;
      end = new Date(parsedEnd.getTime() + 86399999);
    } else {
      start = new Date(now.getTime() - 30 * 86400000);
    }
  } else {
    // Default 30d
    start = new Date(now.getTime() - 30 * 86400000);
  }

  const durationMs = Math.max(3600000, end.getTime() - start.getTime());
  const prevEnd = new Date(start.getTime());
  const prevStart = new Date(start.getTime() - durationMs);

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    prevStartIso: prevStart.toISOString(),
    prevEndIso: prevEnd.toISOString(),
  };
}

export function registerAnalyticsRoutes(app: Express) {
  // Public consent/tracking config
  app.get('/api/analytics/config', (_req, res) => {
    const settings = getAnalyticsSettings();
    res.json({
      success: true,
      trackingEnabled: Boolean(settings.tracking_enabled),
      consentBannerEnabled: Boolean(settings.consent_banner_enabled),
    });
  });

  // Public visitor event tracking (respects privacy settings, excludes Admin sessions, deduplicates rapid repeats)
  app.post('/api/analytics/track', (req, res) => {
    const settings = getAnalyticsSettings();
    if (!settings.tracking_enabled) {
      return res.json({ success: true, recorded: false, reason: 'tracking_disabled' });
    }

    const body = req.body || {};
    const isAdminFlag = Boolean(body.isAdminSession) || isRequestAdminAuthenticated(req);
    if (isAdminFlag && settings.exclude_admin_traffic) {
      return res.json({ success: true, recorded: false, reason: 'admin_excluded' });
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    const eventType = ['pageview', 'pwa_prompt_shown', 'pwa_installed', 'pwa_dismissed'].includes(
      body.eventType
    )
      ? body.eventType
      : 'pageview';

    const sessionId = deriveAnonId(req, body.sessionId, 'sess');
    const visitorId = deriveAnonId(req, body.visitorId, 'vis');
    const pagePath = sanitizeShortText(body.path, '/', 200);
    const pageTitle = sanitizeShortText(body.pageTitle, 'Home', 140);
    const referrer = sanitizeShortText(body.referrer, '', 250);

    const uaString = req.headers['user-agent'] || '';
    const parsedUa = parseUserAgentDetails(uaString);
    const deviceType = ['mobile', 'tablet', 'desktop'].includes(body.deviceType)
      ? body.deviceType
      : parsedUa.deviceType;
    const os = sanitizeShortText(body.os, parsedUa.os, 40);
    const browser = sanitizeShortText(body.browser, parsedUa.browser, 40);
    const geo = inferGeoFromHeaders(req);

    // Deduplicate identical pageviews within 15 seconds for the same session & path
    if (eventType === 'pageview') {
      const recentCutoff = new Date(Date.now() - 15000).toISOString();
      const dup = db
        .prepare(
          `SELECT id FROM visitor_events
           WHERE session_id = ? AND event_type = 'pageview' AND path = ? AND created_at >= ?
           LIMIT 1`
        )
        .get(sessionId, pagePath, recentCutoff);
      if (dup) {
        db.prepare(
          `UPDATE visitor_sessions SET last_activity_at = ?, last_path = ?, last_page_title = ? WHERE session_id = ?`
        ).run(nowIso, pagePath, pageTitle, sessionId);
        return res.json({ success: true, recorded: false, reason: 'deduplicated' });
      }
    }

    // Check if this visitor_id has an earlier session
    const priorSession = db
      .prepare(
        `SELECT session_id FROM visitor_sessions WHERE visitor_id = ? AND session_id != ? LIMIT 1`
      )
      .get(visitorId, sessionId);
    const isReturning = priorSession ? 1 : 0;

    const existingSession = db
      .prepare('SELECT session_id FROM visitor_sessions WHERE session_id = ?')
      .get(sessionId);

    if (!existingSession) {
      db.prepare(
        `INSERT INTO visitor_sessions (
          session_id, visitor_id, first_seen_at, last_activity_at, last_path, last_page_title,
          pageview_count, is_returning, is_admin_excluded, device_type, os, browser, country, city
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        sessionId,
        visitorId,
        nowIso,
        nowIso,
        pagePath,
        pageTitle,
        eventType === 'pageview' ? 1 : 0,
        isReturning,
        isAdminFlag ? 1 : 0,
        deviceType,
        os,
        browser,
        geo.country,
        geo.city
      );
    } else {
      db.prepare(
        `UPDATE visitor_sessions
         SET last_activity_at = ?,
             last_path = ?,
             last_page_title = ?,
             pageview_count = pageview_count + ?
         WHERE session_id = ?`
      ).run(nowIso, pagePath, pageTitle, eventType === 'pageview' ? 1 : 0, sessionId);
    }

    db.prepare(
      `INSERT INTO visitor_events (
        session_id, visitor_id, event_type, path, page_title, referrer,
        device_type, os, browser, country, city, is_admin_excluded, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      sessionId,
      visitorId,
      eventType,
      pagePath,
      pageTitle,
      referrer,
      deviceType,
      os,
      browser,
      geo.country,
      geo.city,
      isAdminFlag ? 1 : 0,
      nowIso
    );

    return res.json({ success: true, recorded: true });
  });

  // Public heartbeat for real-time active visitor accuracy
  app.post('/api/analytics/heartbeat', (req, res) => {
    const settings = getAnalyticsSettings();
    if (!settings.tracking_enabled) {
      return res.json({ success: true });
    }
    const body = req.body || {};
    if (Boolean(body.isAdminSession) && settings.exclude_admin_traffic) {
      return res.json({ success: true });
    }
    const sessionId = deriveAnonId(req, body.sessionId, 'sess');
    const pagePath = sanitizeShortText(body.path, '/', 200);
    const pageTitle = sanitizeShortText(body.pageTitle, 'Home', 140);
    const db = getDb();
    db.prepare(
      `UPDATE visitor_sessions
       SET last_activity_at = ?, last_path = ?, last_page_title = ?
       WHERE session_id = ?`
    ).run(new Date().toISOString(), pagePath, pageTitle, sessionId);

    return res.json({ success: true });
  });

  // Public PWA lifecycle tracking endpoint
  app.post('/api/pwa/event', (req, res) => {
    const body = req.body || {};
    const mappedType =
      body.event === 'app_installed'
        ? 'pwa_installed'
        : body.event === 'prompt_dismissed'
        ? 'pwa_dismissed'
        : 'pwa_prompt_shown';

    const db = getDb();
    const nowIso = new Date().toISOString();
    const sessionId = deriveAnonId(req, body.sessionId, 'sess');
    const visitorId = deriveAnonId(req, body.visitorId, 'vis');
    const uaString = req.headers['user-agent'] || '';
    const parsedUa = parseUserAgentDetails(uaString);
    const geo = inferGeoFromHeaders(req);

    const existingSession = db
      .prepare('SELECT session_id FROM visitor_sessions WHERE session_id = ?')
      .get(sessionId);

    if (!existingSession) {
      db.prepare(
        `INSERT INTO visitor_sessions (
          session_id, visitor_id, first_seen_at, last_activity_at, last_path, last_page_title,
          pageview_count, is_returning, is_admin_excluded, device_type, os, browser, country, city
        ) VALUES (?, ?, ?, ?, '/', 'PWA', 0, 0, 0, ?, ?, ?, ?, ?)`
      ).run(
        sessionId,
        visitorId,
        nowIso,
        nowIso,
        parsedUa.deviceType,
        parsedUa.os,
        parsedUa.browser,
        geo.country,
        geo.city
      );
    }

    db.prepare(
      `INSERT INTO visitor_events (
        session_id, visitor_id, event_type, path, page_title, referrer,
        device_type, os, browser, country, city, is_admin_excluded, created_at
      ) VALUES (?, ?, ?, '/', 'PWA Lifecycle', '', ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      sessionId,
      visitorId,
      mappedType,
      parsedUa.deviceType,
      parsedUa.os,
      parsedUa.browser,
      geo.country,
      geo.city,
      nowIso
    );

    return res.json({ success: true });
  });

  // =========================================================================
  // ADMIN-ONLY ANALYTICS & PWA ROUTES
  // =========================================================================

  app.get('/api/admin/analytics/summary', requireAdminAuth, (req, res) => {
    const db = getDb();
    const range = (req.query.range as string) || '30d';
    const customStart = req.query.startDate as string | undefined;
    const customEnd = req.query.endDate as string | undefined;
    const { startIso, endIso, prevStartIso, prevEndIso } = getDateWindow(
      range,
      customStart,
      customEnd
    );

    const settings = getAnalyticsSettings();
    const adminFilterSql = settings.exclude_admin_traffic
      ? 'AND is_admin_excluded = 0'
      : '';

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now.getTime() - 7 * 86400000);
    const startOfMonth = new Date(now.getTime() - 30 * 86400000);

    const kpiQuery = (sinceIso: string) => {
      const row = db
        .prepare(
          `SELECT
             COUNT(*) as pageviews,
             COUNT(DISTINCT visitor_id) as visitors
           FROM visitor_events
           WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ?`
        )
        .get(sinceIso) as { pageviews: number; visitors: number };
      return row || { pageviews: 0, visitors: 0 };
    };

    const todayKpi = kpiQuery(startOfToday.toISOString());
    const weeklyKpi = kpiQuery(startOfWeek.toISOString());
    const monthlyKpi = kpiQuery(startOfMonth.toISOString());

    const totalRow = db
      .prepare(
        `SELECT
           COUNT(*) as totalPageViews,
           COUNT(DISTINCT visitor_id) as uniqueVisitors,
           COUNT(DISTINCT session_id) as totalSessions
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql}`
      )
      .get() as { totalPageViews: number; uniqueVisitors: number; totalSessions: number };

    const returningRow = db
      .prepare(
        `SELECT COUNT(DISTINCT visitor_id) as returningVisitors
         FROM visitor_sessions
         WHERE is_returning = 1 ${adminFilterSql}`
      )
      .get() as { returningVisitors: number };

    const avgPagesPerVisit =
      totalRow.totalSessions > 0
        ? Math.round((totalRow.totalPageViews / totalRow.totalSessions) * 100) / 100
        : 0;

    // Selected date window metrics & comparison vs previous period
    const currentWindow = db
      .prepare(
        `SELECT
           COUNT(*) as pageviews,
           COUNT(DISTINCT visitor_id) as visitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?`
      )
      .get(startIso, endIso) as { pageviews: number; visitors: number };

    const prevWindow = db
      .prepare(
        `SELECT
           COUNT(*) as pageviews,
           COUNT(DISTINCT visitor_id) as visitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at < ?`
      )
      .get(prevStartIso, prevEndIso) as { pageviews: number; visitors: number };

    const visitorGrowthPct =
      prevWindow.visitors > 0
        ? Math.round(((currentWindow.visitors - prevWindow.visitors) / prevWindow.visitors) * 100)
        : currentWindow.visitors > 0
        ? 100
        : 0;

    const pageviewGrowthPct =
      prevWindow.pageviews > 0
        ? Math.round(((currentWindow.pageviews - prevWindow.pageviews) / prevWindow.pageviews) * 100)
        : currentWindow.pageviews > 0
        ? 100
        : 0;

    // Daily chart series
    const dailySeries = db
      .prepare(
        `SELECT
           substr(created_at, 1, 10) as date,
           COUNT(*) as pageviews,
           COUNT(DISTINCT visitor_id) as visitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY substr(created_at, 1, 10)
         ORDER BY date ASC`
      )
      .all(startIso, endIso);

    // Weekly trend series (grouped by ISO year-week)
    const weeklySeries = db
      .prepare(
        `SELECT
           strftime('%Y-W%W', created_at) as period,
           COUNT(*) as pageviews,
           COUNT(DISTINCT visitor_id) as visitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ?
         GROUP BY strftime('%Y-W%W', created_at)
         ORDER BY period ASC
         LIMIT 12`
      )
      .all(new Date(now.getTime() - 90 * 86400000).toISOString());

    // Monthly trend series
    const monthlySeries = db
      .prepare(
        `SELECT
           substr(created_at, 1, 7) as period,
           COUNT(*) as pageviews,
           COUNT(DISTINCT visitor_id) as visitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql}
         GROUP BY substr(created_at, 1, 7)
         ORDER BY period ASC
         LIMIT 12`
      )
      .all();

    // Most visited pages in selected window
    const topPagesRaw = db
      .prepare(
        `SELECT
           path,
           MAX(page_title) as pageTitle,
           COUNT(*) as views,
           COUNT(DISTINCT visitor_id) as uniqueVisitors
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY path
         ORDER BY views DESC
         LIMIT 20`
      )
      .all(startIso, endIso) as Array<{
      path: string;
      pageTitle: string;
      views: number;
      uniqueVisitors: number;
    }>;

    const windowTotalViews = Math.max(1, currentWindow.pageviews);
    const topPages = topPagesRaw.map((p) => ({
      ...p,
      percentage: Math.round((p.views / windowTotalViews) * 1000) / 10,
    }));

    // Device / OS / Browser breakdown
    const devices = db
      .prepare(
        `SELECT device_type as label, COUNT(DISTINCT session_id) as count
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY device_type ORDER BY count DESC`
      )
      .all(startIso, endIso);

    const operatingSystems = db
      .prepare(
        `SELECT os as label, COUNT(DISTINCT session_id) as count
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY os ORDER BY count DESC LIMIT 8`
      )
      .all(startIso, endIso);

    const browsers = db
      .prepare(
        `SELECT browser as label, COUNT(DISTINCT session_id) as count
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY browser ORDER BY count DESC LIMIT 8`
      )
      .all(startIso, endIso);

    // Geographic breakdown
    const countries = db
      .prepare(
        `SELECT country as label, COUNT(DISTINCT visitor_id) as visitors, COUNT(*) as views
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY country ORDER BY visitors DESC LIMIT 15`
      )
      .all(startIso, endIso);

    const cities = db
      .prepare(
        `SELECT city as label, country, COUNT(DISTINCT visitor_id) as visitors, COUNT(*) as views
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql} AND created_at >= ? AND created_at <= ?
         GROUP BY city, country ORDER BY visitors DESC LIMIT 15`
      )
      .all(startIso, endIso);

    // Real-time activity (last 5 minutes estimated active sessions)
    const activeCutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const activeSessions = db
      .prepare(
        `SELECT session_id as sessionId, last_path as path, last_page_title as pageTitle,
                device_type as deviceType, browser, country, city, last_activity_at as lastActivityAt
         FROM visitor_sessions
         WHERE last_activity_at >= ? ${adminFilterSql}
         ORDER BY last_activity_at DESC
         LIMIT 25`
      )
      .all(activeCutoff);

    const recentActivity = db
      .prepare(
        `SELECT id, path, page_title as pageTitle, device_type as deviceType, browser, os,
                country, city, created_at as createdAt
         FROM visitor_events
         WHERE event_type = 'pageview' ${adminFilterSql}
         ORDER BY created_at DESC
         LIMIT 20`
      )
      .all();

    return res.json({
      success: true,
      range,
      window: { startIso, endIso },
      overview: {
        todayVisitors: todayKpi.visitors,
        todayPageViews: todayKpi.pageviews,
        weeklyVisitors: weeklyKpi.visitors,
        weeklyPageViews: weeklyKpi.pageviews,
        monthlyVisitors: monthlyKpi.visitors,
        monthlyPageViews: monthlyKpi.pageviews,
        totalVisitors: totalRow.totalSessions,
        totalPageViews: totalRow.totalPageViews,
        uniqueVisitors: totalRow.uniqueVisitors,
        returningVisitors: returningRow.returningVisitors,
        avgPagesPerVisit,
        windowVisitors: currentWindow.visitors,
        windowPageViews: currentWindow.pageviews,
        visitorGrowthPct,
        pageviewGrowthPct,
      },
      charts: {
        daily: dailySeries,
        weekly: weeklySeries,
        monthly: monthlySeries,
      },
      topPages,
      devices,
      operatingSystems,
      browsers,
      geography: {
        countries,
        cities,
      },
      realtime: {
        estimatedActiveVisitors: activeSessions.length,
        verifiedUniqueToday: todayKpi.visitors,
        activeWindowMinutes: 5,
        activeSessions,
        recentActivity,
        lastActivityAt: (recentActivity[0] as any)?.createdAt || null,
      },
      settings: {
        trackingEnabled: Boolean(settings.tracking_enabled),
        consentBannerEnabled: Boolean(settings.consent_banner_enabled),
        excludeAdminTraffic: Boolean(settings.exclude_admin_traffic),
        retentionDays: settings.retention_days,
        offlineCachePrayerTimes: Boolean(settings.offline_cache_prayer_times),
        offlineCacheAnnouncements: Boolean(settings.offline_cache_announcements),
      },
    });
  });

  // CSV Export of real analytics data
  app.get('/api/admin/analytics/export', requireAdminAuth, (req, res) => {
    const db = getDb();
    const range = (req.query.range as string) || '30d';
    const { startIso, endIso } = getDateWindow(
      range,
      req.query.startDate as string | undefined,
      req.query.endDate as string | undefined
    );
    const settings = getAnalyticsSettings();
    const adminFilterSql = settings.exclude_admin_traffic
      ? 'AND is_admin_excluded = 0'
      : '';

    const rows = db
      .prepare(
        `SELECT created_at, event_type, path, page_title, device_type, os, browser, country, city
         FROM visitor_events
         WHERE created_at >= ? AND created_at <= ? ${adminFilterSql}
         ORDER BY created_at DESC
         LIMIT 10000`
      )
      .all(startIso, endIso) as Array<Record<string, string>>;

    const escapeCsv = (val: string | undefined | null) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const header = [
      'Timestamp (UTC)',
      'Event Type',
      'URL Path',
      'Page Title',
      'Device',
      'OS',
      'Browser',
      'Country',
      'City',
    ].join(',');

    const lines = rows.map((r) =>
      [
        escapeCsv(r.created_at),
        escapeCsv(r.event_type),
        escapeCsv(r.path),
        escapeCsv(r.page_title),
        escapeCsv(r.device_type),
        escapeCsv(r.os),
        escapeCsv(r.browser),
        escapeCsv(r.country),
        escapeCsv(r.city),
      ].join(',')
    );

    const csv = [header, ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="jamia-masjid-analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    return res.send(csv);
  });

  // Update analytics / privacy / offline cache settings
  app.put('/api/admin/analytics/settings', requireAdminAuth, (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const current = getAnalyticsSettings();

    const trackingEnabled =
      typeof body.trackingEnabled === 'boolean'
        ? body.trackingEnabled ? 1 : 0
        : current.tracking_enabled;
    const consentBannerEnabled =
      typeof body.consentBannerEnabled === 'boolean'
        ? body.consentBannerEnabled ? 1 : 0
        : current.consent_banner_enabled;
    const excludeAdminTraffic =
      typeof body.excludeAdminTraffic === 'boolean'
        ? body.excludeAdminTraffic ? 1 : 0
        : current.exclude_admin_traffic;
    const retentionDays =
      typeof body.retentionDays === 'number' && body.retentionDays >= 7 && body.retentionDays <= 3650
        ? Math.round(body.retentionDays)
        : current.retention_days;
    const offlineCachePrayerTimes =
      typeof body.offlineCachePrayerTimes === 'boolean'
        ? body.offlineCachePrayerTimes ? 1 : 0
        : current.offline_cache_prayer_times;
    const offlineCacheAnnouncements =
      typeof body.offlineCacheAnnouncements === 'boolean'
        ? body.offlineCacheAnnouncements ? 1 : 0
        : current.offline_cache_announcements;

    db.prepare(
      `UPDATE analytics_settings
       SET tracking_enabled = ?,
           consent_banner_enabled = ?,
           exclude_admin_traffic = ?,
           retention_days = ?,
           offline_cache_prayer_times = ?,
           offline_cache_announcements = ?,
           updated_at = ?
       WHERE id = 1`
    ).run(
      trackingEnabled,
      consentBannerEnabled,
      excludeAdminTraffic,
      retentionDays,
      offlineCachePrayerTimes,
      offlineCacheAnnouncements,
      new Date().toISOString()
    );

    pruneOldAnalytics();

    return res.json({
      success: true,
      settings: {
        trackingEnabled: Boolean(trackingEnabled),
        consentBannerEnabled: Boolean(consentBannerEnabled),
        excludeAdminTraffic: Boolean(excludeAdminTraffic),
        retentionDays,
        offlineCachePrayerTimes: Boolean(offlineCachePrayerTimes),
        offlineCacheAnnouncements: Boolean(offlineCacheAnnouncements),
      },
    });
  });

  // Admin PWA Install Funnel & Subscriber Stats
  app.get('/api/admin/pwa/stats', requireAdminAuth, (_req, res) => {
    const db = getDb();
    const funnel = db
      .prepare(
        `SELECT event_type as eventType, COUNT(*) as count
         FROM visitor_events
         WHERE event_type IN ('pwa_prompt_shown', 'pwa_installed', 'pwa_dismissed')
         GROUP BY event_type`
      )
      .all() as Array<{ eventType: string; count: number }>;

    const installsByBrowser = db
      .prepare(
        `SELECT browser, device_type as deviceType, COUNT(*) as count
         FROM visitor_events
         WHERE event_type = 'pwa_installed'
         GROUP BY browser, device_type
         ORDER BY count DESC`
      )
      .all();

    const subStats = db
      .prepare(
        `SELECT
           SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) as activeSubscribers,
           COUNT(*) as totalSubscribers
         FROM push_subscriptions`
      )
      .get() as { activeSubscribers: number | null; totalSubscribers: number };

    const settings = getAnalyticsSettings();
    const vapidConfigured = Boolean(
      process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()
    );

    return res.json({
      success: true,
      funnel: {
        promptShown: funnel.find((f) => f.eventType === 'pwa_prompt_shown')?.count || 0,
        installed: funnel.find((f) => f.eventType === 'pwa_installed')?.count || 0,
        dismissed: funnel.find((f) => f.eventType === 'pwa_dismissed')?.count || 0,
      },
      installsByBrowser,
      push: {
        vapidConfigured,
        activeSubscribers: subStats?.activeSubscribers || 0,
        totalSubscribers: subStats?.totalSubscribers || 0,
      },
      offlineSettings: {
        cachePrayerTimes: Boolean(settings.offline_cache_prayer_times),
        cacheAnnouncements: Boolean(settings.offline_cache_announcements),
      },
    });
  });
}
