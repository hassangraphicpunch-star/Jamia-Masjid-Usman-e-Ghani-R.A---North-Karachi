import {
  PrayerTimeItem,
  PrayerTimesApiResponse,
  AdminPrayerSettings,
  JamaatTimes,
  DarseQuranProgram,
  MosqueMediaSettings,
  MosqueVideoItem,
  IqamahCountdownState,
  PrayerCalculationMethod,
  PrayerRestrictionStatus,
  AllRestrictionsState,
} from '../types';
import {
  PRAYER_CALCULATION_METHODS,
  DEFAULT_PRAYER_METHOD,
  MethodDetails,
} from '../data/prayerMethodsData';
import {
  DEFAULT_DONATION_OFFICE_INFO,
  DEFAULT_MADRASAH_INFO,
  DEFAULT_UPCOMING_EVENTS,
} from '../data/mockData';
import { getAccurateHijriDate } from './astronomyService';
import { getKarachiParts, makeKarachiDate } from '../utils/karachiTime';

export { PRAYER_CALCULATION_METHODS, DEFAULT_PRAYER_METHOD };
export type { MethodDetails, PrayerCalculationMethod };

export function sanitizeLocalImageUrl(url: string | undefined, fallback: string): string {
  if (!url || !url.trim()) return fallback;
  if (url.includes('unsplash.com') || url.includes('picsum.photos') || url.includes('placeholder.com')) {
    return fallback;
  }
  return url;
}

// Official Coordinates & Qibla Calculation for Jamia Masjid Usman-e-Ghani, Sector 5-A/1, North Karachi, Pakistan
export const MOSQUE_COORDINATES = {
  lat: '24°59′46″N',
  lng: '67°04′02″E',
  latDecimal: 24.9961,
  lngDecimal: 67.0673,
  address: 'ST-11, Sector 5-A/1, North Karachi, Karachi, Sindh, Pakistan',
  locationName: 'North Karachi (Sector 5-A/1)',
  qiblaBearing: 267.49, // Degrees from True North (Geographic North)
  compassBearing: 'W',
  distanceKm: 2807.34,
  distanceMiles: 1744.4,
  kaabaCoordinates: {
    latitude: 21.4225,
    longitude: 39.8262,
    latStr: '21°25′21″N',
    lngStr: '39°49′34″E',
  },
  bearingNote:
    'Bearing is calculated as true north (geographic north), not magnetic north. Compass apps may show a different angle due to magnetic declination in your area.',
  mapsUrl:
    'https://www.google.com/maps/place/Usman+Ghani+(R.A)+Masjid,+5-A%2F1,+North+Karachi/@25.0048211,67.0574599,18z/data=!4m6!3m5!1s0x3eb3410e0faa7583:0x323fbf6c080bb622!8m2!3d25.0048211!4d67.0574599!16s%2Fg%2F11cspzpxww',
};

// Curated high-resolution Islamic & Mosque photos library for admin to pick from
export const CURATED_IMAGE_PRESETS = [
  {
    id: 'img-usman-ghani-gate',
    title: 'Jamia Masjid Usman-e-Ghani Main Gate (جامع مسجد عثمانِ غنی - مرکزی سرخ محراب)',
    category: 'mosque',
    url: '/images/masjid_gate.jpg',
  },
  {
    id: 'img-usman-ghani-interior',
    title: 'Jamia Masjid Usman-e-Ghani Interior (جامع مسجد عثمانِ غنی - محراب و ہال)',
    category: 'mosque',
    url: '/images/usman_ghani_masjid_interior.jpg',
  },
  {
    id: 'img-usman-ghani-logo',
    title: 'Official Mosque Emblem & Seal (جامع مسجد عثمان غنی باضابطہ مونوگرام)',
    category: 'mosque',
    url: '/images/masjid_logo.jpg',
  },
  {
    id: 'img-hero-sanctuary',
    title: 'Twilight Prayer Sanctuary (جامع مسجد مرکزی ہال شام کا منظر)',
    category: 'mosque',
    url: '/images/hero_masjid_sanctuary.jpg',
  },
  {
    id: 'img-quran-1',
    title: 'Holy Quran Manuscript on Rehal (درسِ قرآن و تفسیر)',
    category: 'quran',
    url: '/images/dars_quran_manuscript.jpg',
  },
  {
    id: 'img-madrasah-1',
    title: 'Dar-ul-Quran & Islamic Library (دارالقرآن و اسلامی کتب خانہ)',
    category: 'education',
    url: '/images/madrasah_darul_quran.jpg',
  },
  {
    id: 'img-jumma-minbar',
    title: 'Teakwood Minbar & Mihrab (منبر و محراب خطبہ جمعہ)',
    category: 'mosque',
    url: '/images/jumma_minbar_bayan.jpg',
  },
  {
    id: 'img-ramadan-hilal',
    title: 'Crescent Moon & Mosque Domes (ہلالِ رمضان و مینار)',
    category: 'mosque',
    url: '/images/ramadan_hilal_lantern.jpg',
  },
];

// Curated Mosque & Islamic Videos Library
export const CURATED_VIDEO_PRESETS: MosqueVideoItem[] = [
  {
    id: 'vid-juma-1',
    titleEn: 'Friday Juma Bayan & Khutbah - Importance of Quran & Sunnah',
    titleUr: 'جمعۃ المبارک کا روح پرور بیان و خطبہ - اہمیت قرآن و سنت',
    speakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
    speakerUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
    category: 'juma',
    videoUrl: 'https://www.youtube.com/watch?v=f-B3iCjHqf4',
    thumbnailUrl: '/images/jumma_minbar_bayan.jpg',
    duration: '42:15',
    date: 'Every Friday',
    isLive: false,
    descriptionEn: 'Weekly Friday spiritual lecture before Juma prayer in Jamia Masjid Usman-e-Ghani main hall.',
    descriptionUr: 'جامع مسجد عثمانِ غنی میں نمازِ جمعہ سے قبل خطیبِ مسجد حضرت مولانا یونس منصوری کا خصوصی تفسیری خطاب۔',
  },
  {
    id: 'vid-dars-1',
    titleEn: 'Daily Morning Dars-e-Tafseer - Surah Al-Baqarah',
    titleUr: 'روزانہ درسِ قرآن و تفسیر - سورۃ البقرہ رکوع 1 تا 3',
    speakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
    speakerUr: 'حضرت مولانا یونس منصوری صاحب',
    category: 'dars',
    videoUrl: 'https://www.youtube.com/watch?v=eY0iCjZ7qK0',
    thumbnailUrl: '/images/dars_quran_manuscript.jpg',
    duration: '24:30',
    date: 'Daily Series',
    isLive: false,
    descriptionEn: 'Daily verse-by-verse translation and commentary after Fajr prayer.',
    descriptionUr: 'بعد نمازِ فجر روزانہ آسان فہم قرآن و مسنون دعاؤں کی تشریح۔',
  },
  {
    id: 'vid-tilawat-1',
    titleEn: 'Soulful Holy Quran Tilawat with Urdu Translation (Surah Ar-Rahman)',
    titleUr: 'تلاوتِ کلام پاک مع آسان اردو ترجمہ (سورۃ الرحمٰن)',
    speakerEn: 'Qari Muhammad Bilal (Imam & Qari)',
    speakerUr: 'قاری محمد بلال صاحب (امام و قاری جامع مسجد)',
    category: 'tilawat',
    videoUrl: 'https://www.youtube.com/watch?v=fXv3qG6KqK8',
    thumbnailUrl: '/images/madrasah_darul_quran.jpg',
    duration: '18:50',
    date: 'Quran Series',
    isLive: false,
    descriptionEn: 'Heart-touching Quranic recitation with Urdu translation subtitles.',
    descriptionUr: 'خوش الحان قاری کی پرتاثیر تلاوت مع اردو ترجمہ۔',
  },
  {
    id: 'vid-live-1',
    titleEn: 'Live Makkah / Madinah Holy Haramain Broadcast',
    titleUr: 'براہِ راست لائیو نشریات حرمین شریفین مکہ مکرمہ و مدینہ منورہ',
    speakerEn: 'Haramain Live Broadcast Feed',
    speakerUr: 'لائیو نشریات بیت اللہ و روضۂ رسول ﷺ',
    category: 'live',
    videoUrl: 'https://www.youtube.com/watch?v=5_aGvxrY9-Y',
    thumbnailUrl: '/images/hero_masjid_sanctuary.jpg',
    duration: '24/7 Live',
    date: 'Live Feed',
    isLive: true,
    descriptionEn: 'Official 24/7 High-Definition live stream from Makkah Al-Mukarramah.',
    descriptionUr: 'حرمین شریفین کی 24 گھنٹے ہائی ڈیفینیشن لائیو نشریات۔',
  },
  {
    id: 'vid-tour-1',
    titleEn: 'Jamia Masjid Usman-e-Ghani Architecture & Facilities Overview',
    titleUr: 'جامع مسجد عثمانِ غنی کا تعارف، تعمیراتی محراب و خدمات',
    speakerEn: 'Mosque Administration Committee',
    speakerUr: 'انتظامیہ کمیٹی جامع مسجد عثمانِ غنی',
    category: 'tour',
    videoUrl: 'https://www.youtube.com/watch?v=0k2G6s7mQ9w',
    thumbnailUrl: '/images/masjid_gate.jpg',
    duration: '08:45',
    date: 'Mosque Profile',
    isLive: false,
    descriptionEn: 'A short documentary showing the red-brick arched entrance, 10 KV solar system, and Islamic library.',
    descriptionUr: 'جامع مسجد کے سرخ محرابی بابِ داخلہ، 10 کے وی سولر سسٹم اور اسلامی کتب خانہ کا تصویری احوال۔',
  },
];

// Helper to convert any YouTube, Vimeo, or Direct Video URL to clean embeddable link
export function getEmbedVideoUrl(url: string): { embedUrl: string; isDirectVideo: boolean; videoId?: string } {
  if (!url) return { embedUrl: '', isDirectVideo: false };
  const trimmed = url.trim();

  // Check if direct mp4/webm video
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed)) {
    return { embedUrl: trimmed, isDirectVideo: true };
  }

  // YouTube watch / share / shorts / live URL matching
  // Matches: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/embed/ID, youtube.com/shorts/ID, youtube.com/live/ID
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1];
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1&enablejsapi=1`,
      isDirectVideo: false,
      videoId,
    };
  }

  // Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?([0-9]+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      isDirectVideo: false,
    };
  }

  return { embedUrl: trimmed, isDirectVideo: false };
}

export const DEFAULT_DARS_PROGRAMS: DarseQuranProgram[] = [
  {
    id: 'dars-1',
    titleEn: 'Daily Morning Dars-e-Quran & Tafseer',
    titleUr: 'روزانہ بعد نمازِ فجر درسِ قرآن و تفسیر',
    speakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
    speakerUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
    timingEn: 'Daily immediately after Fajr prayer (15-20 mins)',
    timingUr: 'روزانہ بعد نمازِ فجر (15 تا 20 منٹ)',
    frequencyEn: 'Daily (Monday to Sunday)',
    frequencyUr: 'روزانہ پابندی کے ساتھ',
    topicEn: 'Tafseer of Surah Al-Baqarah, Ayat-by-Ayat translation, and Daily Masnoon Duas',
    topicUr: 'تفسیر سورۃ البقرہ، آسان ترجمہ و فہم قرآن مع روزمرہ کی مسنون دعائیں و ضروری مسائل',
    locationEn: 'Main Prayer Hall (Ground Floor)',
    locationUr: 'مرکزی نماز ہال (گراؤنڈ فلور)',
    imageUrl: '/images/dars_quran_manuscript.jpg',
    active: true,
    notesEn: 'Open for all brothers. Recordings available on request.',
    notesUr: 'تمام اہل علاقہ و نمازیوں کے لیے عام شرکت کی دعوت ہے۔',
  },
  {
    id: 'dars-2',
    titleEn: 'Weekly Dars-e-Hadith & Islahi Majlis',
    titleUr: 'ہفتہ وار درسِ حدیث و اصلاحی مجلس',
    speakerEn: 'Maulana Hidayatullah (Imam Jamia Masjid)',
    speakerUr: 'حضرت مولانا ہدایت اللہ صاحب (امام جامع مسجد)',
    timingEn: 'Every Sunday between Maghrib & Isha',
    timingUr: 'ہر اتوار بعد نمازِ مغرب تا اذانِ عشاء',
    frequencyEn: 'Weekly (Every Sunday)',
    frequencyUr: 'ہفتہ وار (ہر اتوار بعد مغرب)',
    topicEn: 'Selected Ahadith from Riyad-us-Saliheen on Akhlaq, Family, and Huqooq-ul-Ibad',
    topicUr: 'منتخب احادیث نبویہ (ریاض الصالحین) اخلاق، حلال روزی اور حقوق العباد کی اہمیت',
    locationEn: 'Main Prayer Hall',
    locationUr: 'مرکزی نماز ہال',
    imageUrl: '/images/madrasah_darul_quran.jpg',
    active: true,
    notesEn: 'Family and youth are especially encouraged to attend.',
    notesUr: 'نوجوانوں اور بزرگوں کے لیے خصوصی اصلاحی و فکری نشست۔',
  },
  {
    id: 'dars-3',
    titleEn: 'Friday Khutbah & Pre-Juma Spiritual Discourse',
    titleUr: 'خطبہ جمعۃ المبارک و خصوصی تفسیری خطاب',
    speakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
    speakerUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
    timingEn: 'Every Friday: Bayan 01:10 PM | Jamaat 01:50 PM',
    timingUr: 'ہر جمعۃ المبارک: بیان 01:10 دوپہر | جماعت 01:50',
    frequencyEn: 'Weekly (Friday)',
    frequencyUr: 'ہفتہ وار (جمعۃ المبارک)',
    topicEn: 'Guidance from Quran & Sunnah on contemporary societal challenges and spirituality',
    topicUr: 'معاشرتی مسائل، اسلامی تعلیمات اور ایمانی زندگی پر جامع و مدلل بیان',
    locationEn: 'All Mosque Halls & Courtyard',
    locationUr: 'تمام ہالز و صحنِ مسجد',
    imageUrl: '/images/jumma_minbar_bayan.jpg',
    active: true,
    notesEn: 'Live audio system across all floors and overflow galleries.',
    notesUr: 'مسجد کے تمام فلورز پر ڈیجیٹل آڈیو سسٹم کے ذریعے واضح آواز کا انتظام۔',
  },
];

export const DEFAULT_MEDIA_SETTINGS: MosqueMediaSettings = {
  heroBannerImage: '/images/hero_masjid_sanctuary.jpg',
  darsPosterImage: '/images/dars_quran_manuscript.jpg',
  darulQuranImage: '/images/madrasah_darul_quran.jpg',
  // Video defaults
  featuredVideoUrl: 'https://www.youtube.com/watch?v=f-B3iCjHqf4',
  featuredVideoTitleEn: 'Friday Juma Bayan & Khutbah - Live & Recorded Bayanat',
  featuredVideoTitleUr: 'جمعۃ المبارک کا روح پرور خطاب و خطبہ - جامع مسجد عثمانِ غنی',
  featuredVideoSpeakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
  featuredVideoSpeakerUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
  featuredVideoDescriptionEn: 'Weekly spiritual sermon and Quranic guidance delivered at Jamia Masjid Usman-e-Ghani North Karachi.',
  featuredVideoDescriptionUr: 'جامع مسجد عثمانِ غنی نارتھ کراچی میں ہر جمعۃ المبارک کو پیش کیا جانے والا ایمان افروز تفسیری بیان۔',
  featuredVideoCategory: 'juma',
  isLiveStream: false,
  showVideoSection: true,
  videoList: CURATED_VIDEO_PRESETS,
};

export const DEFAULT_ADMIN_SETTINGS: AdminPrayerSettings = {
  fajrJamaat: '06:40 AM',
  dhuhrJamaat: '01:30 PM',
  asrJamaat: '04:45 PM',
  maghribJamaat: '+5 mins after Azan',
  ishaJamaat: '07:45 PM',
  hijriDateAdjustment: 0,
  // Jumma Timing Settings
  jummaAzan: '12:50 PM',
  jummaAzan2: '01:40 PM',
  jummaBayan: '01:10 PM',
  jummaKhutbah: '01:45 PM',
  jummaJamaat: '01:50 PM',
  jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
  jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
  ishraqTime: '+12 mins after Tuloo',
  // Chasht (Salat al-Duha) & Zawal (Makruh) Times
  chashtTime: '08:45 AM - 11:30 AM',
  zawalTime: '', // Automatically changes daily based on astronomical solar noon
  // Ramadan Timing and Demo Settings (Displayed only in Ramadan or Demo Mode)
  ramadanDemoMode: false,
  ramadanSehriTime: '05:00 AM',
  ramadanIftarTime: '06:45 PM',
  ramadanRozaNo: 1,
  ramadanSirenSound: true,
  ramadanCountdownEnabled: true,
  ramadanExpectedDate: '2027-02-08',
  ramadanModeEnabled: false,
  ramadanMoonSightingStatus: 'not_confirmed',
  ramadanWelcomeEnabled: true,
  ramadanDuaAudioUrl: '/audio/ramadan-dua.mp3',
  ramadanDuaAudioName: 'Abdul Rahman Al-Sudais — Ramadan Dua',
  ramadanExperienceId: 'ramadan-1448-default',
  whatsappNumber: '03233469424',
  showAlertBanner: false,
  alertBannerEn: '',
  alertBannerUr: '',
  darsPrograms: DEFAULT_DARS_PROGRAMS,
  mediaSettings: DEFAULT_MEDIA_SETTINGS,
  upcomingEvents: DEFAULT_UPCOMING_EVENTS,
  madrasahInfo: DEFAULT_MADRASAH_INFO,
  donationInfo: DEFAULT_DONATION_OFFICE_INFO,
  defaultAzanVoice: 'makkah',
  autoPlayAzan: true,
  azanVolume: 0.85,
  iqamahAlertSound: true,
};

// UmmahAPI endpoint provided in the prompt
export const UMMAH_API_URL =
  'https://www.ummahapi.com/api/prayer-times?lat=24%C2%B051%E2%80%B236%E2%80%B3N%20&lng=67%C2%B00%E2%80%B236%E2%80%B3E&method=Karachi&madhab=Hanafi&highLatitudeRule=recommended';

// Helper to format 24h string (e.g. "05:15" or "17:30 (PKT)") to readable 12h format
export function formatTo12Hour(timeStr: string): string {
  if (!timeStr) return '--:--';
  
  // Clean string from any timezone suffix like (PKT)
  const clean = timeStr.split(' ')[0].trim();
  const parts = clean.split(':');
  if (parts.length < 2) return clean;
  
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1].padStart(2, '0');
  
  if (isNaN(hours)) return clean;
  
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 becomes 12
  
  return `${hours}:${minutes} ${ampm}`;
}

// Convert "HH:MM" or "HH:MM AM/PM" to total minutes from midnight for math
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  
  const is12Hour = /AM|PM/i.test(timeStr);
  if (is12Hour) {
    const isPM = /PM/i.test(timeStr);
    const cleaned = timeStr.replace(/AM|PM/i, '').trim();
    const [h, m] = cleaned.split(':').map(Number);
    let hours = h % 12;
    if (isPM) hours += 12;
    return hours * 60 + (m || 0);
  }
  
  const [h, m] = timeStr.split(' ')[0].split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Helper to add minutes to a time string and return formatted 12-hour string
export function getOffsetTime(timeStr: string, offsetMinutes: number): string {
  if (!timeStr) return '--:--';
  const totalMins = timeStringToMinutes(timeStr);
  const adjustedMins = (totalMins + offsetMinutes + 1440) % 1440;
  const h = Math.floor(adjustedMins / 60) % 24;
  const m = adjustedMins % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
}

// Storage Keys for Permanent Live Portal Persistence
const STORAGE_KEY = 'mosque_admin_prayer_settings';
const BACKUP_STORAGE_KEY = 'mosque_admin_live_backup';

export function getStoredAdminSettings(): AdminPrayerSettings {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return DEFAULT_ADMIN_SETTINGS;
    }
    let saved = localStorage.getItem(STORAGE_KEY);
    // If primary key is empty or corrupted, fallback to live backup key
    if (!saved) {
      saved = localStorage.getItem(BACKUP_STORAGE_KEY);
    }

    if (saved) {
      const parsed = JSON.parse(saved);
      const merged: AdminPrayerSettings = {
        ...DEFAULT_ADMIN_SETTINGS,
        ...parsed,
        mediaSettings: {
          ...DEFAULT_MEDIA_SETTINGS,
          ...(parsed.mediaSettings || {}),
        },
      };

      // Fill in defaults for Jumma timings if missing or legacy in saved state
      if (!merged.jummaAzan || merged.jummaAzan === '01:00 PM') merged.jummaAzan = '12:50 PM';
      if (!merged.jummaAzan2 || merged.jummaAzan2 === '01:30 PM') merged.jummaAzan2 = '01:40 PM';
      if (!merged.jummaBayan || merged.jummaBayan === '01:00 PM') merged.jummaBayan = '01:10 PM';
      if (!merged.jummaKhutbah || merged.jummaKhutbah === '01:35 PM') merged.jummaKhutbah = '01:45 PM';
      if (!merged.jummaJamaat || merged.jummaJamaat === '01:45 PM') merged.jummaJamaat = '01:50 PM';
      if (!merged.jummaKhateebUr) merged.jummaKhateebUr = 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)';

      // Migrate legacy standard prayer timings to new configured defaults
      if (!merged.fajrJamaat || merged.fajrJamaat === '06:35 AM' || merged.fajrJamaat === '6:35 AM' || merged.fajrJamaat === '06:30 AM' || merged.fajrJamaat === '06:25 AM' || merged.fajrJamaat === '06:20 AM' || merged.fajrJamaat === '06:15 AM' || merged.fajrJamaat === '06:10 AM' || merged.fajrJamaat === '06:05 AM' || merged.fajrJamaat === '06:00 AM' || merged.fajrJamaat === '05:55 AM' || merged.fajrJamaat === '05:40 AM' || merged.fajrJamaat === '05:45 AM' || merged.fajrJamaat === '05:50 AM' || merged.fajrJamaat === '05:00 AM') merged.fajrJamaat = '06:40 AM';
      if (!merged.dhuhrJamaat) merged.dhuhrJamaat = '01:30 PM';
      if (!merged.asrJamaat || merged.asrJamaat === '04:30 PM' || merged.asrJamaat === '4:30 PM' || merged.asrJamaat === '05:00 PM' || merged.asrJamaat === '05:15 PM' || merged.asrJamaat === '05:30 PM') merged.asrJamaat = '04:45 PM';
      if (merged.hijriDateAdjustment === undefined) merged.hijriDateAdjustment = 0;
      if (!merged.maghribJamaat) merged.maghribJamaat = '+5 mins after Azan';
      if (!merged.ishaJamaat || merged.ishaJamaat === '08:00 PM' || merged.ishaJamaat === '08:45 PM' || merged.ishaJamaat === '08:30 PM' || merged.ishaJamaat === '08:15 PM') merged.ishaJamaat = '07:45 PM';

      // Fill in defaults for Chasht & Zawal: zawalTime is empty by default so it recalculates dynamically every day
      if (!merged.chashtTime) merged.chashtTime = '08:45 AM - 11:30 AM';
      if (!merged.zawalTime || merged.zawalTime === '12:12 PM - 12:28 PM') merged.zawalTime = '';

      // Fill in defaults for Ramadan if missing
      if (merged.ramadanDemoMode === undefined) merged.ramadanDemoMode = false;
      if (!merged.ramadanSehriTime) merged.ramadanSehriTime = '05:00 AM';
      if (!merged.ramadanIftarTime) merged.ramadanIftarTime = '06:45 PM';
      if (!merged.ramadanRozaNo) merged.ramadanRozaNo = 1;
      if (merged.ramadanSirenSound === undefined) merged.ramadanSirenSound = true;
      if (merged.ramadanCountdownEnabled === undefined) merged.ramadanCountdownEnabled = true;
      if (!merged.ramadanExpectedDate) merged.ramadanExpectedDate = '2027-02-08';
      if (merged.ramadanModeEnabled === undefined) merged.ramadanModeEnabled = false;
      if (!merged.ramadanMoonSightingStatus) merged.ramadanMoonSightingStatus = 'not_confirmed';
      if (merged.ramadanWelcomeEnabled === undefined) merged.ramadanWelcomeEnabled = true;
      if (!merged.ramadanDuaAudioUrl) merged.ramadanDuaAudioUrl = '/audio/ramadan-dua.mp3';
      if (!merged.ramadanDuaAudioName) merged.ramadanDuaAudioName = 'Abdul Rahman Al-Sudais — Ramadan Dua';
      if (!merged.ramadanExperienceId) merged.ramadanExperienceId = 'ramadan-1448-default';
      if (!merged.whatsappNumber) merged.whatsappNumber = '03233469424';

      // Fill in defaults for video options if missing
      if (!merged.mediaSettings?.featuredVideoUrl) {
        merged.mediaSettings = {
          ...merged.mediaSettings,
          ...DEFAULT_MEDIA_SETTINGS,
        };
      }
      if (!merged.mediaSettings?.videoList || merged.mediaSettings.videoList.length === 0) {
        if (merged.mediaSettings) {
          merged.mediaSettings.videoList = CURATED_VIDEO_PRESETS;
        }
      }

      // Sanitize any external Unsplash URLs cached from legacy state
      if (merged.mediaSettings) {
        merged.mediaSettings.heroBannerImage = sanitizeLocalImageUrl(
          merged.mediaSettings.heroBannerImage,
          DEFAULT_MEDIA_SETTINGS.heroBannerImage || '/images/hero_masjid_sanctuary.jpg'
        );
        merged.mediaSettings.darsPosterImage = sanitizeLocalImageUrl(
          merged.mediaSettings.darsPosterImage,
          DEFAULT_MEDIA_SETTINGS.darsPosterImage || '/images/dars_quran_manuscript.jpg'
        );
        merged.mediaSettings.darulQuranImage = sanitizeLocalImageUrl(
          merged.mediaSettings.darulQuranImage,
          DEFAULT_MEDIA_SETTINGS.darulQuranImage || '/images/madrasah_darul_quran.jpg'
        );
        if (Array.isArray(merged.mediaSettings.videoList)) {
          merged.mediaSettings.videoList = merged.mediaSettings.videoList.map((v) => ({
            ...v,
            thumbnailUrl: sanitizeLocalImageUrl(v.thumbnailUrl, '/images/jumma_minbar_bayan.jpg'),
          }));
        }
      }
      if (Array.isArray(merged.darsPrograms)) {
        merged.darsPrograms = merged.darsPrograms.map((p) => ({
          ...p,
          imageUrl: sanitizeLocalImageUrl(p.imageUrl, '/images/dars_quran_manuscript.jpg'),
        }));
      }
      if (merged.madrasahInfo) {
        merged.madrasahInfo.imageUrl = sanitizeLocalImageUrl(
          merged.madrasahInfo.imageUrl,
          '/images/madrasah_darul_quran.jpg'
        );
      }
      return merged;
    }
  } catch (e) {
    console.error('Error reading stored admin prayer settings', e);
  }
  return DEFAULT_ADMIN_SETTINGS;
}

// Asynchronously fetch permanently published admin settings from the server
export async function fetchPublishedAdminSettings(): Promise<AdminPrayerSettings> {
  try {
    const res = await fetch('/api/admin-settings', {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.settings) {
        const merged: AdminPrayerSettings = {
          ...DEFAULT_ADMIN_SETTINGS,
          ...data.settings,
          mediaSettings: {
            ...DEFAULT_MEDIA_SETTINGS,
            ...(data.settings.mediaSettings || {}),
          },
        };

        if (!merged.fajrJamaat || merged.fajrJamaat === '06:35 AM' || merged.fajrJamaat === '6:35 AM' || merged.fajrJamaat === '06:30 AM' || merged.fajrJamaat === '06:25 AM' || merged.fajrJamaat === '06:20 AM' || merged.fajrJamaat === '06:15 AM' || merged.fajrJamaat === '06:10 AM' || merged.fajrJamaat === '06:05 AM' || merged.fajrJamaat === '06:00 AM' || merged.fajrJamaat === '05:55 AM' || merged.fajrJamaat === '05:45 AM' || merged.fajrJamaat === '05:40 AM' || merged.fajrJamaat === '05:50 AM') {
          merged.fajrJamaat = '06:40 AM';
        }

        if (!merged.asrJamaat || merged.asrJamaat === '04:30 PM' || merged.asrJamaat === '4:30 PM' || merged.asrJamaat === '05:00 PM' || merged.asrJamaat === '05:15 PM' || merged.asrJamaat === '05:30 PM') {
          merged.asrJamaat = '04:45 PM';
        }
        if (merged.hijriDateAdjustment === undefined) {
          merged.hijriDateAdjustment = 0;
        }

        if (!merged.ishaJamaat || merged.ishaJamaat === '08:00 PM' || merged.ishaJamaat === '08:45 PM' || merged.ishaJamaat === '08:30 PM' || merged.ishaJamaat === '08:15 PM') {
          merged.ishaJamaat = '07:45 PM';
        }

        if (merged.mediaSettings) {
          merged.mediaSettings.heroBannerImage = sanitizeLocalImageUrl(
            merged.mediaSettings.heroBannerImage,
            DEFAULT_MEDIA_SETTINGS.heroBannerImage || '/images/hero_masjid_sanctuary.jpg'
          );
          merged.mediaSettings.darsPosterImage = sanitizeLocalImageUrl(
            merged.mediaSettings.darsPosterImage,
            DEFAULT_MEDIA_SETTINGS.darsPosterImage || '/images/dars_quran_manuscript.jpg'
          );
          merged.mediaSettings.darulQuranImage = sanitizeLocalImageUrl(
            merged.mediaSettings.darulQuranImage,
            DEFAULT_MEDIA_SETTINGS.darulQuranImage || '/images/madrasah_darul_quran.jpg'
          );
        }

        if (merged.ramadanCountdownEnabled === undefined) merged.ramadanCountdownEnabled = true;
        if (!merged.ramadanExpectedDate) merged.ramadanExpectedDate = '2027-02-08';
        if (merged.ramadanModeEnabled === undefined) merged.ramadanModeEnabled = false;
        if (!merged.ramadanMoonSightingStatus) merged.ramadanMoonSightingStatus = 'not_confirmed';
        if (merged.ramadanWelcomeEnabled === undefined) merged.ramadanWelcomeEnabled = true;
        if (!merged.ramadanDuaAudioUrl) merged.ramadanDuaAudioUrl = '/audio/ramadan-dua.mp3';
        if (!merged.ramadanDuaAudioName) merged.ramadanDuaAudioName = 'Abdul Rahman Al-Sudais — Ramadan Dua';
        if (!merged.ramadanExperienceId) merged.ramadanExperienceId = 'ramadan-1448-default';

        // Cache locally for offline resilience
        try {
          const serialized = JSON.stringify(merged);
          localStorage.setItem(STORAGE_KEY, serialized);
          localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
        } catch (_) {}

        return merged;
      }
    }
  } catch (err) {
    console.warn('[PrayerService] Could not reach server settings API, falling back to local cache:', err);
  }
  return getStoredAdminSettings();
}

// Publish settings permanently to the server for all users & devices
export async function publishAdminSettingsPermanently(
  settings: AdminPrayerSettings,
  authToken?: string | null
): Promise<{ success: boolean; authExpired?: boolean; settings?: AdminPrayerSettings; message?: string }> {
  const updatedSettings: AdminPrayerSettings = {
    ...settings,
    lastSavedTimestamp: new Date().toISOString(),
  };

  // 1. Update local cache & broadcast to current client without firing a duplicate POST
  saveAdminSettings(updatedSettings, null);

  // 2. Send to backend server for permanent cloud storage across all visitors
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch('/api/admin-settings', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({
        settings: updatedSettings,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      return {
        success: true,
        settings: data.settings || updatedSettings,
        message: data.message || 'Settings published permanently for all devices and users.',
      };
    } else {
      const errorData = await res.json().catch(() => ({}));
      console.warn('[PrayerService] Server responded with error:', errorData);
      return {
        success: false,
        authExpired: res.status === 401,
        settings: updatedSettings,
        message: errorData.error || 'Server authorization failed while publishing.',
      };
    }
  } catch (err) {
    console.error('[PrayerService] Server connection error during publish:', err);
    return {
      success: true,
      settings: updatedSettings,
      message: 'Saved locally in browser storage.',
    };
  }
}

// Save settings to browser storage, broadcast live event, and optionally sync to server
export function saveAdminSettings(
  settings: AdminPrayerSettings,
  authToken?: string | null
): void {
  try {
    const updatedSettings: AdminPrayerSettings = {
      ...settings,
      lastSavedTimestamp: new Date().toISOString(),
    };
    const serialized = JSON.stringify(updatedSettings);

    localStorage.setItem(STORAGE_KEY, serialized);
    localStorage.setItem(BACKUP_STORAGE_KEY, serialized);

    if (typeof fetch !== 'undefined' && authToken) {
      fetch('/api/admin-settings', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ settings: updatedSettings }),
      }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mosque_admin_settings_updated', {
          detail: updatedSettings,
        })
      );
    }
  } catch (e) {
    console.error('Error saving admin prayer settings', e);
  }
}

export function resetAdminSettings(authToken?: string | null): AdminPrayerSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(BACKUP_STORAGE_KEY);

    if (typeof fetch !== 'undefined' && authToken) {
      fetch('/api/admin-settings/reset', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
      }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mosque_admin_settings_updated', {
          detail: DEFAULT_ADMIN_SETTINGS,
        })
      );
    }
  } catch (e) {
    console.error('Error resetting admin prayer settings', e);
  }
  return DEFAULT_ADMIN_SETTINGS;
}

export const resetAdminSettingsPermanently = resetAdminSettings;

// Compute daily Chasht (Duha / صلاۃ الضحیٰ) time based on sunrise & zawal
export function getComputedChashtTime(
  sunriseStr: string,
  dhuhrStr: string,
  customSetting?: string
): { start12h: string; end12h: string; displayStr: string } {
  if (customSetting && customSetting.trim().length > 3) {
    const parts = customSetting.split('-');
    return {
      start12h: parts[0]?.trim() || '08:45 AM',
      end12h: parts[1]?.trim() || '11:30 AM',
      displayStr: customSetting,
    };
  }

  // Chasht begins ~45-60 mins after sunrise, ends ~20 mins before Dhuhr (Zawal onset)
  const sunriseMins = timeStringToMinutes(sunriseStr);
  const dhuhrMins = timeStringToMinutes(dhuhrStr);

  const chashtStartMins = sunriseMins + 45;
  const chashtEndMins = Math.max(chashtStartMins + 60, dhuhrMins - 20);

  const formatMins = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const start12h = formatMins(chashtStartMins);
  const end12h = formatMins(chashtEndMins);

  return {
    start12h,
    end12h,
    displayStr: `${start12h} - ${end12h}`,
  };
}

// Compute daily Zawal (وقتِ زوال / استواء الشمس / مکروہ وقت برائے نماز) and Nisf-un-Nahar Shar'i (نصف النہار شرعی)
// Fiqh & Astronomical rules (Jamia Uloom-ul-Islamia Banuri Town & Darul Uloom Karachi):
// 1. نصف النہار شرعی (Nisf-un-Nahar Shar'i / Dahwat-ul-Kubra):
//    The Shar'i day begins at Subh Sadiq (Fajr start) and ends at Sunset (Maghrib).
//    The exact mathematical midpoint between Fajr and Maghrib is Nisf-un-Nahar Shar'i.
// 2. وقتِ زوال / استواء آفتاب (Solar Zenith Makruh window):
//    During solar midday when the sun is on the meridian, Salah and Sajdah Tilawat are prohibited.
//    In Karachi and Hanafi timing, this Makruh window begins ~15 to 16 minutes before Dhuhr and ends as soon as Dhuhr starts.
// Because the sun's position changes every day, both times dynamically update daily!
export function getComputedZawalAndNisfunNahar(
  athanTimes: {
    fajr: string;
    sunrise?: string;
    dhuhr: string;
    maghrib: string;
  },
  customSetting?: string
): {
  zawalStart12h: string;
  zawalEnd12h: string;
  zawalWindow: string;
  nisfUnNaharShari12h: string;
  isAutoCalculated: boolean;
} {
  const dhuhrMins = timeStringToMinutes(athanTimes.dhuhr);
  const fajrMins = timeStringToMinutes(athanTimes.fajr);
  const maghribMins = timeStringToMinutes(athanTimes.maghrib);

  // 1. Calculate Nisf-un-Nahar Shar'i (Fajr + (Maghrib - Fajr)/2)
  let dayLength = maghribMins - fajrMins;
  if (dayLength < 0) dayLength += 1440;
  const nisfMins = (fajrMins + Math.floor(dayLength / 2)) % 1440;

  const formatMins = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const nisfUnNaharShari12h = formatMins(nisfMins);

  // 2. Calculate Zawal (Solar Zenith Makruh Window: ~15 mins before Dhuhr until Dhuhr begins)
  const isCustom = !!(
    customSetting &&
    customSetting.trim().length > 3 &&
    customSetting !== '12:12 PM - 12:28 PM' &&
    customSetting.toLowerCase() !== 'auto' &&
    customSetting.trim() !== 'خودکار'
  );

  if (isCustom) {
    const parts = (customSetting || '').split('-');
    const zawalStart12h = parts[0]?.trim() || formatMins(Math.max(0, dhuhrMins - 15));
    const zawalEnd12h = parts[1]?.trim() || formatMins(dhuhrMins);
    return {
      zawalStart12h,
      zawalEnd12h,
      zawalWindow: `${zawalStart12h} - ${zawalEnd12h}`,
      nisfUnNaharShari12h,
      isAutoCalculated: false,
    };
  }

  const zawalStartMins = Math.max(0, dhuhrMins - 15);
  const zawalEndMins = dhuhrMins;

  const zawalStart12h = formatMins(zawalStartMins);
  const zawalEnd12h = formatMins(zawalEndMins);

  return {
    zawalStart12h,
    zawalEnd12h,
    zawalWindow: `${zawalStart12h} - ${zawalEnd12h}`,
    nisfUnNaharShari12h,
    isAutoCalculated: true,
  };
}

export function getComputedZawalTime(
  dhuhrStr: string,
  customSetting?: string
): { zawalStart12h: string; zawalEnd12h: string; displayStr: string } {
  const isCustom = !!(
    customSetting &&
    customSetting.trim().length > 3 &&
    customSetting !== '12:12 PM - 12:28 PM' &&
    customSetting.toLowerCase() !== 'auto' &&
    customSetting.trim() !== 'خودکار'
  );

  if (isCustom) {
    const parts = customSetting.split('-');
    return {
      zawalStart12h: parts[0]?.trim() || '12:12 PM',
      zawalEnd12h: parts[1]?.trim() || '12:28 PM',
      displayStr: customSetting,
    };
  }

  const dhuhrMins = timeStringToMinutes(dhuhrStr);
  const zawalStartMins = Math.max(0, dhuhrMins - 15);
  const zawalEndMins = dhuhrMins;

  const formatMins = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const zawalStart12h = formatMins(zawalStartMins);
  const zawalEnd12h = formatMins(zawalEndMins);

  return {
    zawalStart12h,
    zawalEnd12h,
    displayStr: `${zawalStart12h} - ${zawalEnd12h}`,
  };
}

// Check whether Ramadan Sehri & Iftar should be displayed:
// Strictly controlled by official admin Ramadan mode / moon sighting confirmation or explicit Demo Mode.
// Never automatically declare Ramadan based on estimated/provisional calendar dates.
export function isRamadanDisplayActive(
  adminSettings?: AdminPrayerSettings
): boolean {
  if (adminSettings?.ramadanModeEnabled) return true;
  if (adminSettings?.ramadanMoonSightingStatus === 'confirmed') return true;
  if (adminSettings?.ramadanDemoMode) return true;
  return false;
}

export async function uploadRamadanDuaAudio(
  file: File,
  authToken?: string | null
): Promise<{ success: boolean; settings?: AdminPrayerSettings; error?: string; authExpired?: boolean }> {
  try {
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read audio file'));
      reader.readAsDataURL(file);
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const res = await fetch('/api/admin/ramadan-audio', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        dataBase64,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data.settings) {
      saveAdminSettings(data.settings, null);
      return { success: true, settings: data.settings };
    }
    return {
      success: false,
      authExpired: res.status === 401,
      error: data?.error || 'Could not upload audio file.',
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error while uploading audio.' };
  }
}

export async function resetRamadanExperienceOnServer(
  authToken?: string | null
): Promise<{ success: boolean; settings?: AdminPrayerSettings; error?: string; authExpired?: boolean }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const res = await fetch('/api/admin/ramadan/reset', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data.settings) {
      saveAdminSettings(data.settings, null);
      return { success: true, settings: data.settings };
    }
    return {
      success: false,
      authExpired: res.status === 401,
      error: data?.error || 'Failed to reset Ramadan experience.',
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error resetting Ramadan experience.' };
  }
}

// Standard Jamaat calculation based on Jamia Masjid Usman-e-Ghani customs and Admin Settings
export function calculateJamaatTimes(
  athanTimes: {
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  },
  adminSettings?: AdminPrayerSettings
): JamaatTimes {
  const settings = adminSettings || getStoredAdminSettings();

  // Helper for dynamic or fixed Fajr
  let fajrJamaat = settings.fajrJamaat;
  if (fajrJamaat.startsWith('+')) {
    const mins = parseInt(fajrJamaat.replace(/[^0-9]/g, ''), 10) || 30;
    fajrJamaat = getOffsetTime(athanTimes.fajr, mins);
  } else if (!fajrJamaat) {
    fajrJamaat = '06:40 AM';
  }

  // Helper for dynamic or fixed Ishraq
  let ishraqTime = settings.ishraqTime;
  if (!ishraqTime || ishraqTime.startsWith('+')) {
    const mins = parseInt(ishraqTime?.replace(/[^0-9]/g, '') || '12', 10) || 12;
    ishraqTime = getOffsetTime(athanTimes.sunrise, mins);
  }

  // Helper for Maghrib Jamaat
  let maghribJamaat = settings.maghribJamaat;
  if (!maghribJamaat || maghribJamaat.startsWith('+')) {
    const mins = parseInt(maghribJamaat?.replace(/[^0-9]/g, '') || '5', 10) || 5;
    maghribJamaat = getOffsetTime(athanTimes.maghrib, mins);
  }

  // Chasht (Salat al-Duha): Starts ~25m after sunrise, continues until ~25m before Zawal
  let chashtTime = settings.chashtTime;
  if (!chashtTime) {
    const chashtStart = getOffsetTime(athanTimes.sunrise, 25);
    const chashtEnd = getOffsetTime(athanTimes.dhuhr, -45);
    chashtTime = `${chashtStart} - ${chashtEnd}`;
  }

  // Daily Dynamic Zawal (Istiwa / Makruh period) & Nisf-un-Nahar Shar'i (Dahwat-ul-Kubra):
  // Dynamically changes every day based on the sun's position and today's prayer times!
  const isCustomZawal = !!(
    settings.zawalTime &&
    settings.zawalTime.trim().length > 3 &&
    settings.zawalTime !== '12:12 PM - 12:28 PM' &&
    settings.zawalTime.toLowerCase() !== 'auto' &&
    settings.zawalTime.trim() !== 'خودکار'
  );

  const zawalCalc = getComputedZawalAndNisfunNahar(
    {
      fajr: athanTimes.fajr,
      sunrise: athanTimes.sunrise,
      dhuhr: athanTimes.dhuhr,
      maghrib: athanTimes.maghrib,
    },
    isCustomZawal ? settings.zawalTime : undefined
  );

  return {
    fajr: fajrJamaat || '06:40 AM',
    sunrise: formatTo12Hour(athanTimes.sunrise),
    ishraq: ishraqTime,
    chasht: chashtTime,
    zawal: zawalCalc.zawalWindow,
    nisfUnNaharShari: zawalCalc.nisfUnNaharShari12h,
    isZawalAutoCalculated: zawalCalc.isAutoCalculated,
    dhuhr: settings.dhuhrJamaat || '01:30 PM',
    asr: settings.asrJamaat || '04:45 PM',
    maghrib: maghribJamaat,
    isha: settings.ishaJamaat || '07:45 PM',
    jumma: settings.jummaJamaat || '01:50 PM',
  };
}

// Helper to obtain current minute of the day in Karachi local time (Asia/Karachi)
export function getKarachiLocalMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(now);
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const p of parts) {
    if (p.type === 'hour') hour = parseInt(p.value, 10);
    if (p.type === 'minute') minute = parseInt(p.value, 10);
    if (p.type === 'second') second = parseInt(p.value, 10);
  }
  return hour * 60 + minute + second / 60;
}

// Helper to format minutes into 12-hour AM/PM string
export function formatMinutesTo12Hour(mins: number): string {
  const normalized = (Math.floor(mins) + 1440) % 1440;
  const h = Math.floor(normalized / 60) % 24;
  const m = normalized % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
}

/**
 * 1. Sunrise (Tuloo-e-Aftab) Namaz Restriction Evaluator
 * 
 * Fiqh Basis (Hanafi - Jamia Darul Uloom Karachi & Jamia Banuri Town):
 * From the moment the sun begins to rise (Tuloo) until it ascends by a spear's height (رمح / ~12 mins in Karachi),
 * offering Farz, Qaza, Nafl, and Sajdah Tilawat is strictly prohibited (مکروہِ تحریمی).
 * Ishraq Salah becomes permissible immediately after this restriction ends.
 */
export function evaluateSunriseRestriction(
  sunriseTimeStr: string,
  offsetMinutes: number = 12,
  now = new Date()
): PrayerRestrictionStatus {
  const currentMinutes = getKarachiLocalMinutes(now);

  const startM = timeStringToMinutes(sunriseTimeStr || '06:26');
  const start12h = formatMinutesTo12Hour(startM);
  const endM = (startM + offsetMinutes) % 1440;
  const end12h = formatMinutesTo12Hour(endM);

  const isActive = currentMinutes >= startM && currentMinutes < endM;
  const isApproaching = startM > currentMinutes && (startM - currentMinutes) <= 45;
  const hasEnded = currentMinutes >= endM;
  const minutesRemaining = isActive ? Math.ceil(endM - currentMinutes) : 0;
  const minutesUntilStart = startM > currentMinutes ? Math.ceil(startM - currentMinutes) : 0;

  let status: 'active' | 'approaching' | 'ended' | 'upcoming' = 'upcoming';
  let statusLabelEn = 'Restriction Upcoming';
  let statusLabelUr = 'آئندہ مکروہ وقت';

  if (isActive) {
    status = 'active';
    statusLabelEn = 'Restriction Active';
    statusLabelUr = 'مکروہ وقت جاری ہے';
  } else if (isApproaching) {
    status = 'approaching';
    statusLabelEn = 'Restriction Approaching';
    statusLabelUr = 'مکروہ وقت قریب ہے';
  } else if (hasEnded) {
    status = 'ended';
    statusLabelEn = 'Restriction Ended';
    statusLabelUr = 'مکروہ وقت ختم ہو چکا ہے';
  }

  return {
    id: 'sunrise',
    nameEn: 'Sunrise (Tuloo-e-Aftab)',
    nameUr: 'طلوعِ آفتاب',
    shortNoticeEn: 'Sunrise: Namaz parhna mana hai.',
    shortNoticeUr: 'طلوعِ آفتاب: نماز پڑھنا منع ہے۔',
    status,
    statusLabelEn,
    statusLabelUr,
    isActive,
    isApproaching,
    hasEnded,
    startTime12h: start12h,
    endTime12h: end12h,
    timeWindowStr: `${start12h} - ${end12h} PKT`,
    minutesRemaining,
    minutesUntilStart,
    fiqhNoteEn: 'According to Hanafi fiqh (Jamia Darul Uloom Karachi), offering Salah (Fard, Qada, Nafl) and Sajdah Tilawat is strictly prohibited from the moment sunrise begins until the sun has risen above the horizon to the height of a spear (~12 minutes). Ishraq Salah becomes permissible immediately after this restriction window ends.',
    fiqhNoteUr: 'فقہ حنفی (جامعہ دارالعلوم کراچی و جامعہ بنوری ٹاؤن) کے مطابق طلوعِ آفتاب کے وقت سے لے کر ایک نیزہ بلند ہونے (تقریباً 12 منٹ) تک نماز، قضا اور سجدۂ تلاوت پڑھنا مکروہِ تحریمی و منع ہے۔ اس مکروہ وقت کے اختتام پر صلاۃ الاشراق کا وقت شروع ہوتا ہے۔',
  };
}

/**
 * 2. Zawal (Solar Noon / Istiwa) Namaz Restriction Evaluator
 * 
 * Fiqh Basis (Hanafi):
 * At solar zenith (استواء الشمس) until the sun begins to decline (Dhuhr entry, ~15 mins),
 * offering Salah and Sajdah Tilawat is strictly prohibited (مکروہِ تحریمی).
 * Zuhr Salah starts immediately when this restriction ends.
 */
export function evaluateZawalRestriction(
  zawalTimeStr: string,
  dhuhrTimeStr: string,
  now = new Date()
): PrayerRestrictionStatus {
  const currentMinutes = getKarachiLocalMinutes(now);

  const parts = (zawalTimeStr || '').split('-').map((s) => s.trim());
  const dhuhr12h = formatTo12Hour(dhuhrTimeStr || '12:12');
  const dhuhrM = timeStringToMinutes(dhuhr12h);

  const start12h = parts[0] || formatMinutesTo12Hour(Math.max(0, dhuhrM - 15));
  const end12h = parts[1] || dhuhr12h;

  const startM = timeStringToMinutes(start12h);
  const endM = timeStringToMinutes(end12h);

  const isActive = currentMinutes >= startM && currentMinutes < endM;
  const isApproaching = startM > currentMinutes && (startM - currentMinutes) <= 45;
  const hasEnded = currentMinutes >= endM;
  const minutesRemaining = isActive ? Math.ceil(endM - currentMinutes) : 0;
  const minutesUntilStart = startM > currentMinutes ? Math.ceil(startM - currentMinutes) : 0;

  let status: 'active' | 'approaching' | 'ended' | 'upcoming' = 'upcoming';
  let statusLabelEn = 'Restriction Upcoming';
  let statusLabelUr = 'آئندہ مکروہ وقت';

  if (isActive) {
    status = 'active';
    statusLabelEn = 'Restriction Active';
    statusLabelUr = 'مکروہ وقت جاری ہے';
  } else if (isApproaching) {
    status = 'approaching';
    statusLabelEn = 'Restriction Approaching';
    statusLabelUr = 'مکروہ وقت قریب ہے';
  } else if (hasEnded) {
    status = 'ended';
    statusLabelEn = 'Restriction Ended';
    statusLabelUr = 'مکروہ وقت ختم ہو چکا ہے';
  }

  return {
    id: 'zawal',
    nameEn: 'Zawal (Solar Noon / Istiwa)',
    nameUr: 'وقتِ زوال (استواءِ شمس)',
    shortNoticeEn: 'Zawal: Namaz parhna mana hai.',
    shortNoticeUr: 'وقتِ زوال: نماز پڑھنا منع ہے۔',
    status,
    statusLabelEn,
    statusLabelUr,
    isActive,
    isApproaching,
    hasEnded,
    startTime12h: start12h,
    endTime12h: end12h,
    timeWindowStr: `${start12h} - ${end12h} PKT`,
    minutesRemaining,
    minutesUntilStart,
    fiqhNoteEn: 'Calculated dynamically daily from Karachi astronomical solar coordinates. During midday solar zenith (Istiwa-e-Shams) before Dhuhr (~15 minutes), offering Salah or Sajdah Tilawat is strictly prohibited. As soon as Dhuhr begins, Zawal restriction ends and Zuhr Salah becomes valid.',
    fiqhNoteUr: 'فلکیاتی حسابی ماڈل کے تحت روزانہ استواء آفتاب تا آغازِ ظہر (تقریباً 15 منٹ) نماز اور سجدۂ تلاوت مکروہِ تحریمی ہے۔ جیسے ہی وقتِ ظہر داخل ہوتا ہے، زوال کا مکروہ وقت ختم ہو جاتا ہے اور نمازِ ظہر جائز ہو جاتی ہے۔',
  };
}

/**
 * 3. Combined Prayer Restrictions Evaluator
 */
export function getAllPrayerRestrictions(
  athanTimes: { sunrise: string; dhuhr: string; fajr?: string; maghrib?: string },
  customZawalSetting?: string,
  now = new Date()
): AllRestrictionsState {
  const sunrise = evaluateSunriseRestriction(athanTimes.sunrise, 12, now);
  const zawal = evaluateZawalRestriction(customZawalSetting || '', athanTimes.dhuhr, now);

  const activeRestriction = sunrise.isActive ? sunrise : zawal.isActive ? zawal : null;
  const approachingRestriction = sunrise.isApproaching ? sunrise : zawal.isApproaching ? zawal : null;

  return {
    sunrise,
    zawal,
    activeRestriction,
    approachingRestriction,
  };
}

// Evaluate whether the current time is inside the prohibited Zawal window (Retained for backwards compatibility)
export function evaluateZawalStatus(zawalTimeStr: string, now = new Date()): {
  isInsideZawal: boolean;
  minutesRemainingUntilZawal: number;
  minutesRemainingInZawal: number;
  zawalStart12h: string;
  zawalEnd12h: string;
} {
  const currentMinutes = getKarachiLocalMinutes(now);
  
  // parse "12:12 PM - 12:28 PM" or fallback "12:15 PM - 12:30 PM"
  const parts = (zawalTimeStr || '12:15 PM - 12:30 PM').split('-').map((s) => s.trim());
  const startStr = parts[0] || '12:15 PM';
  const endStr = parts[1] || '12:30 PM';
  
  const startM = timeStringToMinutes(startStr);
  const endM = timeStringToMinutes(endStr);
  
  const isInside = currentMinutes >= startM && currentMinutes < endM;
  const minsUntil = startM > currentMinutes ? Math.ceil(startM - currentMinutes) : 0;
  const minsInZawalLeft = isInside ? Math.ceil(endM - currentMinutes) : 0;
  
  return {
    isInsideZawal: isInside,
    minutesRemainingUntilZawal: minsUntil,
    minutesRemainingInZawal: minsInZawalLeft,
    zawalStart12h: startStr,
    zawalEnd12h: endStr,
  };
}

// Fallback high-accuracy Hanafi Karachi calculation algorithm for Karachi coordinates
export function getLocalKarachiPrayerTimes(date = new Date()): PrayerTimesApiResponse {
  const pkt = getKarachiParts(date);
  const month = pkt.monthIndex; // 0 to 11
  
  // Approximate standard Hanafi prayer times table for North Karachi across months
  const monthlyTables = [
    { fajr: '05:50', sunrise: '07:12', dhuhr: '12:40', asr: '16:35', maghrib: '18:05', isha: '19:25' }, // Jan
    { fajr: '05:40', sunrise: '07:00', dhuhr: '12:42', asr: '16:50', maghrib: '18:22', isha: '19:40' }, // Feb
    { fajr: '05:20', sunrise: '06:36', dhuhr: '12:38', asr: '17:00', maghrib: '18:40', isha: '19:55' }, // Mar
    { fajr: '04:50', sunrise: '06:05', dhuhr: '12:30', asr: '17:08', maghrib: '18:55', isha: '20:12' }, // Apr
    { fajr: '04:28', sunrise: '05:45', dhuhr: '12:28', asr: '17:15', maghrib: '19:12', isha: '20:30' }, // May
    { fajr: '04:18', sunrise: '05:40', dhuhr: '12:30', asr: '17:22', maghrib: '19:24', isha: '20:45' }, // Jun
    { fajr: '04:26', sunrise: '05:46', dhuhr: '12:35', asr: '17:25', maghrib: '19:25', isha: '20:45' }, // Jul
    { fajr: '04:45', sunrise: '06:00', dhuhr: '12:35', asr: '17:18', maghrib: '19:08', isha: '20:25' }, // Aug
    { fajr: '04:58', sunrise: '06:12', dhuhr: '12:28', asr: '17:00', maghrib: '18:42', isha: '19:55' }, // Sep
    { fajr: '05:10', sunrise: '06:24', dhuhr: '12:20', asr: '16:40', maghrib: '18:12', isha: '19:28' }, // Oct
    { fajr: '05:25', sunrise: '06:45', dhuhr: '12:20', asr: '16:25', maghrib: '17:50', isha: '19:10' }, // Nov
    { fajr: '05:42', sunrise: '07:05', dhuhr: '12:28', asr: '16:25', maghrib: '17:48', isha: '19:12' }, // Dec
  ];
  
  const current = monthlyTables[month];
  
  // Accurate Hijri date calculation for Karachi, Pakistan
  const storedSettings = getStoredAdminSettings();
  const accurateHijri = getAccurateHijriDate(date, storedSettings.hijriDateAdjustment || 0);
  
  return {
    fajr: current.fajr,
    sunrise: current.sunrise,
    dhuhr: current.dhuhr,
    asr: current.asr,
    maghrib: current.maghrib,
    isha: current.isha,
    midnight: '00:05',
    lastThird: '03:15',
    date: pkt.dateKey,
    hijriDate: {
      day: accurateHijri.day.toString(),
      month: {
        en: accurateHijri.month.en,
        ar: accurateHijri.month.ar,
      },
      year: accurateHijri.year.toString(),
    },
  };
}

// Fetch available prayer calculation methods from server or local dictionary
export async function fetchPrayerMethods(): Promise<Record<string, MethodDetails>> {
  try {
    const res = await fetch('/api/prayer-methods');
    if (res.ok) {
      const json = await res.json();
      if (json?.data?.methods) {
        return json.data.methods;
      }
    }
  } catch (err) {
    console.warn('[PrayerService] Local server prayer-methods fallback:', err);
  }
  return PRAYER_CALCULATION_METHODS;
}

export async function fetchPrayerTimes(
  method = 'Karachi',
  madhab = 'Hanafi'
): Promise<{
  data: PrayerTimesApiResponse;
  source: 'ummah_api' | 'aladhan_api' | 'karachi_offline' | 'server_api';
  method: string;
}> {
  const storedSettings = getStoredAdminSettings();
  const accurateHijri = getAccurateHijriDate(new Date(), storedSettings.hijriDateAdjustment || 0);
  const pakHijriDate = {
    day: accurateHijri.day.toString(),
    month: {
      en: accurateHijri.month.en,
      ar: accurateHijri.month.ar,
    },
    year: accurateHijri.year.toString(),
  };

  // 1. Try local full-stack server proxy /api/prayer-times (Zero CORS, handles Ummah & Aladhan & offline fallbacks)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const serverUrl = `/api/prayer-times?method=${encodeURIComponent(method)}&madhab=${encodeURIComponent(madhab)}`;

    const response = await fetch(serverUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const json = await response.json();
      if (json?.data && (json.data.fajr || json.data.Fajr)) {
        return {
          data: {
            fajr: json.data.fajr || json.data.Fajr,
            sunrise: json.data.sunrise || json.data.Sunrise,
            dhuhr: json.data.dhuhr || json.data.Dhuhr,
            asr: json.data.asr || json.data.Asr,
            maghrib: json.data.maghrib || json.data.Maghrib,
            isha: json.data.isha || json.data.Isha,
            midnight: json.data.midnight || '00:05',
            lastThird: json.data.lastThird || '03:15',
            date: json.data.date,
            hijriDate: pakHijriDate,
          },
          source: json.source === 'ummah_api' ? 'ummah_api' : json.source === 'aladhan_api' ? 'aladhan_api' : 'karachi_offline',
          method: json.method || method,
        };
      }
    }
  } catch (err) {
    console.warn('[PrayerService] Local /api/prayer-times proxy error, trying direct upstreams:', err);
  }

  // 2. Direct Ummah API attempt (if server is unreachable)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const directUmmahUrl = `https://www.ummahapi.com/api/prayer-times?lat=24%C2%B051%E2%80%B236%E2%80%B3N%20&lng=67%C2%B00%E2%80%B236%E2%80%B3E&method=${encodeURIComponent(method)}&madhab=${encodeURIComponent(madhab)}&highLatitudeRule=recommended`;

    const response = await fetch(directUmmahUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const json = await response.json();
      const timings = json?.data?.timings || json?.timings || json?.data || json;
      if (timings && (timings.fajr || timings.Fajr)) {
        return {
          data: {
            fajr: timings.fajr || timings.Fajr,
            sunrise: timings.sunrise || timings.Sunrise,
            dhuhr: timings.dhuhr || timings.Dhuhr,
            asr: timings.asr || timings.Asr,
            maghrib: timings.maghrib || timings.Maghrib,
            isha: timings.isha || timings.Isha,
            midnight: timings.midnight || '00:05',
            lastThird: timings.lastThird || '03:15',
            hijriDate: pakHijriDate,
          },
          source: 'ummah_api',
          method,
        };
      }
    }
  } catch (err) {
    console.warn('Direct Ummah API error:', err);
  }

  // 3. Direct Aladhan with Karachi method & Hanafi school
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const aladhanUrl = `https://api.aladhan.com/v1/timings?latitude=24.9780&longitude=67.0600&method=1&school=1`;

    const response = await fetch(aladhanUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const json = await response.json();
      if (json?.data?.timings) {
        const t = json.data.timings;
        return {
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
            hijriDate: pakHijriDate,
          },
          source: 'aladhan_api',
          method,
        };
      }
    }
  } catch (err) {
    console.warn('Aladhan backup error:', err);
  }

  // 4. Fallback to offline calculated Karachi Hanafi schedule
  return {
    data: getLocalKarachiPrayerTimes(new Date()),
    source: 'karachi_offline',
    method,
  };
}

export function computeNextPrayer(
  times: {
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  },
  jamaatTimes: {
    fajr: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
    jumma: string;
  },
  now = new Date(),
  adminSettings?: AdminPrayerSettings
): {
  nextPrayerId: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  nextPrayerNameEn: string;
  nextPrayerNameUr: string;
  nextTime12h: string;
  nextJamaat12h: string;
  targetDate: Date;
  secondsRemaining: number;
  currentPrayerId: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  currentPrayerNameEn: string;
  currentPrayerNameUr: string;
  currentTime12h: string;
  currentPrayerStartDate: Date;
  totalWindowSeconds: number;
  elapsedSeconds: number;
  progressPercent: number;
  iqamahCountdown: IqamahCountdownState | null;
} {
  const pkt = getKarachiParts(now);
  const currentMinutes = pkt.hour * 60 + pkt.minute + pkt.second / 60;
  
  const prayerList = [
    { id: 'fajr' as const, nameEn: 'Fajr', nameUr: 'فجر', timeStr: times.fajr, jamaat: jamaatTimes.fajr },
    { id: 'sunrise' as const, nameEn: 'Sunrise', nameUr: 'طلوع آفتاب', timeStr: times.sunrise, jamaat: '-' },
    { id: 'dhuhr' as const, nameEn: 'Dhuhr', nameUr: 'ظہر', timeStr: times.dhuhr, jamaat: jamaatTimes.dhuhr },
    { id: 'asr' as const, nameEn: 'Asr', nameUr: 'عصر', timeStr: times.asr, jamaat: jamaatTimes.asr },
    { id: 'maghrib' as const, nameEn: 'Maghrib', nameUr: 'مغرب', timeStr: times.maghrib, jamaat: jamaatTimes.maghrib },
    { id: 'isha' as const, nameEn: 'Isha', nameUr: 'عشاء', timeStr: times.isha, jamaat: jamaatTimes.isha },
  ];

  const listWithMinutes = prayerList.map(p => ({
    ...p,
    minutes: timeStringToMinutes(p.timeStr),
  }));

  // Find current prayer & next prayer
  let currentPrayer = listWithMinutes[listWithMinutes.length - 1]; // Default Isha/Night
  let nextPrayer = listWithMinutes[0]; // Default Fajr next day
  let isNextDay = false;

  for (let i = 0; i < listWithMinutes.length; i++) {
    if (currentMinutes < listWithMinutes[i].minutes) {
      nextPrayer = listWithMinutes[i];
      currentPrayer = i === 0 ? listWithMinutes[listWithMinutes.length - 1] : listWithMinutes[i - 1];
      isNextDay = false;
      break;
    }
  }

  if (currentMinutes >= listWithMinutes[listWithMinutes.length - 1].minutes) {
    // Past Isha -> Next is tomorrow Fajr
    nextPrayer = listWithMinutes[0];
    currentPrayer = listWithMinutes[listWithMinutes.length - 1];
    isNextDay = true;
  }

  // Calculate target Date and prayer window dates in Asia/Karachi
  const curMins = currentPrayer.minutes;
  const currentDayOffset = !isNextDay && currentMinutes < listWithMinutes[0].minutes ? -1 : 0;
  const currentPrayerDate = makeKarachiDate(
    pkt.year,
    pkt.monthIndex,
    pkt.day + currentDayOffset,
    Math.floor(curMins / 60),
    curMins % 60,
    0
  );

  const targetMins = nextPrayer.minutes;
  const targetDayOffset = isNextDay ? 1 : 0;
  const targetDate = makeKarachiDate(
    pkt.year,
    pkt.monthIndex,
    pkt.day + targetDayOffset,
    Math.floor(targetMins / 60),
    targetMins % 60,
    0
  );

  const totalWindowSeconds = Math.max(
    1,
    Math.floor((targetDate.getTime() - currentPrayerDate.getTime()) / 1000)
  );
  const elapsedSeconds = Math.max(
    0,
    Math.min(totalWindowSeconds, Math.floor((now.getTime() - currentPrayerDate.getTime()) / 1000))
  );
  const secondsRemaining = Math.max(0, Math.floor((targetDate.getTime() - now.getTime()) / 1000));
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((elapsedSeconds / totalWindowSeconds) * 100))
  );

  // Compute live Iqamah Countdown & Status in Asia/Karachi
  const isFriday = pkt.weekdayIndex === 5;
  const congregationalPrayers = [
    {
      id: 'fajr' as const,
      nameEn: 'Fajr',
      nameUr: 'فجر',
      nameAr: 'الفَجْر',
      adhanStr: adminSettings?.fajrAzan || times.fajr,
      jamaatStr: jamaatTimes.fajr,
    },
    {
      id: (isFriday ? 'jumma' : 'dhuhr') as 'dhuhr' | 'jumma',
      nameEn: isFriday ? 'Juma (Friday)' : 'Dhuhr',
      nameUr: isFriday ? 'جمعۃ المبارک' : 'ظہر',
      nameAr: isFriday ? 'صَلَاة الجُمُعَة' : 'الظُّهْر',
      adhanStr: isFriday
        ? adminSettings?.jummaAzan || '12:50 PM'
        : adminSettings?.dhuhrAzan || times.dhuhr,
      jamaatStr: isFriday
        ? jamaatTimes.jumma || '01:50 PM'
        : jamaatTimes.dhuhr,
    },
    {
      id: 'asr' as const,
      nameEn: 'Asr',
      nameUr: 'عصر',
      nameAr: 'العَصْر',
      adhanStr: adminSettings?.asrAzan || times.asr,
      jamaatStr: jamaatTimes.asr,
    },
    {
      id: 'maghrib' as const,
      nameEn: 'Maghrib',
      nameUr: 'مغرب',
      nameAr: 'المَغْرِب',
      adhanStr: adminSettings?.maghribAzan || times.maghrib,
      jamaatStr: jamaatTimes.maghrib,
    },
    {
      id: 'isha' as const,
      nameEn: 'Isha',
      nameUr: 'عشاء',
      nameAr: 'العِشَاء',
      adhanStr: adminSettings?.ishaAzan || times.isha,
      jamaatStr: jamaatTimes.isha,
    },
  ];

  let activeIqamah: IqamahCountdownState | null = null;

  for (const cp of congregationalPrayers) {
    const adhanMins = timeStringToMinutes(cp.adhanStr);
    const jamaatMins = timeStringToMinutes(cp.jamaatStr);

    const adhanDate = makeKarachiDate(
      pkt.year,
      pkt.monthIndex,
      pkt.day,
      Math.floor(adhanMins / 60),
      adhanMins % 60,
      0
    );

    const jamaatNextDay = jamaatMins < adhanMins ? 1 : 0;
    const jamaatDate = makeKarachiDate(
      pkt.year,
      pkt.monthIndex,
      pkt.day + jamaatNextDay,
      Math.floor(jamaatMins / 60),
      jamaatMins % 60,
      0
    );

    // Grace congregation window (15 mins after Jamaat starts)
    const congregationEnd = new Date(jamaatDate.getTime() + 15 * 60 * 1000);

    if (now.getTime() >= adhanDate.getTime() && now.getTime() <= congregationEnd.getTime()) {
      const isTimeForIqamah = now.getTime() >= jamaatDate.getTime();
      const iqamahSecs = isTimeForIqamah
        ? 0
        : Math.max(0, Math.floor((jamaatDate.getTime() - now.getTime()) / 1000));
      const totalDurationSeconds = Math.max(
        1,
        Math.floor((jamaatDate.getTime() - adhanDate.getTime()) / 1000)
      );
      const elapsedSeconds = totalDurationSeconds - iqamahSecs;
      const progressPercent = Math.min(
        100,
        Math.max(0, Math.round((elapsedSeconds / totalDurationSeconds) * 100))
      );

      activeIqamah = {
        isIqamahPeriod: true,
        isTimeForIqamah,
        prayerId: cp.id,
        prayerNameEn: cp.nameEn,
        prayerNameUr: cp.nameUr,
        prayerNameAr: cp.nameAr,
        adhanTime12h: formatTo12Hour(cp.adhanStr),
        jamaatTime12h: cp.jamaatStr.includes('AM') || cp.jamaatStr.includes('PM')
          ? cp.jamaatStr
          : formatTo12Hour(cp.jamaatStr),
        secondsRemaining: iqamahSecs,
        minutesRemaining: Math.floor(iqamahSecs / 60),
        secondsPart: iqamahSecs % 60,
        totalDurationSeconds,
        elapsedSeconds,
        progressPercent,
      };
      break;
    }
  }

  return {
    nextPrayerId: nextPrayer.id,
    nextPrayerNameEn: nextPrayer.nameEn,
    nextPrayerNameUr: nextPrayer.nameUr,
    nextTime12h: formatTo12Hour(nextPrayer.timeStr),
    nextJamaat12h: nextPrayer.jamaat,
    targetDate,
    secondsRemaining,
    currentPrayerId: currentPrayer.id,
    currentPrayerNameEn: currentPrayer.nameEn,
    currentPrayerNameUr: currentPrayer.nameUr,
    currentTime12h: formatTo12Hour(currentPrayer.timeStr),
    currentPrayerStartDate: currentPrayerDate,
    totalWindowSeconds,
    elapsedSeconds,
    progressPercent,
    iqamahCountdown: activeIqamah,
  };
}

// Helper to create a simulated Iqamah state for instant preview and demonstration
export function createSimulatedIqamahState(
  prayerId: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'jumma',
  secondsRemaining: number,
  times: PrayerTimesApiResponse,
  jamaatTimes: JamaatTimes,
  adminSettings?: AdminPrayerSettings
): IqamahCountdownState {
  const names: Record<string, { en: string; ur: string; ar: string }> = {
    fajr: { en: 'Fajr', ur: 'فجر', ar: 'الفَجْر' },
    dhuhr: { en: 'Dhuhr', ur: 'ظہر', ar: 'الظُّهْر' },
    jumma: { en: 'Juma (Friday)', ur: 'جمعۃ المبارک', ar: 'صَلَاة الجُمُعَة' },
    asr: { en: 'Asr', ur: 'عصر', ar: 'العَصْر' },
    maghrib: { en: 'Maghrib', ur: 'مغرب', ar: 'المَغْرِب' },
    isha: { en: 'Isha', ur: 'عشاء', ar: 'العِشَاء' },
  };

  const pName = names[prayerId] || names.asr;
  const totalDurationSeconds = 20 * 60; // 20 minutes typical window between Azan & Iqamah
  const isTimeForIqamah = secondsRemaining <= 0;
  const elapsed = Math.max(0, totalDurationSeconds - secondsRemaining);
  const progress = Math.min(100, Math.round((elapsed / totalDurationSeconds) * 100));

  let adhanStr = (times as any)[prayerId] || '05:00 PM';
  let jamaatStr = (jamaatTimes as any)[prayerId] || '05:00 PM';
  if (prayerId === 'jumma') {
    adhanStr = adminSettings?.jummaAzan || '12:50 PM';
    jamaatStr = jamaatTimes.jumma || '01:50 PM';
  }

  return {
    isIqamahPeriod: true,
    isTimeForIqamah,
    prayerId,
    prayerNameEn: pName.en,
    prayerNameUr: pName.ur,
    prayerNameAr: pName.ar,
    adhanTime12h: formatTo12Hour(adhanStr),
    jamaatTime12h:
      jamaatStr.includes('AM') || jamaatStr.includes('PM')
        ? jamaatStr
        : formatTo12Hour(jamaatStr),
    secondsRemaining: Math.max(0, secondsRemaining),
    minutesRemaining: Math.floor(Math.max(0, secondsRemaining) / 60),
    secondsPart: Math.max(0, secondsRemaining) % 60,
    totalDurationSeconds,
    elapsedSeconds: elapsed,
    progressPercent: progress,
    isSimulated: true,
  };
}
