import * as webpushNamespace from 'web-push';
import type { Express } from 'express';
import { getDb } from './db';
import { requireAdminAuth } from './auth';

const webpush = ((webpushNamespace as any).default || webpushNamespace) as typeof webpushNamespace;

const VALID_CATEGORIES = [
  'Emergency',
  'Important Masjid Notice',
  'Prayer Schedule Change',
  'Funeral Announcement',
  'Weather or Safety Alert',
  'Other',
] as const;

const VALID_PRIORITIES = ['Critical', 'High', 'Normal'] as const;
const VALID_LANGUAGES = ['ur', 'en', 'both'] as const;

function sanitizePlainText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function getVapidConfig(): {
  configured: boolean;
  publicKey: string | null;
  privateKey: string | null;
  subject: string;
} {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || null;
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@jamia-masjid.org';
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

export interface EmergencyAnnouncementRow {
  id: number;
  title: string;
  message: string;
  category: string;
  priority: 'Critical' | 'High' | 'Normal';
  language: 'ur' | 'en' | 'both';
  status: 'draft' | 'scheduled' | 'published' | 'expired' | 'deactivated';
  send_push: number;
  banner_only: number;
  starts_at: string;
  expires_at: string | null;
  push_dispatched_at: string | null;
  push_sent_count: number;
  push_failed_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

async function dispatchPushForAnnouncement(
  announcementId: number,
  triggerType: 'publish' | 'scheduled' | 'resend'
): Promise<{
  totalSubscribers: number;
  delivered: number;
  failed: number;
  expiredRemoved: number;
  status: string;
  notes: string;
}> {
  const db = getDb();
  const ann = db
    .prepare('SELECT * FROM emergency_announcements WHERE id = ?')
    .get(announcementId) as EmergencyAnnouncementRow | undefined;

  if (!ann) {
    return {
      totalSubscribers: 0,
      delivered: 0,
      failed: 0,
      expiredRemoved: 0,
      status: 'failed',
      notes: 'Announcement not found',
    };
  }

  // Duplicate prevention on automatic triggers (only resend explicitly bypasses push_dispatched_at)
  if (triggerType !== 'resend' && ann.push_dispatched_at) {
    return {
      totalSubscribers: 0,
      delivered: 0,
      failed: 0,
      expiredRemoved: 0,
      status: 'skipped_duplicate',
      notes: 'Push already dispatched for this announcement.',
    };
  }

  const vapid = getVapidConfig();
  const activeSubs = db
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE active = 1')
    .all() as Array<{ id: number; endpoint: string; p256dh: string; auth: string }>;

  if (!vapid.configured || !vapid.publicKey || !vapid.privateKey) {
    const note = 'VAPID keys (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY) are not configured on the server.';
    db.prepare(
      `INSERT INTO notification_logs (
        announcement_id, trigger_type, total_subscribers, delivered_count,
        failed_count, expired_removed_count, status, notes, created_at
      ) VALUES (?, ?, ?, 0, 0, 0, 'skipped_unconfigured', ?, ?)`
    ).run(announcementId, triggerType, activeSubs.length, note, new Date().toISOString());

    return {
      totalSubscribers: activeSubs.length,
      delivered: 0,
      failed: 0,
      expiredRemoved: 0,
      status: 'skipped_unconfigured',
      notes: note,
    };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  let delivered = 0;
  let failed = 0;
  let expiredRemoved = 0;
  const nowIso = new Date().toISOString();

  const payload = JSON.stringify({
    id: ann.id,
    title: `${ann.priority === 'Critical' ? '🚨 ' : ''}${ann.title}`,
    body: ann.message.slice(0, 220),
    category: ann.category,
    priority: ann.priority,
    url: `/?emergency=${ann.id}`,
    tag: `jamia-emergency-${ann.id}`,
    requireInteraction: ann.priority === 'Critical',
    timestamp: Date.now(),
  });

  await Promise.all(
    activeSubs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
          { TTL: 3600 }
        );
        delivered += 1;
        db.prepare('UPDATE push_subscriptions SET last_used_at = ? WHERE id = ?').run(nowIso, sub.id);
      } catch (err: any) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
          expiredRemoved += 1;
        } else {
          failed += 1;
        }
      }
    })
  );

  const logStatus =
    activeSubs.length === 0
      ? 'no_subscribers'
      : failed > 0 && delivered > 0
      ? 'partial_failure'
      : failed > 0 && delivered === 0
      ? 'failed'
      : 'completed';

  const notes =
    activeSubs.length === 0
      ? 'No active push subscribers yet.'
      : `Delivered to ${delivered}/${activeSubs.length} subscriber(s). Pruned ${expiredRemoved} expired endpoint(s).`;

  db.prepare(
    `UPDATE emergency_announcements
     SET push_dispatched_at = COALESCE(push_dispatched_at, ?),
         push_sent_count = push_sent_count + ?,
         push_failed_count = push_failed_count + ?,
         updated_at = ?
     WHERE id = ?`
  ).run(nowIso, delivered, failed, nowIso, announcementId);

  db.prepare(
    `INSERT INTO notification_logs (
      announcement_id, trigger_type, total_subscribers, delivered_count,
      failed_count, expired_removed_count, status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    announcementId,
    triggerType,
    activeSubs.length,
    delivered,
    failed,
    expiredRemoved,
    logStatus,
    notes,
    nowIso
  );

  return {
    totalSubscribers: activeSubs.length,
    delivered,
    failed,
    expiredRemoved,
    status: logStatus,
    notes,
  };
}

export async function processScheduledAndExpiredAnnouncements(): Promise<void> {
  try {
    const db = getDb();
    const nowIso = new Date().toISOString();

    // 1. Mark published announcements past their expires_at as expired
    db.prepare(
      `UPDATE emergency_announcements
       SET status = 'expired', updated_at = ?
       WHERE status IN ('published', 'scheduled')
         AND expires_at IS NOT NULL
         AND expires_at <= ?`
    ).run(nowIso, nowIso);

    // 2. Promote scheduled announcements whose starts_at <= now to published
    const dueScheduled = db
      .prepare(
        `SELECT * FROM emergency_announcements
         WHERE status = 'scheduled'
           AND starts_at <= ?
           AND (expires_at IS NULL OR expires_at > ?)`
      )
      .all(nowIso, nowIso) as EmergencyAnnouncementRow[];

    for (const ann of dueScheduled) {
      const updated = db
        .prepare(
          `UPDATE emergency_announcements
           SET status = 'published', updated_at = ?
           WHERE id = ? AND status = 'scheduled'`
        )
        .run(nowIso, ann.id);

      if (updated.changes > 0 && ann.send_push === 1 && ann.banner_only === 0 && !ann.push_dispatched_at) {
        await dispatchPushForAnnouncement(ann.id, 'scheduled');
      }
    }
  } catch (err) {
    console.warn('[Scheduler] Error processing scheduled announcements:', err);
  }
}

export function registerEmergencyAndPushRoutes(app: Express) {
  // =========================================================================
  // PUBLIC WEB PUSH ENDPOINTS
  // =========================================================================

  app.get('/api/push/vapid-public-key', (_req, res) => {
    const vapid = getVapidConfig();
    res.json({
      success: true,
      configured: vapid.configured,
      publicKey: vapid.publicKey,
    });
  });

  app.post('/api/push/subscribe', (req, res) => {
    const sub = req.body?.subscription;
    if (
      !sub ||
      typeof sub.endpoint !== 'string' ||
      !sub.endpoint.startsWith('https://') ||
      !sub.keys?.p256dh ||
      !sub.keys?.auth
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Web Push subscription payload.',
      });
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    const ua = sanitizePlainText(req.headers['user-agent'] || '', 250);
    const deviceType = sanitizePlainText(req.body?.deviceType || 'unknown', 30);
    const browser = sanitizePlainText(req.body?.browser || 'unknown', 40);
    const language = req.body?.language === 'en' ? 'en' : 'ur';

    const existing = db
      .prepare('SELECT id FROM push_subscriptions WHERE endpoint = ?')
      .get(sub.endpoint) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE push_subscriptions
         SET p256dh = ?, auth = ?, user_agent = ?, device_type = ?, browser = ?, language = ?,
             active = 1, last_used_at = ?
         WHERE id = ?`
      ).run(sub.keys.p256dh, sub.keys.auth, ua, deviceType, browser, language, nowIso, existing.id);
    } else {
      db.prepare(
        `INSERT INTO push_subscriptions (
          endpoint, p256dh, auth, user_agent, device_type, browser, language, active, created_at, last_used_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(sub.endpoint, sub.keys.p256dh, sub.keys.auth, ua, deviceType, browser, language, nowIso, nowIso);
    }

    return res.json({
      success: true,
      subscribed: true,
      message: 'Push notification subscription saved.',
    });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (!endpoint) {
      return res.status(400).json({ success: false, error: 'Endpoint is required.' });
    }
    const db = getDb();
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
    return res.json({ success: true, subscribed: false });
  });

  // =========================================================================
  // PUBLIC ACTIVE EMERGENCY ANNOUNCEMENTS
  // =========================================================================

  app.get('/api/emergency/active', async (_req, res) => {
    await processScheduledAndExpiredAnnouncements();
    const db = getDb();
    const nowIso = new Date().toISOString();
    const items = db
      .prepare(
        `SELECT id, title, message, category, priority, language, starts_at as startsAt,
                expires_at as expiresAt, created_at as createdAt, updated_at as updatedAt
         FROM emergency_announcements
         WHERE status = 'published'
           AND starts_at <= ?
           AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY
           CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 ELSE 3 END ASC,
           starts_at DESC`
      )
      .all(nowIso, nowIso);

    return res.json({
      success: true,
      announcements: items,
      serverTime: nowIso,
    });
  });

  // =========================================================================
  // ADMIN EMERGENCY ANNOUNCEMENTS & DELIVERY LOGS
  // =========================================================================

  app.get('/api/admin/emergency/all', requireAdminAuth, async (_req, res) => {
    await processScheduledAndExpiredAnnouncements();
    const db = getDb();
    const announcements = db
      .prepare(
        `SELECT * FROM emergency_announcements ORDER BY created_at DESC LIMIT 100`
      )
      .all();

    const logs = db
      .prepare(
        `SELECT nl.*, ea.title as announcement_title
         FROM notification_logs nl
         LEFT JOIN emergency_announcements ea ON ea.id = nl.announcement_id
         ORDER BY nl.created_at DESC
         LIMIT 100`
      )
      .all();

    const vapid = getVapidConfig();
    const subCountRow = db
      .prepare('SELECT COUNT(*) as count FROM push_subscriptions WHERE active = 1')
      .get() as { count: number };

    return res.json({
      success: true,
      announcements,
      logs,
      pushStatus: {
        vapidConfigured: vapid.configured,
        activeSubscribers: subCountRow?.count || 0,
      },
    });
  });

  app.post('/api/admin/emergency', requireAdminAuth, async (req, res) => {
    const body = req.body || {};
    const title = sanitizePlainText(body.title, 180);
    const message = sanitizePlainText(body.message, 2000);
    if (!title || !message) {
      return res.status(400).json({
        success: false,
        error: 'Both title and message are required.',
      });
    }

    const category = VALID_CATEGORIES.includes(body.category)
      ? body.category
      : 'Important Masjid Notice';
    const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : 'High';
    const language = VALID_LANGUAGES.includes(body.language) ? body.language : 'both';

    const now = new Date();
    const nowIso = now.toISOString();

    let startsAtIso = nowIso;
    if (body.startsAt) {
      const parsed = new Date(body.startsAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ success: false, error: 'Invalid start date/time.' });
      }
      startsAtIso = parsed.toISOString();
    }

    let expiresAtIso: string | null = null;
    if (body.expiresAt) {
      const parsed = new Date(body.expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ success: false, error: 'Invalid expiry date/time.' });
      }
      expiresAtIso = parsed.toISOString();
    }

    const bannerOnly = Boolean(body.bannerOnly);
    const sendPush = !bannerOnly && body.sendPush !== false;

    const requestedMode = body.mode === 'draft' ? 'draft' : body.mode === 'scheduled' ? 'scheduled' : 'publish';
    let status: 'draft' | 'scheduled' | 'published' = 'published';
    if (requestedMode === 'draft') {
      status = 'draft';
    } else if (new Date(startsAtIso).getTime() > now.getTime() + 5000) {
      status = 'scheduled';
    } else {
      status = 'published';
    }

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO emergency_announcements (
          title, message, category, priority, language, status, send_push, banner_only,
          starts_at, expires_at, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Masjid Administration', ?, ?)`
      )
      .run(
        title,
        message,
        category,
        priority,
        language,
        status,
        sendPush ? 1 : 0,
        bannerOnly ? 1 : 0,
        startsAtIso,
        expiresAtIso,
        nowIso,
        nowIso
      );

    const newId = Number(result.lastInsertRowid);
    let pushResult: any = null;
    if (status === 'published' && sendPush) {
      pushResult = await dispatchPushForAnnouncement(newId, 'publish');
    }

    const created = db
      .prepare('SELECT * FROM emergency_announcements WHERE id = ?')
      .get(newId);

    return res.status(201).json({
      success: true,
      announcement: created,
      pushResult,
    });
  });

  app.put('/api/admin/emergency/:id', requireAdminAuth, async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid announcement ID.' });
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM emergency_announcements WHERE id = ?')
      .get(id) as EmergencyAnnouncementRow | undefined;

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Announcement not found.' });
    }

    const body = req.body || {};
    const title = body.title !== undefined ? sanitizePlainText(body.title, 180) : existing.title;
    const message = body.message !== undefined ? sanitizePlainText(body.message, 2000) : existing.message;
    if (!title || !message) {
      return res.status(400).json({ success: false, error: 'Title and message cannot be empty.' });
    }

    const category = VALID_CATEGORIES.includes(body.category) ? body.category : existing.category;
    const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : existing.priority;
    const language = VALID_LANGUAGES.includes(body.language) ? body.language : existing.language;

    const startsAtIso = body.startsAt ? new Date(body.startsAt).toISOString() : existing.starts_at;
    const expiresAtIso =
      body.expiresAt === null || body.expiresAt === ''
        ? null
        : body.expiresAt
        ? new Date(body.expiresAt).toISOString()
        : existing.expires_at;

    const bannerOnly =
      typeof body.bannerOnly === 'boolean' ? (body.bannerOnly ? 1 : 0) : existing.banner_only;
    const sendPush =
      bannerOnly === 1
        ? 0
        : typeof body.sendPush === 'boolean'
        ? body.sendPush ? 1 : 0
        : existing.send_push;

    let status = existing.status;
    if (['draft', 'scheduled', 'published', 'expired', 'deactivated'].includes(body.status)) {
      status = body.status;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE emergency_announcements
       SET title = ?, message = ?, category = ?, priority = ?, language = ?,
           status = ?, send_push = ?, banner_only = ?, starts_at = ?, expires_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      title,
      message,
      category,
      priority,
      language,
      status,
      sendPush,
      bannerOnly,
      startsAtIso,
      expiresAtIso,
      nowIso,
      id
    );

    let pushResult: any = null;
    if (status === 'published' && sendPush === 1 && !existing.push_dispatched_at && new Date(startsAtIso).getTime() <= Date.now()) {
      pushResult = await dispatchPushForAnnouncement(id, 'publish');
    }

    const updated = db
      .prepare('SELECT * FROM emergency_announcements WHERE id = ?')
      .get(id);

    return res.json({
      success: true,
      announcement: updated,
      pushResult,
    });
  });

  app.post('/api/admin/emergency/:id/resend', requireAdminAuth, async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid announcement ID.' });
    }
    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM emergency_announcements WHERE id = ?')
      .get(id) as EmergencyAnnouncementRow | undefined;

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Announcement not found.' });
    }

    if (existing.banner_only === 1) {
      return res.status(400).json({
        success: false,
        error: 'This announcement is marked as Banner Only.',
      });
    }

    const pushResult = await dispatchPushForAnnouncement(id, 'resend');
    return res.json({
      success: true,
      pushResult,
    });
  });

  app.delete('/api/admin/emergency/:id', requireAdminAuth, (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid announcement ID.' });
    }
    const db = getDb();
    const del = db.prepare('DELETE FROM emergency_announcements WHERE id = ?').run(id);
    if (del.changes === 0) {
      return res.status(404).json({ success: false, error: 'Announcement not found.' });
    }
    return res.json({ success: true });
  });
}
