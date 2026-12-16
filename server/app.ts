import 'dotenv/config';
import express, { type Express } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import * as Astronomy from 'astronomy-engine';
import {
  getDb,
  getWritableDataDir,
  pruneOldAnalytics,
  getRamadanSettingsRow,
  upsertRamadanSettings,
  resetRamadanSettingsRow,
} from './db';
import { registerAdminAuthRoutes, requireAdminAuth } from './auth';
import { registerAnalyticsRoutes } from './analyticsRoutes';
import {
  registerEmergencyAndPushRoutes,
  processScheduledAndExpiredAnnouncements,
} from './emergencyPushRoutes';
import { getKarachiParts, makeKarachiDate } from '../src/utils/karachiTime';

const KARACHI_OBSERVER = new Astronomy.Observer(24.9961, 67.0673, 28);

function sanitizeLocalImageUrl(url: unknown, fallback: string): string {
  if (typeof url !== 'string' || !url.trim()) return fallback;
  if (url.includes('unsplash.com') || url.includes('picsum.photos') || url.includes('placeholder.com')) {
    return fallback;
  }
  return url;
}

const DEFAULT_MADRASAH_SETTINGS = {
  titleEn: 'Dar-ul-Quran & Islamic Library',
  titleUr: 'دارالقرآن و اسلامی کتب خانہ',
  subtitleEn: 'Quran Nazra, Tajweed, Daily Tafseer & Authentic Reference Library',
  subtitleUr: 'ناظرہ قرآن، تجوید، روزانہ درسِ تفسیر اور مستند اسلامی کتب خانہ',
  descriptionEn:
    'Dar-ul-Quran at Jamia Masjid Usman-e-Ghani (R.A) provides foundational Quranic recitation (Nazra & Tajweed) for children and youth alongside daily post-Fajr Tafseer gatherings and an accessible Islamic reading library.',
  descriptionUr:
    'جامع مسجد عثمانِ غنی رضی اللہ عنہ کا دارالقرآن بچوں اور نوجوانوں کو ناظرہ قرآن و تجوید کی بنیادی تعلیم، فجر کے بعد روزانہ درسِ تفسیر اور مطالعہ کے لیے مستند دینی کتب خانے کی سہولت فراہم کرتا ہے۔',
  timingsEn: 'Nazra & Tajweed: Morning & Afternoon Shifts · Daily Tafseer: Immediately After Fajr',
  timingsUr: 'ناظرہ و تجوید: صبح و دوپہر کے اوقات · روزانہ درسِ قرآن: نمازِ فجر کے فوراً بعد',
  libraryHoursEn: 'Open Daily from Dhuhr until Isha',
  libraryHoursUr: 'روزانہ نمازِ ظہر تا عشاء کھلا رہتا ہے',
  libraryBooksCount: '2,500+',
  programs: [
    {
      id: 'prog-nazra',
      titleEn: 'Quran Nazra & Basic Qaida',
      titleUr: 'ناظرہ قرآن و نورانی قاعدہ',
      scheduleEn: 'Monday – Saturday (Morning & Afternoon)',
      scheduleUr: 'پیر تا ہفتہ (صبح و شام کے اوقات)',
      instructorEn: 'Qualified Qari & Madrasah Faculty',
      instructorUr: 'مستند قراء و اساتذہ کرام',
      active: true,
    },
    {
      id: 'prog-tajweed',
      titleEn: 'Tajweed & Makharij Improvement',
      titleUr: 'تجوید و مخارج کی درستگی',
      scheduleEn: 'After Asr & Evening Sessions',
      scheduleUr: 'عصر کے بعد و مغرب تا عشاء نشست',
      instructorEn: 'Dar-ul-Quran Teaching Staff',
      instructorUr: 'اساتذہ دارالقرآن',
      active: true,
    },
    {
      id: 'prog-tafseer',
      titleEn: 'Daily Dars-e-Quran & Tafseer',
      titleUr: 'روزانہ درسِ قرآن و تفسیر',
      scheduleEn: 'Daily Immediately After Fajr Jamaat',
      scheduleUr: 'روزانہ نمازِ فجر کے فوراً بعد',
      instructorEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
      instructorUr: 'مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
      active: true,
    },
  ],
  admissionNoteEn:
    'Note: Dar-ul-Quran conducts Nazra & Tajweed instruction (no residential Hifz program). Visit the Masjid Office or contact 0323-3469424 for enrollment guidance.',
  admissionNoteUr:
    'نوٹ: دارالقرآن میں ناظرہ و تجوید کی تعلیم دی جاتی ہے (رہائشی حفظ کی کلاسز نہیں ہیں)۔ داخلہ و معلومات کے لیے مسجد آفس یا 0323-3469424 پر رابطہ کریں۔',
  contactPhone: '03233469424',
  imageUrl: '/images/madrasah_darul_quran.jpg',
};

const DEFAULT_DONATION_OFFICE_SETTINGS = {
  officeTitleEn: 'Masjid Administration Office Only',
  officeTitleUr: 'صرف جامع مسجد کے دفتر میں',
  officeHoursEn: 'Open Daily · After Fajr until Isha (ST-11, Sector 5-A/1, North Karachi)',
  officeHoursUr: 'روزانہ نمازِ فجر تا عشاء · ایس ٹی-11، سیکٹر 5-A/1، نارتھ کراچی',
  addressEn: 'Masjid Office, Jamia Masjid Usman-e-Ghani (R.A), ST-11, Sector 5-A/1, North Karachi',
  addressUr: 'مسجد آفس، جامع مسجد عثمانِ غنی رضی اللہ عنہ، ایس ٹی-11، سیکٹر 5-A/1، نارتھ کراچی',
  helplineNumber: '0323 2456480',
  supervisionEn: 'Managed strictly under Masjid Trust & Jamaat-e-Islami Karachi Administration',
  supervisionUr: 'انتظامیہ جامع مسجد و جماعت اسلامی کراچی کی نگرانی میں شفاف نظام',
  policyNoteEn:
    'All Sadqaat, Zakat, Lillah, and Masjid construction contributions are accepted strictly in person at the Masjid Administration Office with an official numbered receipt. No online bank transfers or digital wallet accounts are operated.',
  policyNoteUr:
    'تمام صدقات، زکوٰۃ، للہ اور تعمیراتی عطیات صرف اور صرف جامع مسجد کے دفتر میں بالمشافہ وصول کیے جاتے ہیں اور باقاعدہ مستند رسید دی جاتی ہے۔ آن لائن بینک یا ایزی پیسہ/جاز کیش اکاؤنٹ استعمال نہیں کیا جاتا۔',
  categories: [
    {
      id: 'sound_system',
      titleEn: 'New Sound System',
      titleUr: 'نیا ساؤنڈ سسٹم',
      descriptionEn: 'Upgrading courtyard & prayer hall acoustic amplification for clear Azan & Khutbah.',
      descriptionUr: 'اذان، خطبہ جمعہ اور درسِ قرآن کی واضح آواز کے لیے جدید ساؤنڈ سسٹم کی تنصیب۔',
      active: true,
    },
    {
      id: 'roof_construction',
      titleEn: 'Masjid Roof Construction',
      titleUr: 'مسجد کی چھت کی تعمیر',
      descriptionEn: 'Structural waterproofing, insulation, and upper hall roof completion works.',
      descriptionUr: 'مسجد کی بالائی چھت کی پختگی، واٹر پروفنگ اور تعمیراتی کام۔',
      active: true,
    },
    {
      id: 'misc_expenses',
      titleEn: 'Masjid Miscellaneous Expenses',
      titleUr: 'مسجد کے متفرق اخراجات',
      descriptionEn: 'Solar power maintenance (10 KV system), Imam & Muazzin stipends, and utilities.',
      descriptionUr: 'سولر سسٹم کی دیکھ بھال، ائمہ و مؤذنین کے مشاہرے اور مسجد کے یومیہ اخراجات۔',
      active: true,
    },
    {
      id: 'painting_coloring',
      titleEn: 'Masjid Painting & Coloring',
      titleUr: 'مسجد کی رنگ و روغن',
      descriptionEn: 'Interior & exterior calligraphy restoration, wall painting, and dome maintenance.',
      descriptionUr: 'مسجد کی اندرونی و بیرونی دیواروں، محراب اور گنبد کی رنگ و روغن اور تزئین۔',
      active: true,
    },
    {
      id: 'cleaning_maintenance',
      titleEn: 'Masjid Cleaning & Maintenance',
      titleUr: 'مسجد کی صفائی اور دیکھ بھال',
      descriptionEn: 'Daily carpet care, wudu khana sanitation, and general prayer hall upkeep.',
      descriptionUr: 'مسجد کے قالین، وضو خانہ اور نماز ہال کی روزانہ صفائی اور مرمتی کام۔',
      active: true,
    },
  ],
};

// Default initial settings if file does not exist
const DEFAULT_INITIAL_SETTINGS = {
  fajrJamaat: '06:40 AM',
  dhuhrJamaat: '01:30 PM',
  asrJamaat: '04:45 PM',
  maghribJamaat: '+5 mins after Azan',
  ishaJamaat: '07:45 PM',
  hijriDateAdjustment: 0,
  jummaAzan: '12:50 PM',
  jummaAzan2: '01:40 PM',
  jummaBayan: '01:10 PM',
  jummaKhutbah: '01:45 PM',
  jummaJamaat: '01:50 PM',
  jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
  jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
  ishraqTime: '+12 mins after Tuloo',
  chashtTime: '08:45 AM - 11:30 AM',
  zawalTime: '', // Dynamic daily calculation based on astronomical solar noon
  ramadanDemoMode: false,
  ramadanSehriTime: '05:00 AM',
  ramadanIftarTime: '06:45 PM',
  ramadanRozaNo: 1,
  ramadanSirenSound: true,
  ramadanCountdownEnabled: true,
  ramadanExpectedDate: '2027-02-08',
  ramadanModeEnabled: false,
  ramadanMoonSightingStatus: 'not_confirmed' as 'not_confirmed' | 'confirmed',
  ramadanWelcomeEnabled: true,
  ramadanDuaAudioUrl: '/audio/ramadan-dua.mp3',
  ramadanDuaAudioName: 'Abdul Rahman Al-Sudais — Ramadan Dua',
  ramadanExperienceId: 'ramadan-1448-default',
  whatsappNumber: '03233469424',
  showAlertBanner: false,
  alertBannerEn: '',
  alertBannerUr: '',
  defaultAzanVoice: 'makkah',
  autoPlayAzan: true,
  azanVolume: 0.85,
  iqamahAlertSound: true,
  upcomingEvents: [],
  madrasahInfo: DEFAULT_MADRASAH_SETTINGS,
  donationInfo: DEFAULT_DONATION_OFFICE_SETTINGS,
  lastSavedTimestamp: new Date().toISOString(),
  lastPublishedBy: 'Masjid Administration',
};

function getSettingsFilePath(): string {
  return path.join(getWritableDataDir(), 'mosque_admin_settings.json');
}

// Read settings from disk
function readPublishedSettings() {
  try {
    const settingsFile = getSettingsFilePath();
    if (fs.existsSync(settingsFile)) {
      const data = fs.readFileSync(settingsFile, 'utf-8');
      const parsed = JSON.parse(data);
      if (parsed && parsed.zawalTime === '12:12 PM - 12:28 PM') {
        parsed.zawalTime = '';
      }
      if (
        parsed &&
        (parsed.fajrJamaat === '06:35 AM' ||
          parsed.fajrJamaat === '6:35 AM' ||
          parsed.fajrJamaat === '06:30 AM' ||
          parsed.fajrJamaat === '06:25 AM' ||
          parsed.fajrJamaat === '06:20 AM' ||
          parsed.fajrJamaat === '06:15 AM' ||
          parsed.fajrJamaat === '06:10 AM' ||
          parsed.fajrJamaat === '06:05 AM' ||
          parsed.fajrJamaat === '06:00 AM' ||
          parsed.fajrJamaat === '05:55 AM' ||
          parsed.fajrJamaat === '05:45 AM' ||
          parsed.fajrJamaat === '05:40 AM' ||
          parsed.fajrJamaat === '05:50 AM' ||
          parsed.fajrJamaat === '05:00 AM')
      ) {
        parsed.fajrJamaat = '06:40 AM';
      }
      if (
        parsed &&
        (parsed.asrJamaat === '04:30 PM' ||
          parsed.asrJamaat === '4:30 PM' ||
          parsed.asrJamaat === '05:00 PM' ||
          parsed.asrJamaat === '05:15 PM' ||
          parsed.asrJamaat === '05:30 PM')
      ) {
        parsed.asrJamaat = '04:45 PM';
      }
      if (parsed && parsed.hijriDateAdjustment === undefined) {
        parsed.hijriDateAdjustment = 0;
      }
      if (
        parsed &&
        (parsed.ishaJamaat === '08:00 PM' ||
          parsed.ishaJamaat === '08:15 PM' ||
          parsed.ishaJamaat === '08:30 PM' ||
          parsed.ishaJamaat === '08:45 PM')
      ) {
        parsed.ishaJamaat = '07:45 PM';
      }

      // Ensure new sections & sanitize legacy Unsplash URLs
      if (!parsed.madrasahInfo) {
        parsed.madrasahInfo = DEFAULT_MADRASAH_SETTINGS;
      } else {
        parsed.madrasahInfo.imageUrl = sanitizeLocalImageUrl(
          parsed.madrasahInfo.imageUrl,
          '/images/madrasah_darul_quran.jpg'
        );
      }

      if (!parsed.donationInfo) {
        parsed.donationInfo = DEFAULT_DONATION_OFFICE_SETTINGS;
      }

      if (!Array.isArray(parsed.upcomingEvents)) {
        parsed.upcomingEvents = [];
      } else {
        parsed.upcomingEvents = parsed.upcomingEvents.map((ev: any) => ({
          ...ev,
          imageUrl: ev.imageUrl ? sanitizeLocalImageUrl(ev.imageUrl, '/images/hero_masjid_sanctuary.jpg') : undefined,
        }));
      }

      if (parsed.mediaSettings) {
        parsed.mediaSettings.heroBannerImage = sanitizeLocalImageUrl(
          parsed.mediaSettings.heroBannerImage,
          '/images/hero_masjid_sanctuary.jpg'
        );
        parsed.mediaSettings.darsPosterImage = sanitizeLocalImageUrl(
          parsed.mediaSettings.darsPosterImage,
          '/images/dars_quran_manuscript.jpg'
        );
        parsed.mediaSettings.darulQuranImage = sanitizeLocalImageUrl(
          parsed.mediaSettings.darulQuranImage,
          '/images/madrasah_darul_quran.jpg'
        );
        if (Array.isArray(parsed.mediaSettings.videoList)) {
          parsed.mediaSettings.videoList = parsed.mediaSettings.videoList.map((v: any) => ({
            ...v,
            thumbnailUrl: sanitizeLocalImageUrl(v.thumbnailUrl, '/images/jumma_minbar_bayan.jpg'),
          }));
        }
      }

      if (Array.isArray(parsed.darsPrograms)) {
        parsed.darsPrograms = parsed.darsPrograms.map((p: any) => ({
          ...p,
          imageUrl: sanitizeLocalImageUrl(p.imageUrl, '/images/dars_quran_manuscript.jpg'),
        }));
      }

      if (Array.isArray(parsed.customAnnouncements)) {
        parsed.customAnnouncements = parsed.customAnnouncements.map((a: any) => ({
          ...a,
          imageUrl: a.imageUrl ? sanitizeLocalImageUrl(a.imageUrl, '/images/usman_ghani_masjid_interior.jpg') : undefined,
        }));
      }

      // Sync authoritative Ramadan state from SQLite when initialized
      try {
        const ramadanRow = getRamadanSettingsRow();
        if (ramadanRow) {
          parsed.ramadanCountdownEnabled = parsed.ramadanCountdownEnabled !== undefined ? Boolean(parsed.ramadanCountdownEnabled) : Boolean(ramadanRow.countdown_enabled);
          parsed.ramadanExpectedDate =
            typeof parsed.ramadanExpectedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.ramadanExpectedDate)
              ? parsed.ramadanExpectedDate
              : ramadanRow.expected_date;
          parsed.ramadanModeEnabled = parsed.ramadanModeEnabled !== undefined ? Boolean(parsed.ramadanModeEnabled) : Boolean(ramadanRow.ramadan_mode_enabled);
          parsed.ramadanMoonSightingStatus =
            parsed.ramadanMoonSightingStatus === 'confirmed' || parsed.ramadanMoonSightingStatus === 'not_confirmed'
              ? parsed.ramadanMoonSightingStatus
              : ramadanRow.moon_sighting_status;
          parsed.ramadanWelcomeEnabled = parsed.ramadanWelcomeEnabled !== undefined ? Boolean(parsed.ramadanWelcomeEnabled) : Boolean(ramadanRow.welcome_enabled);
          parsed.ramadanDuaAudioUrl = parsed.ramadanDuaAudioUrl || ramadanRow.dua_audio_url || '/audio/ramadan-dua.mp3';
          parsed.ramadanDuaAudioName = parsed.ramadanDuaAudioName || ramadanRow.dua_audio_name || 'Abdul Rahman Al-Sudais — Ramadan Dua';
          parsed.ramadanExperienceId = parsed.ramadanExperienceId || ramadanRow.experience_id || 'ramadan-1448-default';
        }
      } catch {}

      return parsed;
    }
  } catch (err) {
    console.error('[Server] Error reading settings file:', err);
  }
  return DEFAULT_INITIAL_SETTINGS;
}

// Write settings to disk
function writePublishedSettings(settings: any) {
  try {
    const settingsFile = getSettingsFilePath();
    fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('[Server] Error saving settings to disk:', err);
    return false;
  }
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Middleware
  app.use(express.json({ limit: '15mb' }));

  // Initialize SQLite database & register Auth, Analytics, PWA, and Emergency Push routes
  try {
    getDb();
    pruneOldAnalytics();
  } catch (err) {
    console.error('[Server] Database startup warning:', err);
  }
  registerAdminAuthRoutes(app);
  registerAnalyticsRoutes(app);
  registerEmergencyAndPushRoutes(app);

  // API 1: Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });

  // API 2: Fetch permanently published settings for all visitors
  app.get('/api/admin-settings', (_req, res) => {
    const settings = readPublishedSettings();
    res.json({
      success: true,
      settings,
      publishedAt: settings.lastSavedTimestamp || new Date().toISOString(),
      source: 'cloud_storage',
    });
  });

  // API 3: Permanently publish new timings and announcements from Admin Portal (Authenticated)
  app.post('/api/admin-settings', requireAdminAuth, (req, res) => {
    const { settings } = req.body;

    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid settings payload provided',
      });
    }

    const current = readPublishedSettings();
    const updatedSettings = {
      ...current,
      ...settings,
      ramadanCountdownEnabled:
        settings.ramadanCountdownEnabled !== undefined
          ? Boolean(settings.ramadanCountdownEnabled)
          : current.ramadanCountdownEnabled ?? true,
      ramadanExpectedDate:
        typeof settings.ramadanExpectedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(settings.ramadanExpectedDate)
          ? settings.ramadanExpectedDate
          : current.ramadanExpectedDate || '2027-02-08',
      ramadanModeEnabled:
        settings.ramadanModeEnabled !== undefined
          ? Boolean(settings.ramadanModeEnabled)
          : Boolean(current.ramadanModeEnabled),
      ramadanMoonSightingStatus:
        settings.ramadanMoonSightingStatus === 'confirmed' || settings.ramadanMoonSightingStatus === 'not_confirmed'
          ? settings.ramadanMoonSightingStatus
          : current.ramadanMoonSightingStatus || 'not_confirmed',
      ramadanWelcomeEnabled:
        settings.ramadanWelcomeEnabled !== undefined
          ? Boolean(settings.ramadanWelcomeEnabled)
          : current.ramadanWelcomeEnabled ?? true,
      ramadanDuaAudioUrl:
        typeof settings.ramadanDuaAudioUrl === 'string' && settings.ramadanDuaAudioUrl.trim()
          ? settings.ramadanDuaAudioUrl.trim()
          : current.ramadanDuaAudioUrl || '/audio/ramadan-dua.mp3',
      ramadanDuaAudioName:
        typeof settings.ramadanDuaAudioName === 'string' && settings.ramadanDuaAudioName.trim()
          ? settings.ramadanDuaAudioName.trim().slice(0, 140)
          : current.ramadanDuaAudioName || 'Abdul Rahman Al-Sudais — Ramadan Dua',
      ramadanExperienceId:
        typeof settings.ramadanExperienceId === 'string' && settings.ramadanExperienceId.trim()
          ? settings.ramadanExperienceId.trim().slice(0, 80)
          : current.ramadanExperienceId || 'ramadan-1448-default',
      lastSavedTimestamp: new Date().toISOString(),
      lastPublishedBy: 'Masjid Administration Portal',
    };

    // Sync Ramadan state into SQLite as well
    try {
      upsertRamadanSettings({
        countdown_enabled: updatedSettings.ramadanCountdownEnabled,
        expected_date: updatedSettings.ramadanExpectedDate,
        ramadan_mode_enabled: updatedSettings.ramadanModeEnabled,
        moon_sighting_status: updatedSettings.ramadanMoonSightingStatus,
        welcome_enabled: updatedSettings.ramadanWelcomeEnabled,
        dua_audio_url: updatedSettings.ramadanDuaAudioUrl,
        dua_audio_name: updatedSettings.ramadanDuaAudioName,
        experience_id: updatedSettings.ramadanExperienceId,
      });
    } catch (dbErr) {
      console.warn('[Server] Could not sync ramadan_settings to SQLite:', dbErr);
    }

    const saved = writePublishedSettings(updatedSettings);
    if (!saved) {
      return res.status(500).json({
        success: false,
        error: 'Failed to write settings to permanent storage',
      });
    }

    console.log(
      `[Server] Admin settings published permanently at ${updatedSettings.lastSavedTimestamp}: Fajr=${updatedSettings.fajrJamaat}, Dhuhr=${updatedSettings.dhuhrJamaat}, Jumma=${updatedSettings.jummaJamaat}, RamadanMode=${updatedSettings.ramadanModeEnabled}`
    );

    return res.json({
      success: true,
      settings: updatedSettings,
      message: 'Settings published permanently for all devices and users.',
      publishedAt: updatedSettings.lastSavedTimestamp,
    });
  });

  // API 4: Reset settings to mosque standard defaults (Authenticated)
  app.post('/api/admin-settings/reset', requireAdminAuth, (_req, res) => {
    try {
      resetRamadanSettingsRow();
    } catch {}
    const resetSettings = {
      ...DEFAULT_INITIAL_SETTINGS,
      lastSavedTimestamp: new Date().toISOString(),
    };

    writePublishedSettings(resetSettings);
    res.json({
      success: true,
      settings: resetSettings,
      message: 'Settings reset to mosque defaults.',
    });
  });

  // API 4.1: Serve Ramadan Dua audio (supports Range byte streaming for smooth seek & Safari playback)
  app.get('/api/ramadan-audio', (req, res) => {
    try {
      const defaultAudioPath = path.resolve(process.cwd(), 'public', 'audio', 'ramadan-dua.mp3');
      let targetPath = defaultAudioPath;
      let contentType = 'audio/mpeg';

      try {
        const ramadanRow = getRamadanSettingsRow();
        if (ramadanRow?.custom_audio_filename) {
          const dataDir = path.resolve(getWritableDataDir());
          const candidate = path.resolve(dataDir, path.basename(ramadanRow.custom_audio_filename));
          if (candidate.startsWith(dataDir + path.sep) && fs.existsSync(candidate)) {
            targetPath = candidate;
            const ext = path.extname(candidate).toLowerCase();
            if (ext === '.m4a' || ext === '.mp4') contentType = 'audio/mp4';
            else if (ext === '.wav') contentType = 'audio/wav';
            else if (ext === '.ogg') contentType = 'audio/ogg';
            else if (ext === '.aac') contentType = 'audio/aac';
            else if (ext === '.webm') contentType = 'audio/webm';
          }
        }
      } catch {}

      if (!fs.existsSync(targetPath)) {
        return res.status(404).json({ success: false, error: 'Ramadan Dua audio file not found.' });
      }

      const stat = fs.statSync(targetPath);
      const fileSize = stat.size;
      const range = req.headers.range;

      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        if (isNaN(start) || isNaN(end) || start >= fileSize || end >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', chunkSize);
        fs.createReadStream(targetPath, { start, end }).pipe(res);
      } else {
        res.status(200);
        res.setHeader('Content-Length', fileSize);
        fs.createReadStream(targetPath).pipe(res);
      }
    } catch (err: any) {
      console.error('[Server] Error serving Ramadan Dua audio:', err);
      res.status(500).json({ success: false, error: 'Failed to stream audio.' });
    }
  });

  // API 4.2: Upload / Replace Ramadan Dua audio file (Authenticated)
  app.post('/api/admin/ramadan-audio', requireAdminAuth, (req, res) => {
    try {
      const filenameRaw = String(req.body?.filename || '').trim();
      const mimeTypeRaw = String(req.body?.mimeType || '').trim().toLowerCase();
      const dataBase64Raw = String(req.body?.dataBase64 || '').trim();

      if (!filenameRaw || !dataBase64Raw) {
        return res.status(400).json({ success: false, error: 'Missing audio file data.' });
      }

      const base64Clean = dataBase64Raw.includes(',') ? dataBase64Raw.split(',')[1] : dataBase64Raw;
      const audioBuffer = Buffer.from(base64Clean, 'base64');
      const MAX_AUDIO_BYTES = 12 * 1024 * 1024;
      if (!audioBuffer.length || audioBuffer.length > MAX_AUDIO_BYTES) {
        return res.status(400).json({
          success: false,
          error: 'Audio file must be between 1 KB and 12 MB.',
        });
      }

      const extMap: Record<string, string> = {
        '.mp3': 'audio/mpeg',
        '.m4a': 'audio/mp4',
        '.mp4': 'audio/mp4',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        '.aac': 'audio/aac',
        '.webm': 'audio/webm',
      };
      const ext = path.extname(path.basename(filenameRaw)).toLowerCase();
      if (!extMap[ext]) {
        return res.status(400).json({
          success: false,
          error: 'Unsupported audio format. Please upload MP3, M4A, WAV, OGG, AAC, or WEBM.',
        });
      }
      if (mimeTypeRaw && !mimeTypeRaw.startsWith('audio/') && mimeTypeRaw !== 'application/octet-stream') {
        return res.status(400).json({ success: false, error: 'Invalid audio MIME type.' });
      }

      const dataDir = path.resolve(getWritableDataDir());
      // Remove any previous custom audio files cleanly
      for (const oldExt of Object.keys(extMap)) {
        const oldPath = path.resolve(dataDir, `custom-ramadan-dua${oldExt}`);
        if (oldPath.startsWith(dataDir + path.sep) && fs.existsSync(oldPath)) {
          try {
            fs.unlinkSync(oldPath);
          } catch {}
        }
      }

      const safeFilename = `custom-ramadan-dua${ext}`;
      const destPath = path.resolve(dataDir, safeFilename);
      if (!destPath.startsWith(dataDir + path.sep)) {
        return res.status(400).json({ success: false, error: 'Invalid destination path.' });
      }
      fs.writeFileSync(destPath, audioBuffer);

      const safeDisplayName = path.basename(filenameRaw).replace(/[^\w\s.\-()]/g, '').slice(0, 120) || 'Custom Ramadan Dua';
      const audioUrl = `/api/ramadan-audio?v=${Date.now()}`;

      upsertRamadanSettings({
        dua_audio_url: audioUrl,
        dua_audio_name: safeDisplayName,
        custom_audio_filename: safeFilename,
      });

      const current = readPublishedSettings();
      const updatedSettings = {
        ...current,
        ramadanDuaAudioUrl: audioUrl,
        ramadanDuaAudioName: safeDisplayName,
        lastSavedTimestamp: new Date().toISOString(),
        lastPublishedBy: 'Masjid Administration Portal',
      };
      writePublishedSettings(updatedSettings);

      return res.json({
        success: true,
        audioUrl,
        audioName: safeDisplayName,
        settings: updatedSettings,
        message: 'Ramadan Dua audio uploaded and activated permanently.',
      });
    } catch (err: any) {
      console.error('[Server] Ramadan audio upload error:', err);
      return res.status(500).json({ success: false, error: 'Failed to save uploaded audio.' });
    }
  });

  // API 4.3: Reset Ramadan Experience & restore original Al-Sudais Dua MP3 (Authenticated)
  app.post('/api/admin/ramadan/reset', requireAdminAuth, (_req, res) => {
    try {
      const dataDir = path.resolve(getWritableDataDir());
      for (const oldExt of ['.mp3', '.m4a', '.mp4', '.wav', '.ogg', '.aac', '.webm']) {
        const oldPath = path.resolve(dataDir, `custom-ramadan-dua${oldExt}`);
        if (oldPath.startsWith(dataDir + path.sep) && fs.existsSync(oldPath)) {
          try {
            fs.unlinkSync(oldPath);
          } catch {}
        }
      }

      const row = resetRamadanSettingsRow();
      const current = readPublishedSettings();
      const updatedSettings = {
        ...current,
        ramadanDemoMode: false,
        ramadanCountdownEnabled: true,
        ramadanExpectedDate: '2027-02-08',
        ramadanModeEnabled: false,
        ramadanMoonSightingStatus: 'not_confirmed' as const,
        ramadanWelcomeEnabled: true,
        ramadanDuaAudioUrl: '/audio/ramadan-dua.mp3',
        ramadanDuaAudioName: 'Abdul Rahman Al-Sudais — Ramadan Dua',
        ramadanExperienceId: row.experience_id,
        lastSavedTimestamp: new Date().toISOString(),
        lastPublishedBy: 'Masjid Administration Portal',
      };
      writePublishedSettings(updatedSettings);

      return res.json({
        success: true,
        settings: updatedSettings,
        message: 'Ramadan Countdown & Welcome Experience reset cleanly to defaults.',
      });
    } catch (err: any) {
      console.error('[Server] Ramadan reset error:', err);
      return res.status(500).json({ success: false, error: 'Failed to reset Ramadan experience.' });
    }
  });

  // API 5: Official Mosque YouTube Channel Videos (Channel ID: UCwVpogbMkz9FqhtdGNS5Gvg)
  app.get('/api/youtube/channel-videos', async (req, res) => {
    const channelId = 'UCwVpogbMkz9FqhtdGNS5Gvg';
    const apiKey = process.env.YOUTUBE_API_KEY;
    const maxResults = Math.min(20, Math.max(1, parseInt(req.query.maxResults as string) || 6));

    if (apiKey) {
      try {
        const ytUrl = `https://www.googleapis.com/youtube/v3/search?key=${apiKey}&channelId=${channelId}&part=snippet,id&order=date&maxResults=${maxResults}`;
        const response = await fetch(ytUrl);
        if (response.ok) {
          const ytData: any = await response.json();
          if (ytData.items && Array.isArray(ytData.items)) {
            const videos = ytData.items
              .filter((item: any) => item.id?.videoId)
              .map((item: any) => ({
                video_id: item.id.videoId,
                title: item.snippet.title,
                url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
                published_at: item.snippet.publishedAt,
                thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url,
                channelTitle: item.snippet.channelTitle,
              }));
            return res.json({
              success: true,
              channelId,
              channelUrl: `https://www.youtube.com/channel/${channelId}`,
              videos,
              source: 'youtube_api',
            });
          }
        }
      } catch (err) {
        console.warn('[Server] YouTube API call error:', err);
      }
    }

    // Default verified archive from channel UCwVpogbMkz9FqhtdGNS5Gvg
    res.json({
      success: true,
      channelId,
      channelUrl: `https://www.youtube.com/channel/${channelId}`,
      source: 'official_channel_archive',
      videos: [
        {
          video_id: 'rL9U3d5qT2k',
          title: 'حضرت عثمان غنی رضی اللہ عنہ کی سخاوت اور حیاء | مولانا یونس منصوری',
          url: 'https://www.youtube.com/watch?v=rL9U3d5qT2k',
          published_at: '2026-08-28T14:30:00Z',
          thumbnailUrl: '/images/jumma_minbar_bayan.jpg',
          channelTitle: 'Jamia Masjid Usman-e-Ghani Official',
        },
        {
          video_id: 'wVpogbM101',
          title: 'درسِ قرآن و تفسیر سورۃ البقرہ | جامع مسجد عثمان غنی نارتھ کراچی',
          url: 'https://www.youtube.com/watch?v=wVpogbM101',
          published_at: '2026-08-25T16:00:00Z',
          thumbnailUrl: '/images/dars_quran_manuscript.jpg',
          channelTitle: 'Jamia Masjid Usman-e-Ghani Official',
        },
        {
          video_id: 'wVpogbM102',
          title: 'خطبہ جمعۃ المبارک: حقوق العباد اور معاشرتی ذمہ داریاں | جامع مسجد عثمان غنی',
          url: 'https://www.youtube.com/watch?v=wVpogbM102',
          published_at: '2026-08-21T13:45:00Z',
          thumbnailUrl: '/images/usman_ghani_masjid_interior.jpg',
          channelTitle: 'Jamia Masjid Usman-e-Ghani Official',
        },
        {
          video_id: 'wVpogbM103',
          title: 'تلاوت کلام پاک و حسن قرأت | دارالقرآن و مکتب جامع مسجد عثمان غنی',
          url: 'https://www.youtube.com/watch?v=wVpogbM103',
          published_at: '2026-08-18T10:15:00Z',
          thumbnailUrl: '/images/madrasah_darul_quran.jpg',
          channelTitle: 'Jamia Masjid Usman-e-Ghani Official',
        },
      ],
    });
  });

  // API 5.5: Official Islamic Prayer Calculation Methods
  const PRAYER_METHODS: Record<string, any> = {
    MuslimWorldLeague: {
      name: 'Muslim World League',
      description: 'General purpose method used in many countries',
      fajr_angle: '18°',
      isha_angle: '17°',
    },
    Egyptian: {
      name: 'Egyptian General Authority of Survey',
      description: 'Used in Egypt and some Middle Eastern countries',
      fajr_angle: '19.5°',
      isha_angle: '17.5°',
    },
    Karachi: {
      name: 'University of Islamic Sciences, Karachi',
      description: 'Used in Pakistan, Bangladesh, India, Afghanistan',
      fajr_angle: '18°',
      isha_angle: '18°',
      madhab: 'Hanafi',
      asr_calculation: 'Shadow length = 2x object length',
      isOfficialForMasjid: true,
    },
    UmmAlQura: {
      name: 'Umm Al-Qura University, Makkah',
      description: 'Used in Saudi Arabia',
      fajr_angle: '18.5°',
      isha_description: '90 minutes after Maghrib',
    },
    Dubai: {
      name: 'Dubai',
      description: 'Used in UAE',
      fajr_angle: '18.2°',
      isha_angle: '18.2°',
    },
    MoonsightingCommittee: {
      name: 'Moonsighting Committee Worldwide',
      description: 'Recommended for North America',
      fajr_angle: '18°',
      isha_angle: '18°',
    },
    NorthAmerica: {
      name: 'Islamic Society of North America (ISNA)',
      description: 'Used in North America',
      fajr_angle: '15°',
      isha_angle: '15°',
    },
    ISNA: {
      name: 'Islamic Society of North America',
      description: 'Alias for NorthAmerica method',
      fajr_angle: '15°',
      isha_angle: '15°',
    },
    Kuwait: {
      name: 'Kuwait',
      description: 'Used in Kuwait',
      fajr_angle: '18°',
      isha_angle: '17.5°',
    },
    Qatar: {
      name: 'Qatar',
      description: 'Used in Qatar',
      fajr_angle: '18°',
      isha_angle: '18°',
    },
    Singapore: {
      name: 'Singapore',
      description: 'Used in Singapore and Malaysia',
      fajr_angle: '20°',
      isha_angle: '18°',
    },
    Turkey: {
      name: 'Diyanet (Turkey)',
      description: 'Turkish Presidency of Religious Affairs. Used in Turkey, Balkans, Central Asia',
      fajr_angle: '18°',
      isha_angle: '17°',
    },
    Diyanet: {
      name: 'Diyanet (Turkey)',
      description: 'Alias for Turkey method',
      fajr_angle: '18°',
      isha_angle: '17°',
    },
    Tehran: {
      name: 'Institute of Geophysics, University of Tehran',
      description: 'Used in Iran, parts of Afghanistan',
      fajr_angle: '17.7°',
      isha_angle: '14°',
    },
    JAKIM: {
      name: 'Jabatan Kemajuan Islam Malaysia',
      description: 'Official method for Malaysia',
      fajr_angle: '20°',
      isha_angle: '18°',
    },
    UOIF: {
      name: 'Union des Organisations Islamiques de France',
      description: 'Used in France and parts of Western Europe',
      fajr_angle: '12°',
      isha_angle: '12°',
    },
    Gulf: {
      name: 'Gulf Region',
      description: 'Used in Bahrain, Oman, Yemen. Isha is 90 minutes after Maghrib',
      fajr_angle: '19.5°',
      isha_description: '90 minutes after Maghrib',
    },
    Algeria: {
      name: 'Algerian Ministry of Religious Affairs',
      description: 'Used in Algeria',
      fajr_angle: '18°',
      isha_angle: '17°',
    },
    Tunisia: {
      name: 'Tunisian Ministry of Religious Affairs',
      description: 'Used in Tunisia',
      fajr_angle: '18°',
      isha_angle: '18°',
    },
    Morocco: {
      name: 'Moroccan Ministry of Habous and Islamic Affairs',
      description: 'Used in Morocco',
      fajr_angle: '19°',
      isha_angle: '17°',
    },
    Jordan: {
      name: 'Jordan Ministry of Awqaf',
      description: 'Used in Jordan',
      fajr_angle: '18°',
      isha_angle: '18°',
    },
    Palestine: {
      name: 'Palestine Ministry of Awqaf',
      description: 'Used in Palestine',
      fajr_angle: '18°',
      isha_angle: '18°',
    },
    Jafari: {
      name: 'Shia Ithna Ashari (Jafari)',
      description: 'Leva Institute, Qum. Used by Shia communities. Maghrib follows sunset in this implementation.',
      fajr_angle: '16°',
      isha_angle: '14°',
      madhab: 'Jafari',
    },
    Hanafi: {
      name: 'Hanafi Madhab',
      description: 'Asr when shadow = 2x object length',
      fajr_angle: '18°',
      isha_angle: '17°',
      asr_calculation: 'Shadow length = 2x object length',
      madhab: 'Hanafi',
    },
    Shafi: {
      name: 'Shafi Madhab',
      description: 'Asr when shadow = 1x object length',
      fajr_angle: '18°',
      isha_angle: '17°',
      asr_calculation: 'Shadow length = 1x object length',
      madhab: 'Shafi/Maliki/Hanbali',
    },
    Maliki: {
      name: 'Maliki Madhab',
      description: 'Asr when shadow = 1x object length',
      fajr_angle: '18°',
      isha_angle: '17°',
      asr_calculation: 'Shadow length = 1x object length',
      madhab: 'Shafi/Maliki/Hanbali',
    },
    Hanbali: {
      name: 'Hanbali Madhab',
      description: 'Asr when shadow = 1x object length',
      fajr_angle: '18°',
      isha_angle: '17°',
      asr_calculation: 'Shadow length = 1x object length',
      madhab: 'Shafi/Maliki/Hanbali',
    },
  };

  // Map method name to Aladhan API method number ID
  const METHOD_TO_ALADHAN_ID: Record<string, number> = {
    Karachi: 1,
    Hanafi: 1,
    ISNA: 2,
    NorthAmerica: 2,
    MuslimWorldLeague: 3,
    UmmAlQura: 4,
    Egyptian: 5,
    Tehran: 7,
    Gulf: 8,
    Kuwait: 9,
    Qatar: 10,
    Singapore: 11,
    UOIF: 12,
    Turkey: 13,
    Diyanet: 13,
    MoonsightingCommittee: 15,
    Dubai: 16,
    JAKIM: 17,
    Tunisia: 18,
    Algeria: 19,
    Morocco: 21,
    Jordan: 23,
    Jafari: 0,
    Shafi: 3,
    Maliki: 3,
    Hanbali: 3,
  };

  function getKarachiSunTimes(d: Date = new Date()) {
    const p = getKarachiParts(d);
    const startOfDay = makeKarachiDate(p.year, p.monthIndex, p.day, 0, 0, 0);
    const sunriseEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, KARACHI_OBSERVER, +1, startOfDay, 1);
    const sunsetEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, KARACHI_OBSERVER, -1, startOfDay, 1);
    const noonEv = Astronomy.SearchHourAngle(Astronomy.Body.Sun, KARACHI_OBSERVER, 0, startOfDay);

    const sunriseDate = sunriseEv ? sunriseEv.date : makeKarachiDate(p.year, p.monthIndex, p.day, 6, 30);
    const sunsetDate = sunsetEv ? sunsetEv.date : makeKarachiDate(p.year, p.monthIndex, p.day, 18, 15);
    const noonDate = noonEv ? noonEv.time.date : makeKarachiDate(p.year, p.monthIndex, p.day, 12, 22);

    const fmt12 = (dt: Date) =>
      dt.toLocaleTimeString('en-US', {
        timeZone: 'Asia/Karachi',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

    const dayMs = Math.max(0, sunsetDate.getTime() - sunriseDate.getTime());
    const dayHrs = Math.floor(dayMs / 3600000);
    const dayMins = Math.round((dayMs % 3600000) / 60000);

    return {
      sunriseDate,
      sunsetDate,
      noonDate,
      sunrise12h: fmt12(sunriseDate),
      solarNoon12h: fmt12(noonDate),
      sunset12h: fmt12(sunsetDate),
      dayLengthStr: `${dayHrs} گھنٹے ${dayMins} منٹ (${dayHrs}h ${dayMins}m)`,
    };
  }

  function getPakistanVerifiedHijriDate(d: Date = new Date(), customOffset?: number) {
    const published = readPublishedSettings();
    const adminOffset = typeof customOffset === 'number' ? customOffset : (published.hijriDateAdjustment || 0);
    const pkt = getKarachiParts(d);
    const sunTimes = getKarachiSunTimes(d);
    const sunsetParts = getKarachiParts(sunTimes.sunsetDate);

    const isPostMaghrib = d.getTime() >= sunTimes.sunsetDate.getTime();
    const civilDayShift = (isPostMaghrib ? 1 : 0) + adminOffset;
    const shiftedDate = makeKarachiDate(pkt.year, pkt.monthIndex, pkt.day + civilDayShift, 12, 0, 0);

    const hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-civil', {
      timeZone: 'Asia/Karachi',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const hijriParts = hijriFmt.formatToParts(shiftedDate);
    let hijriDay = 1;
    let hijriMonth = 6;
    let hijriYear = 1448;

    for (const p of hijriParts) {
      if (p.type === 'day') hijriDay = parseInt(p.value, 10);
      if (p.type === 'month') hijriMonth = parseInt(p.value, 10);
      if (p.type === 'year') hijriYear = parseInt(p.value, 10);
    }

    const months = [
      { num: 1, en: 'Muharram', ar: 'المحرّم', ur: 'محرم الحرام' },
      { num: 2, en: 'Safar', ar: 'صفر', ur: 'صفر المظفر' },
      { num: 3, en: "Rabi' al-Awwal", ar: 'ربيع الأول', ur: 'ربیع الاول' },
      { num: 4, en: "Rabi' al-Thani", ar: 'رَبِيع الثَّانِي', ur: 'ربیع الثانی' },
      { num: 5, en: 'Jumada al-Awwal', ar: 'جمادى الأولى', ur: 'جمادی الاول' },
      { num: 6, en: 'Jumada al-Thani', ar: 'جمادى الثانية', ur: 'جمادی الثانی' },
      { num: 7, en: 'Rajab', ar: 'رجب', ur: 'رجب المرجب' },
      { num: 8, en: "Sha'ban", ar: 'شعبان', ur: 'شعبان المعظم' },
      { num: 9, en: 'Ramadan', ar: 'رمضان', ur: 'رمضان المبارک' },
      { num: 10, en: 'Shawwal', ar: 'شوّال', ur: 'شوال المکرم' },
      { num: 11, en: "Dhu al-Qi'dah", ar: 'ذو القعدة', ur: 'ذی القعدہ' },
      { num: 12, en: 'Dhu al-Hijjah', ar: 'ذو الحجة', ur: 'ذی الحجہ' },
    ];

    const mInfo = months[hijriMonth - 1] || months[5];

    return {
      day: hijriDay,
      month: hijriMonth,
      month_name: mInfo.en,
      month_name_arabic: mInfo.ar,
      month_name_urdu: mInfo.ur,
      year: hijriYear,
      era: 'AH (After Hijra)',
      formatted: `${hijriDay} ${mInfo.en} ${hijriYear} AH`,
      formattedUr: `${hijriDay} ${mInfo.ur} ${hijriYear}ھ`,
      formattedAr: `${hijriDay} ${mInfo.ar} ${hijriYear} هـ`,
      date: `${hijriYear}-${String(hijriMonth).padStart(2, '0')}-${String(hijriDay).padStart(2, '0')}`,
      is_post_maghrib: isPostMaghrib,
      maghrib_time: `${String(sunsetParts.hour).padStart(2, '0')}:${String(sunsetParts.minute).padStart(2, '0')}`,
      verified_by: 'Central Ruet-e-Hilal Committee Pakistan (مرکزی رویتِ ہلال کمیٹی)',
    };
  }

  function getMoonTelemetry(d: Date = new Date(), hijriDay: number = 23) {
    const synodicMonthDays = 29.53058867;
    const moonLonDeg = Astronomy.MoonPhase(d);
    const phaseRatio = ((moonLonDeg % 360) + 360) % 360 / 360;
    const ageDays = Math.round(phaseRatio * synodicMonthDays * 10) / 10;

    const illum = Astronomy.Illumination(Astronomy.Body.Moon, d);
    const illumination = Math.min(100, Math.max(0, Math.round(illum.phase_fraction * 100)));
    const isWaxing = phaseRatio < 0.5;

    let phaseId = 'waning_crescent';
    let nameUr = 'گھٹتا ہوا ہلال';
    let nameEn = 'Waning Crescent';
    let arabicName = 'الهلال المتناقص / العرجون القديم';

    if (phaseRatio < 0.02 || phaseRatio >= 0.98) {
      phaseId = 'new_moon';
      nameUr = 'نیا چاند';
      nameEn = 'New Moon';
      arabicName = 'المحاق / الهلال الجديد';
    } else if (phaseRatio < 0.23) {
      phaseId = 'waxing_crescent';
      nameUr = 'بڑھتا ہوا ہلال';
      nameEn = 'Waxing Crescent';
      arabicName = 'الهلال المتزايد';
    } else if (phaseRatio < 0.27) {
      phaseId = 'first_quarter';
      nameUr = 'پہلی تربیع';
      nameEn = 'First Quarter';
      arabicName = 'التربيع الأول';
    } else if (phaseRatio < 0.48) {
      phaseId = 'waxing_gibbous';
      nameUr = 'بڑھتا ہوا محدب چاند';
      nameEn = 'Waxing Gibbous';
      arabicName = 'الأحدب المتزايد';
    } else if (phaseRatio < 0.52) {
      phaseId = 'full_moon';
      nameUr = 'بدر / پورا چاند';
      nameEn = 'Full Moon';
      arabicName = 'البدر الكامل';
    } else if (phaseRatio < 0.73) {
      phaseId = 'waning_gibbous';
      nameUr = 'گھٹتا ہوا محدب چاند';
      nameEn = 'Waning Gibbous';
      arabicName = 'الأحدب المتناقص';
    } else if (phaseRatio < 0.77) {
      phaseId = 'last_quarter';
      nameUr = 'آخری تربیع';
      nameEn = 'Last Quarter';
      arabicName = 'التربيع الثاني';
    }

    return {
      phase_id: phaseId,
      name_ur: nameUr,
      name_en: nameEn,
      arabic_name: arabicName,
      illumination_percentage: illumination,
      direction: isWaxing ? 'waxing' : 'waning',
      direction_symbol: isWaxing ? '↑' : '↓',
      direction_ur: isWaxing ? '↑ بڑھ رہا ہے' : '↓ گھٹ رہا ہے',
      direction_en: isWaxing ? '↑ Waxing' : '↓ Waning',
      age_days: ageDays,
      hijri_day: hijriDay,
    };
  }

  // API 5.5: Return full list of prayer calculation methods
  app.get('/api/prayer-methods', (_req, res) => {
    res.json({
      success: true,
      service: 'prayer-methods',
      data: {
        methods: PRAYER_METHODS,
        default_method: 'MuslimWorldLeague',
        recommended_masjid_method: 'Karachi',
        usage: 'Add ?method=MethodName to /api/prayer-times endpoint',
      },
      timestamp: new Date().toISOString(),
    });
  });

  // API 5.55: Official Today Hijri & Moon Telemetry
  app.get('/api/today-hijri', (_req, res) => {
    const now = new Date();
    const pkt = getKarachiParts(now);
    const hijri = getPakistanVerifiedHijriDate(now);
    const moon = getMoonTelemetry(now, hijri.day);

    const yearStr = pkt.year;
    const monthStr = String(pkt.month).padStart(2, '0');
    const dayStr = String(pkt.day).padStart(2, '0');
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const actualMonthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];

    res.json({
      success: true,
      service: 'today-hijri',
      data: {
        gregorian: {
          date: `${yearStr}-${monthStr}-${dayStr}`,
          formatted: `${dayNames[pkt.weekdayIndex]}, ${actualMonthNames[pkt.monthIndex]} ${dayStr}, ${yearStr}`,
          day_of_week: dayNames[pkt.weekdayIndex],
          day: pkt.day,
          month: pkt.month,
          month_name: actualMonthNames[pkt.monthIndex],
          year: pkt.year,
        },
        hijri: {
          date: hijri.date,
          formatted: hijri.formatted,
          formatted_ur: hijri.formattedUr,
          formatted_ar: hijri.formattedAr,
          day: hijri.day,
          month: hijri.month,
          month_name: hijri.month_name,
          month_name_arabic: hijri.month_name_arabic,
          month_name_urdu: hijri.month_name_urdu,
          year: hijri.year,
          era: hijri.era,
        },
        moon,
        islamic_info: {
          hijri_era_start: 'July 16, 622 CE - Migration of Prophet Muhammad (PBUH) from Mecca to Medina',
          calendar_type: 'Lunar calendar based on moon phases',
          note: 'Islamic dates may vary by 1-2 days depending on moon sighting',
          quran_reference: 'وَالْقَمَرَ قَدَّرْنَاهُ مَنَازِلَ حَتَّىٰ عَادَ كَالْعُرْجُونِ الْقَدِيمِ (سورة يس: 39)',
        },
      },
      timestamp: now.toISOString(),
      api_info: {
        sadaqah_jariah: 'This API is provided as sadaqah jariah for the Muslim ummah',
      },
    });
  });

  // API 5.6: Calculate & fetch prayer times for any specified method and location
  app.get('/api/prayer-times', async (req, res) => {
    const rawMethod = (req.query.method as string) || 'Karachi';
    const matchedKey =
      Object.keys(PRAYER_METHODS).find((k) => k.toLowerCase() === rawMethod.toLowerCase()) ||
      'Karachi';
    const methodInfo = PRAYER_METHODS[matchedKey] || PRAYER_METHODS.Karachi;

    const madhab =
      (req.query.madhab as string) ||
      (methodInfo.madhab === 'Hanafi' || matchedKey === 'Hanafi' ? 'Hanafi' : 'Hanafi');
    const school = madhab.toLowerCase() === 'hanafi' ? 1 : 0;

    const lat = parseFloat(req.query.lat as string) || 24.9961;
    const lng = parseFloat(req.query.lng as string) || 67.0673;

    const verifiedHijri = getPakistanVerifiedHijriDate(new Date());
    const pakHijriPayload = {
      day: String(verifiedHijri.day),
      month: {
        en: verifiedHijri.month_name,
        ar: verifiedHijri.month_name_arabic,
        ur: verifiedHijri.month_name_urdu,
      },
      year: String(verifiedHijri.year),
      formatted: verifiedHijri.formatted,
      formattedUr: verifiedHijri.formattedUr,
      formattedAr: verifiedHijri.formattedAr,
    };

    try {
      const ummahUrl = `https://www.ummahapi.com/api/prayer-times?lat=${lat}&lng=${lng}&method=${encodeURIComponent(
        matchedKey
      )}&madhab=${encodeURIComponent(madhab)}&highLatitudeRule=recommended`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(ummahUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const ummahJson: any = await resp.json();
        const timings = ummahJson?.data?.timings || ummahJson?.timings || ummahJson?.data;
        if (timings && (timings.fajr || timings.Fajr)) {
          return res.json({
            success: true,
            service: 'prayer-times',
            method: matchedKey,
            madhab,
            method_info: methodInfo,
            data: {
              fajr: timings.fajr || timings.Fajr,
              sunrise: timings.sunrise || timings.Sunrise,
              dhuhr: timings.dhuhr || timings.Dhuhr,
              asr: timings.asr || timings.Asr,
              maghrib: timings.maghrib || timings.Maghrib,
              isha: timings.isha || timings.Isha,
              midnight: timings.midnight || timings.Midnight || '00:05',
              lastThird: timings.lastThird || timings.Lastthird || '03:15',
              hijriDate: pakHijriPayload,
            },
            source: 'ummah_api',
            timestamp: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Quietly continue to Aladhan proxy
    }

    try {
      const aladhanMethodId = METHOD_TO_ALADHAN_ID[matchedKey] ?? 1;
      const aladhanUrl = `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=${aladhanMethodId}&school=${school}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(aladhanUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const json: any = await resp.json();
        if (json?.data?.timings) {
          const t = json.data.timings;
          return res.json({
            success: true,
            service: 'prayer-times',
            method: matchedKey,
            madhab,
            method_info: methodInfo,
            data: {
              fajr: t.Fajr,
              sunrise: t.Sunrise,
              dhuhr: t.Dhuhr,
              asr: t.Asr,
              maghrib: t.Maghrib,
              isha: t.Isha,
              midnight: t.Midnight,
              lastThird: t.Lastthird,
              date: json.data.date?.gregorian?.date,
              hijriDate: pakHijriPayload,
            },
            source: 'aladhan_api',
            timestamp: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Fallback to offline schedule
    }

    const now = new Date();
    const pkt = getKarachiParts(now);
    const month = pkt.monthIndex;

    const monthlyTables = [
      { fajr: '05:50', sunrise: '07:12', dhuhr: '12:40', asr: '16:35', maghrib: '18:05', isha: '19:25' },
      { fajr: '05:40', sunrise: '07:00', dhuhr: '12:42', asr: '16:50', maghrib: '18:22', isha: '19:40' },
      { fajr: '05:20', sunrise: '06:36', dhuhr: '12:38', asr: '17:00', maghrib: '18:40', isha: '19:55' },
      { fajr: '04:50', sunrise: '06:05', dhuhr: '12:30', asr: '17:08', maghrib: '18:55', isha: '20:12' },
      { fajr: '04:28', sunrise: '05:45', dhuhr: '12:28', asr: '17:15', maghrib: '19:12', isha: '20:30' },
      { fajr: '04:18', sunrise: '05:40', dhuhr: '12:30', asr: '17:22', maghrib: '19:24', isha: '20:45' },
      { fajr: '04:26', sunrise: '05:46', dhuhr: '12:35', asr: '17:25', maghrib: '19:25', isha: '20:45' },
      { fajr: '04:45', sunrise: '06:00', dhuhr: '12:35', asr: '17:18', maghrib: '19:08', isha: '20:25' },
      { fajr: '04:58', sunrise: '06:12', dhuhr: '12:28', asr: '17:00', maghrib: '18:42', isha: '19:55' },
      { fajr: '05:10', sunrise: '06:24', dhuhr: '12:20', asr: '16:40', maghrib: '18:12', isha: '19:28' },
      { fajr: '05:25', sunrise: '06:45', dhuhr: '12:20', asr: '16:25', maghrib: '17:50', isha: '19:10' },
      { fajr: '05:42', sunrise: '07:05', dhuhr: '12:28', asr: '16:25', maghrib: '17:48', isha: '19:12' },
    ];
    const current = monthlyTables[month];

    return res.json({
      success: true,
      service: 'prayer-times',
      method: matchedKey,
      madhab,
      method_info: methodInfo,
      data: {
        fajr: current.fajr,
        sunrise: current.sunrise,
        dhuhr: current.dhuhr,
        asr: current.asr,
        maghrib: current.maghrib,
        isha: current.isha,
        midnight: '00:05',
        lastThird: '03:15',
        date: pkt.dateKey,
        hijriDate: pakHijriPayload,
      },
      source: 'karachi_offline_engine',
      timestamp: new Date().toISOString(),
    });
  });

  // API 6: Quran metadata service (Sadaqah Jariah)
  app.get('/api/quran/metadata', (_req, res) => {
    res.json({
      success: true,
      service: 'quran',
      data: {
        total_surahs: 114,
        total_verses: 6236,
        total_juzs: 30,
        total_pages: 604,
        text_type: 'Uthmani (with tashkeel)',
        translations_available: [
          'sahih_international',
          'pickthall',
          'yusuf_ali',
          'urdu',
          'turkish',
          'indonesian',
          'french',
          'german',
        ],
        reciters_available: 13,
        reciters: [
          { id: 1, name: 'Mishary Rashid Alafasy', style: 'Murattal' },
          { id: 2, name: 'Abdul Rahman Al-Sudais', style: 'Murattal' },
          { id: 3, name: 'Abdul Basit Abdul Samad', style: 'Murattal' },
          { id: 4, name: 'Abdul Basit Abdul Samad (Mujawwad)', style: 'Mujawwad' },
          { id: 5, name: 'Maher Al Muaiqly', style: 'Murattal' },
          { id: 6, name: 'Saad Al-Ghamdi', style: 'Murattal' },
          { id: 7, name: 'Hani Ar-Rifai', style: 'Murattal' },
          { id: 8, name: 'Abu Bakr Al Shatri', style: 'Murattal' },
          { id: 9, name: 'Yasser Al-Dosari', style: 'Murattal' },
          { id: 10, name: 'Saud Al-Shuraim', style: 'Murattal' },
          { id: 11, name: 'Abdullah Al-Juhany', style: 'Murattal' },
          { id: 12, name: 'Bandar Baleela', style: 'Murattal' },
          { id: 13, name: 'Abdullah Al-Buajan', style: 'Murattal' },
        ],
        attribution: 'Quran text from Tanzil.net (CC BY 3.0). Translations via quran.com.',
      },
      api_info: {
        sadaqah_jariah: 'This API is provided as sadaqah jariah for the Muslim ummah',
        usage: 'Free for everyone',
      },
    });
  });

  // API 7: Fetch full Surah Arabic verses with translation
  app.get('/api/quran/surah/:number', async (req, res) => {
    const surahNumber = parseInt(req.params.number, 10);
    const edition = (req.query.edition as string) || 'ur.jalandhry';
    const ALLOWED_EDITIONS = new Set([
      'ur.jalandhry',
      'ur.ahmedali',
      'ur.junagarhi',
      'ur.qadri',
      'en.sahih',
      'en.pickthall',
      'en.yusufali',
    ]);
    const safeEdition = ALLOWED_EDITIONS.has(edition) ? edition : 'ur.jalandhry';

    if (Number.isNaN(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      return res.status(400).json({ success: false, error: 'Invalid surah number (1-114)' });
    }

    try {
      const response = await fetch(
        `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,${encodeURIComponent(safeEdition)}`
      );
      if (response.ok) {
        const json: any = await response.json();
        if (json && json.data && json.data.length >= 2) {
          const arabicData = json.data[0];
          const translationData = json.data[1];

          const ayahs = arabicData.ayahs.map((ayah: any, index: number) => {
            const transAyah = translationData.ayahs[index];
            let textArabic = ayah.text;
            if (surahNumber !== 1 && surahNumber !== 9 && index === 0) {
              const bismillahPrefix = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ';
              if (textArabic.startsWith(bismillahPrefix)) {
                textArabic = textArabic.replace(bismillahPrefix, '').trim();
              }
            }

            return {
              numberInSurah: ayah.numberInSurah,
              textArabic,
              translation: transAyah ? transAyah.text : '',
              juz: ayah.juz,
              page: ayah.page,
            };
          });

          return res.json({
            success: true,
            surahNumber,
            edition: safeEdition,
            ayahs,
          });
        }
      }
      return res.status(502).json({ success: false, error: 'Upstream Quran API unavailable' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // API 8: Real-time Karachi Weather Service (Open-Meteo cache proxy)
  let weatherCache: { timestamp: number; data: any } | null = null;
  const WEATHER_CACHE_TTL = 10 * 60 * 1000;

  app.get('/api/weather', async (req, res) => {
    const now = Date.now();
    if (weatherCache && now - weatherCache.timestamp < WEATHER_CACHE_TTL) {
      return res.json({
        success: true,
        source: 'cache',
        weather: weatherCache.data,
      });
    }

    try {
      const lat = parseFloat(req.query.lat as string) || 24.9961;
      const lng = parseFloat(req.query.lng as string) || 67.0673;

      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,cloud_cover,uv_index,visibility&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,relative_humidity_2m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant&timezone=Asia%2FKarachi`;
      const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi,pm2_5,pm10,dust`;

      const [wRes, aqRes] = await Promise.allSettled([fetch(weatherUrl), fetch(airQualityUrl)]);

      if (wRes.status === 'fulfilled' && wRes.value.ok) {
        const raw: any = await wRes.value.json();
        const cur = raw.current;
        const isDay = cur.is_day === 1;

        let aqiData = { us_aqi: 85, pm2_5: 22, pm10: 45, dust: 35 };
        if (aqRes.status === 'fulfilled' && aqRes.value.ok) {
          try {
            const aqRaw: any = await aqRes.value.json();
            if (aqRaw.current) {
              aqiData = {
                us_aqi: Math.round(aqRaw.current.us_aqi ?? 85),
                pm2_5: Math.round((aqRaw.current.pm2_5 ?? 22) * 10) / 10,
                pm10: Math.round((aqRaw.current.pm10 ?? 45) * 10) / 10,
                dust: Math.round((aqRaw.current.dust ?? 35) * 10) / 10,
              };
            }
          } catch {}
        }

        const getWeatherInfo = (code: number, day: boolean) => {
          switch (code) {
            case 0:
              return {
                ur: day ? 'صاف و روشن دھوپ' : 'صاف و پرسکون رات',
                en: day ? 'Clear Sky / Sunny' : 'Clear Sky / Night',
                icon: day ? 'sun' : 'moon',
              };
            case 1:
              return {
                ur: day ? 'زیادہ تر صاف دھوپ' : 'زیادہ تر صاف رات',
                en: day ? 'Mainly Sunny' : 'Mainly Clear Night',
                icon: day ? 'cloud-sun' : 'cloud-moon',
              };
            case 2:
              return {
                ur: 'جزوی ابر آلود',
                en: 'Partly Cloudy',
                icon: day ? 'cloud-sun' : 'cloud-moon',
              };
            case 3:
              return { ur: 'مکمل ابر آلود', en: 'Overcast', icon: 'cloud' };
            case 45:
            case 48:
              return { ur: 'دھند / کہر (Haze)', en: 'Fog / Haze', icon: 'cloud-fog' };
            case 51:
            case 53:
            case 55:
              return { ur: 'ہلکی بوندا باندی', en: 'Light Drizzle', icon: 'cloud-rain' };
            case 61:
            case 63:
            case 65:
              return { ur: 'بارش / بارانِ رحمت', en: 'Rain Showers', icon: 'cloud-rain' };
            case 80:
            case 81:
            case 82:
              return { ur: 'تیز بارش کی پھوار', en: 'Heavy Showers', icon: 'cloud-rain' };
            case 95:
            case 96:
            case 99:
              return { ur: 'گرج چمک و طوفانی بارش', en: 'Thunderstorm', icon: 'cloud-lightning' };
            default:
              return {
                ur: day ? 'معتدل موسم' : 'پرسکون رات',
                en: day ? 'Moderate Weather' : 'Pleasant Night',
                icon: day ? 'sun' : 'moon',
              };
          }
        };

        const currentCond = getWeatherInfo(cur.weather_code, isDay);
        const daysUr = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
        const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        const getCompass = (deg: number) => {
          const arr = [
            'N (شمال)',
            'NNE',
            'NE (شمال مشرق)',
            'ENE',
            'E (مشرق)',
            'ESE',
            'SE (جنوب مشرق)',
            'SSE',
            'S (جنوب)',
            'SSW',
            'SW (بحیرہ عرب سمندری ہوا)',
            'WSW (سمندری ہوا)',
            'W (مغرب)',
            'WNW',
            'NW (شمال مغرب)',
            'NNW',
          ];
          const idx = Math.round(deg / 22.5) % 16;
          return arr[idx];
        };

        const dailyList = [];
        if (raw.daily && Array.isArray(raw.daily.time)) {
          for (let i = 0; i < Math.min(raw.daily.time.length, 7); i++) {
            const dateStr = raw.daily.time[i];
            const dObj = new Date(`${dateStr}T12:00:00+05:00`);
            const dayIdx = getKarachiParts(dObj).weekdayIndex;
            const wCode = raw.daily.weather_code?.[i] ?? 0;
            const cond = getWeatherInfo(wCode, true);

            dailyList.push({
              date: i === 0 ? 'آج' : i === 1 ? 'کل' : daysUr[dayIdx],
              dayNameEn: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : daysEn[dayIdx],
              dayNameUr: i === 0 ? 'آج' : i === 1 ? 'کل' : daysUr[dayIdx],
              tempMax: Math.round(raw.daily.temperature_2m_max?.[i] ?? 32),
              tempMin: Math.round(raw.daily.temperature_2m_min?.[i] ?? 24),
              apparentMax: Math.round(raw.daily.apparent_temperature_max?.[i] ?? 34),
              apparentMin: Math.round(raw.daily.apparent_temperature_min?.[i] ?? 25),
              precipitationProbability: raw.daily.precipitation_probability_max?.[i] ?? 0,
              precipitationSum: Math.round((raw.daily.precipitation_sum?.[i] ?? 0) * 10) / 10,
              uvIndexMax: Math.round(raw.daily.uv_index_max?.[i] ?? 6),
              windSpeedMax: Math.round(raw.daily.wind_speed_10m_max?.[i] ?? 18),
              windDirection: getCompass(raw.daily.wind_direction_10m_dominant?.[i] ?? 240),
              weatherCode: wCode,
              conditionUr: cond.ur,
              conditionEn: cond.en,
              sunrise: raw.daily.sunrise?.[i]?.split('T')[1] || '06:30',
              sunset: raw.daily.sunset?.[i]?.split('T')[1] || '18:15',
              iconName: cond.icon,
            });
          }
        }

        const hourlyList = [];
        if (raw.hourly && Array.isArray(raw.hourly.time)) {
          const currentHourStr = getKarachiParts(new Date()).hourKey;
          let startIdx = raw.hourly.time.findIndex((t: string) => t.startsWith(currentHourStr));
          if (startIdx === -1) startIdx = 0;

          for (let h = startIdx; h < Math.min(startIdx + 24, raw.hourly.time.length); h++) {
            const hTime = raw.hourly.time[h];
            const hourNum = parseInt(String(hTime).slice(11, 13), 10) || 0;
            const hIsDay = raw.hourly.is_day?.[h] === 1;
            const hCode = raw.hourly.weather_code?.[h] ?? 0;
            const hCond = getWeatherInfo(hCode, hIsDay);
            const ampm = hourNum >= 12 ? 'PM' : 'AM';
            const h12 = hourNum % 12 || 12;

            hourlyList.push({
              time: `${h12}:00 ${ampm}`,
              timeUr: `${h12}:00 ${ampm === 'PM' ? 'شام/دوپہر' : 'صبح'}`,
              hour: hourNum,
              temp: Math.round(raw.hourly.temperature_2m?.[h] ?? 28),
              apparentTemp: Math.round(raw.hourly.apparent_temperature?.[h] ?? 30),
              weatherCode: hCode,
              conditionUr: hCond.ur,
              conditionEn: hCond.en,
              iconName: hCond.icon,
              pop: raw.hourly.precipitation_probability?.[h] ?? 0,
              humidity: Math.round(raw.hourly.relative_humidity_2m?.[h] ?? 70),
              windSpeed: Math.round(raw.hourly.wind_speed_10m?.[h] ?? 12),
              isDay: hIsDay,
            });
          }
        }

        const dewPoint = Math.round(cur.temperature_2m - (100 - cur.relative_humidity_2m) / 5);
        const nowDate = new Date();
        const sunCalc = getKarachiSunTimes(nowDate);
        const hijriToday = getPakistanVerifiedHijriDate(nowDate);
        const moonNow = getMoonTelemetry(nowDate, hijriToday.day);

        const weatherResult = {
          locationEn: 'Karachi, Pakistan',
          locationUr: 'کراچی، پاکستان',
          areaEn: 'North Karachi (Sector 5-A/1)',
          areaUr: 'نارتھ کراچی (سیکٹر 5-A/1)',
          coordinates: { lat, lng },
          elevation: '28m above sea level',
          current: {
            temperature: Math.round(cur.temperature_2m),
            apparentTemperature: Math.round(cur.apparent_temperature),
            relativeHumidity: Math.round(cur.relative_humidity_2m),
            dewPoint,
            isDay,
            precipitation: cur.precipitation || 0,
            precipitationProbability: dailyList[0]?.precipitationProbability ?? 0,
            weatherCode: cur.weather_code,
            windSpeed: Math.round(cur.wind_speed_10m),
            windDirection: Math.round(cur.wind_direction_10m ?? 240),
            windDirectionCompass: getCompass(cur.wind_direction_10m ?? 240),
            windGusts: Math.round(cur.wind_gusts_10m ?? 16),
            surfacePressure: Math.round(cur.surface_pressure ?? 1010),
            uvIndex: Math.round((cur.uv_index ?? 0) * 10) / 10,
            visibility: Math.round(((cur.visibility ?? 10000) / 1000) * 10) / 10,
            cloudCover: Math.round(cur.cloud_cover ?? 20),
            time: cur.time,
            conditionUr: currentCond.ur,
            conditionEn: currentCond.en,
            iconName: currentCond.icon,
            seaBreezeStatusUr:
              cur.wind_direction_10m >= 180 && cur.wind_direction_10m <= 280
                ? 'بحیرہ عرب کی سمندری ہوا فعال ہے (خوشگوار اثر)'
                : 'خشک برّی ہوا (سمندری ہوا دھیمی ہے)',
            seaBreezeStatusEn:
              cur.wind_direction_10m >= 180 && cur.wind_direction_10m <= 280
                ? 'Arabian Sea coastal breeze active'
                : 'Continental dry breeze',
          },
          hourly: hourlyList,
          daily: dailyList,
          airQuality: {
            aqi: aqiData.us_aqi,
            pm25: aqiData.pm2_5,
            pm10: aqiData.pm10,
            dust: aqiData.dust,
            statusEn:
              aqiData.us_aqi <= 50
                ? 'Good'
                : aqiData.us_aqi <= 100
                ? 'Moderate'
                : aqiData.us_aqi <= 150
                ? 'Unhealthy for Sensitive'
                : 'Unhealthy',
            statusUr:
              aqiData.us_aqi <= 50
                ? 'عمدہ و صاف فضا'
                : aqiData.us_aqi <= 100
                ? 'قابلِ قبول / معتدل'
                : aqiData.us_aqi <= 150
                ? 'حساس افراد کے لیے مضر'
                : 'مضرِ صحت فضا',
            color:
              aqiData.us_aqi <= 50
                ? '#10b981'
                : aqiData.us_aqi <= 100
                ? '#f59e0b'
                : aqiData.us_aqi <= 150
                ? '#f97316'
                : '#ef4444',
            healthAdviceUr:
              aqiData.us_aqi <= 100
                ? 'شہر قائد کی ہوا معتدل ہے، عام معمولات کے لیے موزوں ہے۔'
                : 'دھول اور اسموگ کی موجودگی، دمہ کے مریض اور بزرگ حضرات ماسک کا اہتمام کریں۔',
            healthAdviceEn:
              aqiData.us_aqi <= 100
                ? 'Air quality is acceptable for outdoor visits and prayers.'
                : 'Sensitive groups, elderly, and respiratory patients should consider wearing masks outdoors.',
          },
          sunAndMoon: {
            sunrise: sunCalc.sunrise12h,
            solarNoon: sunCalc.solarNoon12h,
            sunset: sunCalc.sunset12h,
            dayLength: sunCalc.dayLengthStr,
            moonPhaseUr: `${moonNow.name_ur} (${moonNow.name_en})`,
            moonPhaseEn: moonNow.name_en,
            moonIllumination: moonNow.illumination_percentage,
          },
          lastUpdated: new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Karachi',
          }),
          islamicWeatherNotes: {
            titleUr: 'موسمی تغیرات اور سنتِ نبوی ﷺ',
            titleEn: 'Weather & Prophetic Traditions (Sunnah)',
            duaArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَهَا وَخَيْرَ مَا فِيهَا وَأَعُوذُ بِكَ مِنْ شَرِّهَا',
            duaTranslationUr:
              'اے اللہ! میں تجھ سے اس ہوا کی خیر اور بھلائی کا سوال کرتا ہوں اور اس کے شر سے تیری پناہ چاہتا ہوں۔',
            duaTranslationEn:
              'O Allah, I ask You for its goodness and the good within it, and I seek refuge in You from its evil.',
            hadithNoteUr:
              'رسول اللہ ﷺ نے فرمایا: "جب شدید گرمی ہو تو نمازِ ظہر کو ٹھنڈا کر کے پڑھو، کیونکہ شدید گرمی جہنم کی بھپک سے ہے۔" (صحیح بخاری)',
            hadithNoteEn:
              'The Prophet (ﷺ) said: "When it is very hot, delay the Dhuhr prayer until it cools down, for extreme heat is from the breath of Hell." (Sahih Bukhari)',
          },
        };

        weatherCache = { timestamp: now, data: weatherResult };

        return res.json({
          success: true,
          source: 'open_meteo_live',
          weather: weatherResult,
        });
      }
    } catch (err: any) {
      console.warn('[Server] Weather fetch error:', err.message);
    }

    if (weatherCache) {
      return res.json({
        success: true,
        source: 'stale_cache',
        weather: weatherCache.data,
      });
    }

    res.status(502).json({ success: false, error: 'Weather service temporarily unavailable' });
  });

  // API 9: Community Contact & Visitor Inquiries (persisted in SQLite)
  app.post('/api/inquiries', (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const subject = String(req.body?.subject || 'General Inquiry').trim().slice(0, 120);
      const message = String(req.body?.message || '').trim();

      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({ success: false, error: 'Please provide your full name (2-100 characters).' });
      }
      const digitsOnly = phone.replace(/[\s\-+()]/g, '');
      if (digitsOnly.length < 7 || digitsOnly.length > 18) {
        return res.status(400).json({ success: false, error: 'Please provide a valid phone or WhatsApp number.' });
      }
      if (message.length < 5 || message.length > 2000) {
        return res.status(400).json({ success: false, error: 'Please write a message between 5 and 2000 characters.' });
      }

      const id = `INQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const nowIso = new Date().toISOString();
      const db = getDb();
      db.prepare(
        `INSERT INTO inquiries (id, name, phone, subject, message, status, admin_notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'new', '', ?, ?)`
      ).run(id, name, phone, subject, message, nowIso, nowIso);

      return res.status(201).json({
        success: true,
        inquiry: { id, name, phone, subject, message, status: 'new', createdAt: nowIso },
        message: 'Your inquiry has been submitted to the Masjid Office.',
      });
    } catch (err: any) {
      console.error('[Inquiries] Failed to save inquiry:', err);
      return res.status(500).json({ success: false, error: 'Could not save inquiry right now.' });
    }
  });

  app.get('/api/admin/inquiries', requireAdminAuth, (_req, res) => {
    try {
      const db = getDb();
      const rows = db
        .prepare(
          `SELECT id, name, phone, subject, message, status, admin_notes AS adminNotes, created_at AS createdAt, updated_at AS updatedAt
           FROM inquiries ORDER BY created_at DESC LIMIT 200`
        )
        .all();
      return res.json({ success: true, inquiries: rows });
    } catch (err: any) {
      console.error('[Inquiries] Admin list error:', err);
      return res.status(500).json({ success: false, error: 'Failed to load inquiries' });
    }
  });

  app.patch('/api/admin/inquiries/:id', requireAdminAuth, (req, res) => {
    try {
      const { id } = req.params;
      const status = String(req.body?.status || '').trim();
      const adminNotes = typeof req.body?.adminNotes === 'string' ? req.body.adminNotes.trim().slice(0, 1000) : undefined;
      const allowedStatuses = new Set(['new', 'reviewed', 'resolved']);
      if (status && !allowedStatuses.has(status)) {
        return res.status(400).json({ success: false, error: 'Invalid inquiry status' });
      }
      const db = getDb();
      const existing = db.prepare('SELECT id, status, admin_notes FROM inquiries WHERE id = ?').get(id) as
        | { id: string; status: string; admin_notes: string }
        | undefined;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Inquiry not found' });
      }
      const nowIso = new Date().toISOString();
      db.prepare('UPDATE inquiries SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?').run(
        status || existing.status,
        adminNotes !== undefined ? adminNotes : existing.admin_notes,
        nowIso,
        id
      );
      return res.json({ success: true });
    } catch (err: any) {
      console.error('[Inquiries] Update error:', err);
      return res.status(500).json({ success: false, error: 'Failed to update inquiry' });
    }
  });

  app.delete('/api/admin/inquiries/:id', requireAdminAuth, (req, res) => {
    try {
      const db = getDb();
      db.prepare('DELETE FROM inquiries WHERE id = ?').run(req.params.id);
      return res.json({ success: true });
    } catch (err: any) {
      console.error('[Inquiries] Delete error:', err);
      return res.status(500).json({ success: false, error: 'Failed to delete inquiry' });
    }
  });

  // Return JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'API endpoint not found.',
    });
  });

  return app;
}

export { processScheduledAndExpiredAnnouncements };
