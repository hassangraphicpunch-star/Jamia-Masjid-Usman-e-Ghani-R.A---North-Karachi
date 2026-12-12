import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const TMP_DATA_DIR = '/tmp/masjid-data';

let resolvedDataDir: string | null = null;

export function getWritableDataDir(): string {
  if (resolvedDataDir) return resolvedDataDir;

  // Prefer bundled/local data directory when writable (local dev, Docker, Node server)
  try {
    if (!fs.existsSync(BUNDLED_DATA_DIR)) {
      fs.mkdirSync(BUNDLED_DATA_DIR, { recursive: true });
    }
    const probeFile = path.join(BUNDLED_DATA_DIR, `.write-test-${process.pid}`);
    fs.writeFileSync(probeFile, 'ok', 'utf-8');
    fs.unlinkSync(probeFile);
    resolvedDataDir = BUNDLED_DATA_DIR;
    return resolvedDataDir;
  } catch {
    // Read-only filesystem (e.g. Vercel serverless /var/task): use /tmp/masjid-data
    if (!fs.existsSync(TMP_DATA_DIR)) {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    }
    // Seed DB & initial settings JSON from bundled data directory on cold start if missing in /tmp
    for (const filename of ['masjid_portal.db', 'mosque_admin_settings.json']) {
      const src = path.join(BUNDLED_DATA_DIR, filename);
      const dst = path.join(TMP_DATA_DIR, filename);
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        try {
          fs.copyFileSync(src, dst);
        } catch {
          // Ignore copy failure; DB schema / defaults will initialize fresh
        }
      }
    }
    resolvedDataDir = TMP_DATA_DIR;
    return resolvedDataDir;
  }
}

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dataDir = getWritableDataDir();
  const dbPath = path.join(dataDir, 'masjid_portal.db');

  const db = new Database(dbPath);
  try {
    db.pragma('journal_mode = WAL');
  } catch {
    // Fallback gracefully if WAL is unsupported in temp filesystem
  }
  db.pragma('foreign_keys = ON');

  // Create normalized tables matching supabase/migrations/001_analytics_pwa_emergency.sql
  db.exec(`
    CREATE TABLE IF NOT EXISTS visitor_sessions (
      session_id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      first_seen_at TEXT NOT NULL,
      last_activity_at TEXT NOT NULL,
      last_path TEXT NOT NULL DEFAULT '/',
      last_page_title TEXT NOT NULL DEFAULT 'Home',
      pageview_count INTEGER NOT NULL DEFAULT 1,
      is_returning INTEGER NOT NULL DEFAULT 0,
      is_admin_excluded INTEGER NOT NULL DEFAULT 0,
      device_type TEXT NOT NULL DEFAULT 'desktop',
      os TEXT NOT NULL DEFAULT 'Unknown',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      country TEXT NOT NULL DEFAULT 'Unknown',
      city TEXT NOT NULL DEFAULT 'Unknown'
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last_activity
      ON visitor_sessions (last_activity_at);
    CREATE INDEX IF NOT EXISTS idx_visitor_sessions_visitor_id
      ON visitor_sessions (visitor_id);

    CREATE TABLE IF NOT EXISTS visitor_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'pageview',
      path TEXT NOT NULL DEFAULT '/',
      page_title TEXT NOT NULL DEFAULT 'Home',
      referrer TEXT DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'desktop',
      os TEXT NOT NULL DEFAULT 'Unknown',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      country TEXT NOT NULL DEFAULT 'Unknown',
      city TEXT NOT NULL DEFAULT 'Unknown',
      is_admin_excluded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES visitor_sessions(session_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_events_created_at
      ON visitor_events (created_at);
    CREATE INDEX IF NOT EXISTS idx_visitor_events_type_path
      ON visitor_events (event_type, path);
    CREATE INDEX IF NOT EXISTS idx_visitor_events_session
      ON visitor_events (session_id, created_at);

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      device_type TEXT DEFAULT 'unknown',
      browser TEXT DEFAULT 'unknown',
      language TEXT DEFAULT 'ur',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      last_used_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active
      ON push_subscriptions (active);

    CREATE TABLE IF NOT EXISTS emergency_announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Important Masjid Notice',
      priority TEXT NOT NULL DEFAULT 'High' CHECK (priority IN ('Critical', 'High', 'Normal')),
      language TEXT NOT NULL DEFAULT 'both' CHECK (language IN ('ur', 'en', 'both')),
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'scheduled', 'published', 'expired', 'deactivated')),
      send_push INTEGER NOT NULL DEFAULT 1,
      banner_only INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL,
      expires_at TEXT,
      push_dispatched_at TEXT,
      push_sent_count INTEGER NOT NULL DEFAULT 0,
      push_failed_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT 'Masjid Administration',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_emergency_status_dates
      ON emergency_announcements (status, starts_at, expires_at);

    CREATE TABLE IF NOT EXISTS notification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      announcement_id INTEGER NOT NULL,
      trigger_type TEXT NOT NULL DEFAULT 'publish',
      total_subscribers INTEGER NOT NULL DEFAULT 0,
      delivered_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      expired_removed_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (announcement_id) REFERENCES emergency_announcements(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notification_logs_announcement
      ON notification_logs (announcement_id, created_at);

    CREATE TABLE IF NOT EXISTS analytics_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      tracking_enabled INTEGER NOT NULL DEFAULT 1,
      consent_banner_enabled INTEGER NOT NULL DEFAULT 1,
      exclude_admin_traffic INTEGER NOT NULL DEFAULT 1,
      retention_days INTEGER NOT NULL DEFAULT 180,
      offline_cache_prayer_times INTEGER NOT NULL DEFAULT 1,
      offline_cache_announcements INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      passcode_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT 'General Inquiry',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'resolved')),
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_inquiries_created_at
      ON inquiries (created_at DESC);

    CREATE TABLE IF NOT EXISTS ramadan_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      countdown_enabled INTEGER NOT NULL DEFAULT 1,
      expected_date TEXT NOT NULL DEFAULT '2027-02-08',
      ramadan_mode_enabled INTEGER NOT NULL DEFAULT 0,
      moon_sighting_status TEXT NOT NULL DEFAULT 'not_confirmed' CHECK (moon_sighting_status IN ('not_confirmed', 'confirmed')),
      welcome_enabled INTEGER NOT NULL DEFAULT 1,
      dua_audio_url TEXT NOT NULL DEFAULT '/audio/ramadan-dua.mp3',
      dua_audio_name TEXT NOT NULL DEFAULT 'Abdul Rahman Al-Sudais — Ramadan Dua',
      custom_audio_filename TEXT NOT NULL DEFAULT '',
      experience_id TEXT NOT NULL DEFAULT 'ramadan-1448-default',
      updated_at TEXT NOT NULL
    );
  `);

  const existingSettings = db
    .prepare('SELECT id FROM analytics_settings WHERE id = 1')
    .get();
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO analytics_settings (
        id, tracking_enabled, consent_banner_enabled, exclude_admin_traffic,
        retention_days, offline_cache_prayer_times, offline_cache_announcements, updated_at
      ) VALUES (1, 1, 1, 1, 180, 1, 1, ?)`
    ).run(new Date().toISOString());
  }

  const existingRamadan = db
    .prepare('SELECT id FROM ramadan_settings WHERE id = 1')
    .get();
  if (!existingRamadan) {
    db.prepare(
      `INSERT INTO ramadan_settings (
        id, countdown_enabled, expected_date, ramadan_mode_enabled,
        moon_sighting_status, welcome_enabled, dua_audio_url, dua_audio_name,
        custom_audio_filename, experience_id, updated_at
      ) VALUES (1, 1, '2027-02-08', 0, 'not_confirmed', 1, '/audio/ramadan-dua.mp3', 'Abdul Rahman Al-Sudais — Ramadan Dua', '', 'ramadan-1448-default', ?)`
    ).run(new Date().toISOString());
  }

  dbInstance = db;
  return db;
}

export interface RamadanSettingsRow {
  id: number;
  countdown_enabled: number;
  expected_date: string;
  ramadan_mode_enabled: number;
  moon_sighting_status: 'not_confirmed' | 'confirmed';
  welcome_enabled: number;
  dua_audio_url: string;
  dua_audio_name: string;
  custom_audio_filename: string;
  experience_id: string;
  updated_at: string;
}

export function getRamadanSettingsRow(): RamadanSettingsRow {
  const db = getDb();
  return db
    .prepare('SELECT * FROM ramadan_settings WHERE id = 1')
    .get() as RamadanSettingsRow;
}

export function upsertRamadanSettings(partial: {
  countdown_enabled?: boolean;
  expected_date?: string;
  ramadan_mode_enabled?: boolean;
  moon_sighting_status?: 'not_confirmed' | 'confirmed';
  welcome_enabled?: boolean;
  dua_audio_url?: string;
  dua_audio_name?: string;
  custom_audio_filename?: string;
  experience_id?: string;
}): RamadanSettingsRow {
  const db = getDb();
  const current = getRamadanSettingsRow();
  const next = {
    countdown_enabled:
      partial.countdown_enabled !== undefined
        ? partial.countdown_enabled ? 1 : 0
        : current.countdown_enabled,
    expected_date:
      typeof partial.expected_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(partial.expected_date)
        ? partial.expected_date
        : current.expected_date,
    ramadan_mode_enabled:
      partial.ramadan_mode_enabled !== undefined
        ? partial.ramadan_mode_enabled ? 1 : 0
        : current.ramadan_mode_enabled,
    moon_sighting_status:
      partial.moon_sighting_status === 'confirmed' || partial.moon_sighting_status === 'not_confirmed'
        ? partial.moon_sighting_status
        : current.moon_sighting_status,
    welcome_enabled:
      partial.welcome_enabled !== undefined
        ? partial.welcome_enabled ? 1 : 0
        : current.welcome_enabled,
    dua_audio_url:
      typeof partial.dua_audio_url === 'string' && partial.dua_audio_url.trim()
        ? partial.dua_audio_url.trim()
        : current.dua_audio_url,
    dua_audio_name:
      typeof partial.dua_audio_name === 'string' && partial.dua_audio_name.trim()
        ? partial.dua_audio_name.trim().slice(0, 140)
        : current.dua_audio_name,
    custom_audio_filename:
      partial.custom_audio_filename !== undefined
        ? partial.custom_audio_filename
        : current.custom_audio_filename,
    experience_id:
      typeof partial.experience_id === 'string' && partial.experience_id.trim()
        ? partial.experience_id.trim().slice(0, 80)
        : current.experience_id,
    updated_at: new Date().toISOString(),
  };

  db.prepare(
    `UPDATE ramadan_settings
     SET countdown_enabled = ?,
         expected_date = ?,
         ramadan_mode_enabled = ?,
         moon_sighting_status = ?,
         welcome_enabled = ?,
         dua_audio_url = ?,
         dua_audio_name = ?,
         custom_audio_filename = ?,
         experience_id = ?,
         updated_at = ?
     WHERE id = 1`
  ).run(
    next.countdown_enabled,
    next.expected_date,
    next.ramadan_mode_enabled,
    next.moon_sighting_status,
    next.welcome_enabled,
    next.dua_audio_url,
    next.dua_audio_name,
    next.custom_audio_filename,
    next.experience_id,
    next.updated_at
  );

  return getRamadanSettingsRow();
}

export function resetRamadanSettingsRow(): RamadanSettingsRow {
  return upsertRamadanSettings({
    countdown_enabled: true,
    expected_date: '2027-02-08',
    ramadan_mode_enabled: false,
    moon_sighting_status: 'not_confirmed',
    welcome_enabled: true,
    dua_audio_url: '/audio/ramadan-dua.mp3',
    dua_audio_name: 'Abdul Rahman Al-Sudais — Ramadan Dua',
    custom_audio_filename: '',
    experience_id: `ramadan-1448-reset-${Date.now()}`,
  });
}

export interface AnalyticsSettingsRow {
  id: number;
  tracking_enabled: number;
  consent_banner_enabled: number;
  exclude_admin_traffic: number;
  retention_days: number;
  offline_cache_prayer_times: number;
  offline_cache_announcements: number;
  updated_at: string;
}

export function getAnalyticsSettings(): AnalyticsSettingsRow {
  const db = getDb();
  return db
    .prepare('SELECT * FROM analytics_settings WHERE id = 1')
    .get() as AnalyticsSettingsRow;
}

export function pruneOldAnalytics(): void {
  try {
    const db = getDb();
    const settings = getAnalyticsSettings();
    const days = Math.max(7, Math.min(3650, settings?.retention_days || 180));
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();
    db.prepare('DELETE FROM visitor_events WHERE created_at < ?').run(cutoff);
    db.prepare('DELETE FROM visitor_sessions WHERE last_activity_at < ?').run(cutoff);
  } catch (err) {
    console.warn('[DB] Retention cleanup error:', err);
  }
}
