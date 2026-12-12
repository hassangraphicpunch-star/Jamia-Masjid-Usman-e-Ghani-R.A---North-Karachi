import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Sunrise,
  Sun,
  SunMedium,
  Sunset,
  Moon,
  Sparkles,
  Calendar,
  RefreshCw,
  Printer,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Share2,
  ChevronRight,
  Info,
  ShieldCheck,
  Bell,
  Radio,
  Users,
  Smartphone,
  Play,
  RotateCcw,
  MoonStar,
  Flame,
  ShieldAlert,
  ChevronLeft,
  Compass,
  Timer,
  Hourglass,
  ArrowRight,
  CloudSun,
} from 'lucide-react';
import {
  Language,
  PrayerTimesApiResponse,
  AdminPrayerSettings,
  IqamahCountdownState,
  NextPrayerState,
  AllRestrictionsState,
  PrayerRestrictionStatus,
} from '../types';
import { KarachiWeatherData } from '../services/weatherService';
import { calculateMoonPhase } from '../services/astronomyService';
import {
  PRAYER_CALCULATION_METHODS,
} from '../data/prayerMethodsData';
import {
  formatTo12Hour,
  calculateJamaatTimes,
  MOSQUE_COORDINATES,
  createSimulatedIqamahState,
  evaluateZawalStatus,
  getAllPrayerRestrictions,
} from '../services/prayerService';
import {
  azanAudioEngine,
  AzanPlaybackState,
} from '../services/azanAudioService';
import { MOSQUE_INFO, DAILY_WISDOM } from '../data/mockData';
import {
  getAdjustedRamadanDay,
  RAMADAN_LOCATIONS,
  RAMADAN_DUAS,
  RamadanLocationConfig,
} from '../data/ramadan2027Data';
import { formatKarachiGregorianDate, getKarachiParts } from '../utils/karachiTime';

interface HeroPrayerTimesProps {
  language: Language;
  prayerData: PrayerTimesApiResponse;
  apiSource: 'ummah_api' | 'aladhan_api' | 'karachi_offline';
  isLoading: boolean;
  onRefresh: () => void;
  onOpenMonthlyModal: () => void;
  onOpenAdminModal?: () => void;
  onOpenAzanModal: (prayerId?: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => void;
  onOpenRamadanModal?: () => void;
  adminSettings?: AdminPrayerSettings;
  nextPrayer: NextPrayerState | {
    nextPrayerId: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    nextPrayerNameEn: string;
    nextPrayerNameUr: string;
    nextTime12h: string;
    nextJamaat12h: string;
    secondsRemaining: number;
    currentPrayerId: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    currentPrayerNameEn?: string;
    currentPrayerNameUr?: string;
    currentTime12h?: string;
    currentPrayerStartDate?: Date;
    totalWindowSeconds?: number;
    elapsedSeconds?: number;
    progressPercent?: number;
    iqamahCountdown?: IqamahCountdownState | null;
  };
  audioMuted: boolean;
  setAudioMuted: (muted: boolean) => void;
  simulatedIqamah?: IqamahCountdownState | null;
  onSetSimulatedIqamah?: (sim: IqamahCountdownState | null) => void;
  currentMethod?: string;
  onOpenMethodsModal?: () => void;
  weatherData?: KarachiWeatherData | null;
  onOpenWeatherModal?: () => void;
  onOpenMoonModal?: () => void;
}

export const HeroPrayerTimes: React.FC<HeroPrayerTimesProps> = ({
  language,
  prayerData,
  apiSource,
  isLoading,
  onRefresh,
  onOpenMonthlyModal,
  onOpenAdminModal,
  onOpenAzanModal,
  onOpenRamadanModal,
  adminSettings,
  nextPrayer,
  audioMuted,
  setAudioMuted,
  simulatedIqamah,
  onSetSimulatedIqamah,
  currentMethod = 'Karachi',
  onOpenMethodsModal,
  weatherData,
  onOpenWeatherModal,
  onOpenMoonModal,
}) => {
  const [copiedNotification, setCopiedNotification] = useState(false);
  const [playbackState, setPlaybackState] = useState<AzanPlaybackState>(() =>
    azanAudioEngine.getState()
  );
  const [showDemoControls, setShowDemoControls] = useState(false);
  const isUrdu = language === 'ur';

  // Dynamic astronomical calculation for Karachi (Transitions daily at Maghrib prayer)
  const hijriOffset = adminSettings?.hijriDateAdjustment || 0;
  const [liveMoon, setLiveMoon] = useState(() =>
    calculateMoonPhase(new Date(), { lat: 24.9961, lng: 67.0673 }, hijriOffset)
  );

  useEffect(() => {
    // Immediate update when adminSettings change
    setLiveMoon(calculateMoonPhase(new Date(), { lat: 24.9961, lng: 67.0673 }, hijriOffset));
    // Check every 30 seconds so the Islamic date and moon telemetry update automatically at Maghrib sunset
    const timer = setInterval(() => {
      setLiveMoon(calculateMoonPhase(new Date(), { lat: 24.9961, lng: 67.0673 }, hijriOffset));
    }, 30000);
    return () => clearInterval(timer);
  }, [hijriOffset]);

  // Determine effective Iqamah state (simulation overrides real live clock for demonstration)
  const effectiveIqamah =
    simulatedIqamah !== undefined
      ? simulatedIqamah
      : nextPrayer.iqamahCountdown || null;
  const isIqamahActive = !!effectiveIqamah && effectiveIqamah.isIqamahPeriod;

  // Listen to audio engine state
  React.useEffect(() => {
    const unsub = azanAudioEngine.subscribe((st) => setPlaybackState(st));
    return unsub;
  }, []);

  // Auto-trigger chime when Iqamah countdown hits zero
  const previousZeroRef = React.useRef(false);
  React.useEffect(() => {
    const isZero = effectiveIqamah?.isTimeForIqamah || false;
    if (isZero && !previousZeroRef.current && !audioMuted) {
      azanAudioEngine.playIqamahChime();
    }
    previousZeroRef.current = isZero;
  }, [effectiveIqamah?.isTimeForIqamah, audioMuted]);

  // Auto-trigger Azan when countdown reaches 0
  React.useEffect(() => {
    if (
      nextPrayer.secondsRemaining === 0 &&
      playbackState.autoPlayEnabled &&
      !audioMuted &&
      !playbackState.isPlaying &&
      nextPrayer.nextPrayerId !== 'sunrise'
    ) {
      azanAudioEngine.playPrayerAzan(
        nextPrayer.nextPrayerId as any,
        nextPrayer.nextPrayerNameEn,
        nextPrayer.nextPrayerNameUr
      );
    }
  }, [nextPrayer.secondsRemaining, playbackState.autoPlayEnabled, audioMuted, playbackState.isPlaying, nextPrayer.nextPrayerId]);

  // Calculate formatted times with custom admin settings overrides
  const jamaatTimes = calculateJamaatTimes(prayerData, adminSettings);

  // Ramadan State & Demo controls (never auto-declared from estimated provisional date)
  const isRamadanActive = Boolean(
    adminSettings?.ramadanModeEnabled ||
      adminSettings?.ramadanMoonSightingStatus === 'confirmed' ||
      adminSettings?.ramadanDemoMode
  );
  const [selectedRoza, setSelectedRoza] = useState<number>(() => adminSettings?.ramadanRozaNo || 1);
  const [selectedLocation, setSelectedLocation] = useState<string>('north_karachi');
  const [sirenPlaying, setSirenPlaying] = useState<'sehri' | 'iftar' | null>(null);

  // Synchronize when adminSettings update
  useEffect(() => {
    if (adminSettings?.ramadanRozaNo) {
      setSelectedRoza(adminSettings.ramadanRozaNo);
    }
  }, [adminSettings?.ramadanRozaNo]);

  // Compute Ramadan Day
  const ramadanDay = getAdjustedRamadanDay(selectedRoza, selectedLocation);

  // Sunrise & Zawal Prayer Restrictions Evaluation (Dynamic Daily for Karachi Hanafi)
  const zawalWindow = jamaatTimes.zawal || '12:12 PM - 12:28 PM';
  const [zawalInfo, setZawalInfo] = useState(() => evaluateZawalStatus(zawalWindow));
  const [restrictions, setRestrictions] = useState<AllRestrictionsState>(() =>
    getAllPrayerRestrictions(prayerData, zawalWindow, new Date())
  );

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setZawalInfo(evaluateZawalStatus(zawalWindow, now));
      setRestrictions(getAllPrayerRestrictions(prayerData, zawalWindow, now));
    };
    update();
    const timer = setInterval(update, 10000);
    return () => clearInterval(timer);
  }, [prayerData, zawalWindow]);

  // Auto trigger Sehri & Iftar Siren in Demo Mode at scheduled times
  const lastTriggeredSirenMinute = useRef<string>('');
  useEffect(() => {
    if (!adminSettings?.ramadanDemoMode || audioMuted || adminSettings.ramadanSirenSound === false) {
      return;
    }

    const interval = setInterval(() => {
      const kp = getKarachiParts(new Date());
      const hour12 = kp.hour % 12 === 0 ? 12 : kp.hour % 12;
      const ampm = kp.hour >= 12 ? 'PM' : 'AM';
      const current12h = `${hour12.toString().padStart(2, '0')}:${kp.minute.toString().padStart(2, '0')} ${ampm}`;

      if (lastTriggeredSirenMinute.current === current12h) return;

      if (current12h === ramadanDay.sehriEnd) {
        lastTriggeredSirenMinute.current = current12h;
        setSirenPlaying('sehri');
        azanAudioEngine.playSehriSiren(8);
        setTimeout(() => setSirenPlaying(null), 8000);
      } else if (current12h === ramadanDay.iftarTime) {
        lastTriggeredSirenMinute.current = current12h;
        setSirenPlaying('iftar');
        azanAudioEngine.playIftarSiren(8);
        setTimeout(() => setSirenPlaying(null), 8000);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [adminSettings?.ramadanDemoMode, adminSettings?.ramadanSirenSound, audioMuted, ramadanDay.sehriEnd, ramadanDay.iftarTime]);

  const handlePlaySiren = (type: 'sehri' | 'iftar') => {
    setSirenPlaying(type);
    azanAudioEngine.playRamadanSiren(type, 7);
    setTimeout(() => {
      setSirenPlaying(null);
    }, 7500);
  };

  const handleStopSiren = () => {
    setSirenPlaying(null);
  };

  // Time format helper
  const formatSeconds = (totalSecs: number) => {
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return {
      hours: hours.toString().padStart(2, '0'),
      minutes: mins.toString().padStart(2, '0'),
      seconds: secs.toString().padStart(2, '0'),
    };
  };

  const countdown = formatSeconds(nextPrayer.secondsRemaining);

  // Prayer Icon Helper
  const getPrayerIcon = (id: string) => {
    switch (id) {
      case 'fajr':
        return Sunrise;
      case 'sunrise':
        return Sparkles;
      case 'dhuhr':
        return Sun;
      case 'asr':
        return SunMedium;
      case 'maghrib':
        return Sunset;
      case 'isha':
      default:
        return Moon;
    }
  };

  // Helper for human-readable duration in English & Urdu
  const formatDurationHM = (totalSecs: number, isUr: boolean) => {
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    if (hours > 0) {
      return isUr
        ? `${hours} گھنٹہ${hours > 1 ? 'ے' : ''} ${mins} منٹ`
        : `${hours}h ${mins}m`;
    }
    return isUr ? `${mins} منٹ` : `${mins}m`;
  };

  // Safe prayer progress calculation between current prayer and next prayer
  const prayerProgress = React.useMemo(() => {
    const np = nextPrayer as any;
    if (
      typeof np.progressPercent === 'number' &&
      typeof np.elapsedSeconds === 'number' &&
      typeof np.totalWindowSeconds === 'number' &&
      np.currentPrayerNameEn
    ) {
      return {
        currentNameEn: np.currentPrayerNameEn,
        currentNameUr: np.currentPrayerNameUr || np.currentPrayerNameEn,
        currentTime12h: np.currentTime12h || '',
        nextNameEn: np.nextPrayerNameEn,
        nextNameUr: np.nextPrayerNameUr,
        nextTime12h: np.nextTime12h,
        totalWindowSeconds: np.totalWindowSeconds,
        elapsedSeconds: np.elapsedSeconds,
        secondsRemaining: np.secondsRemaining,
        progressPercent: np.progressPercent,
        currentPrayerId: np.currentPrayerId,
        nextPrayerId: np.nextPrayerId,
      };
    }

    const names: Record<string, { en: string; ur: string }> = {
      fajr: { en: 'Fajr', ur: 'فجر' },
      sunrise: { en: 'Sunrise', ur: 'طلوع آفتاب' },
      dhuhr: { en: 'Dhuhr', ur: 'ظہر' },
      asr: { en: 'Asr', ur: 'عصر' },
      maghrib: { en: 'Maghrib', ur: 'مغرب' },
      isha: { en: 'Isha', ur: 'عشاء' },
    };

    const curId = nextPrayer.currentPrayerId || 'fajr';
    const nxtId = nextPrayer.nextPrayerId || 'dhuhr';

    const getPrayerTime = (id: string): string => {
      switch (id) {
        case 'fajr': return formatTo12Hour(prayerData.fajr);
        case 'sunrise': return formatTo12Hour(prayerData.sunrise);
        case 'dhuhr': return formatTo12Hour(prayerData.dhuhr);
        case 'asr': return formatTo12Hour(prayerData.asr);
        case 'maghrib': return formatTo12Hour(prayerData.maghrib);
        case 'isha': return formatTo12Hour(prayerData.isha);
        default: return '';
      }
    };

    const totalSecs = Math.max(1, (nextPrayer.secondsRemaining || 0) + 3600);
    const elapsedSecs = Math.max(0, totalSecs - (nextPrayer.secondsRemaining || 0));
    const pct = Math.min(100, Math.max(0, Math.round((elapsedSecs / totalSecs) * 100)));

    return {
      currentNameEn: names[curId]?.en || curId,
      currentNameUr: names[curId]?.ur || curId,
      currentTime12h: getPrayerTime(curId),
      nextNameEn: nextPrayer.nextPrayerNameEn || names[nxtId]?.en || nxtId,
      nextNameUr: nextPrayer.nextPrayerNameUr || names[nxtId]?.ur || nxtId,
      nextTime12h: nextPrayer.nextTime12h,
      totalWindowSeconds: totalSecs,
      elapsedSeconds: elapsedSecs,
      secondsRemaining: nextPrayer.secondsRemaining,
      progressPercent: pct,
      currentPrayerId: curId,
      nextPrayerId: nxtId,
    };
  }, [nextPrayer, prayerData]);

  const handleTestIqamah = (seconds: number) => {
    if (onSetSimulatedIqamah) {
      const activeId =
        nextPrayer.nextPrayerId === 'sunrise' ? 'fajr' : nextPrayer.nextPrayerId;
      const sim = createSimulatedIqamahState(
        activeId as any,
        seconds,
        prayerData,
        jamaatTimes,
        adminSettings
      );
      onSetSimulatedIqamah(sim);
    }
  };

  const handleResetLive = () => {
    if (onSetSimulatedIqamah) {
      onSetSimulatedIqamah(null);
    }
  };

  // Prayer Cards Definitions
  const prayerCards = [
    {
      id: 'fajr' as const,
      nameEn: 'Fajr',
      nameUr: 'فجر',
      nameAr: 'الفَجْر',
      athan: formatTo12Hour(prayerData.fajr),
      jamaat: jamaatTimes.fajr,
      icon: Sunrise,
      color: 'from-sky-900/40 to-indigo-950/60',
      borderColor: 'border-sky-700/40',
      badgeColor: 'text-sky-300 bg-sky-950 border-sky-800',
      noteEn: 'Jamaat time: ' + jamaatTimes.fajr,
      noteUr: 'جماعت کا وقت: ' + jamaatTimes.fajr,
    },
    {
      id: 'sunrise' as const,
      nameEn: 'Sunrise (Ishraq)',
      nameUr: 'طلوع آفتاب / اشراق',
      nameAr: 'الشُّرُوق',
      athan: formatTo12Hour(prayerData.sunrise),
      jamaat: 'Ishraq: ' + jamaatTimes.ishraq,
      icon: Sparkles,
      color: 'from-amber-950/40 to-yellow-950/50',
      borderColor: 'border-amber-700/40',
      badgeColor: 'text-amber-300 bg-amber-950 border-amber-800',
      noteEn: 'Ishraq: ' + jamaatTimes.ishraq,
      noteUr: 'اشراق کا وقت: ' + jamaatTimes.ishraq,
    },
    {
      id: 'chasht' as const,
      nameEn: 'Chasht (Duha)',
      nameUr: 'صلوٰۃ الضحیٰ (چاشت)',
      nameAr: 'الضُّحَىٰ',
      athan: 'Ishraq + 20m',
      jamaat: jamaatTimes.chasht || '08:45 AM - 11:30 AM',
      icon: SunMedium,
      color: 'from-teal-950/40 to-emerald-950/50',
      borderColor: 'border-teal-700/40',
      badgeColor: 'text-teal-300 bg-teal-950 border-teal-800',
      noteEn: 'Sunnah Duha: ' + (jamaatTimes.chasht || '08:45 AM - 11:30 AM'),
      noteUr: 'نفل چاشت: 2 تا 12 رکعات سنت',
    },
    {
      id: 'dhuhr' as const,
      nameEn: 'Dhuhr',
      nameUr: 'ظہر',
      nameAr: 'الظُّهْر',
      athan: formatTo12Hour(prayerData.dhuhr),
      jamaat: jamaatTimes.dhuhr,
      icon: Sun,
      color: 'from-emerald-950/50 to-teal-950/60',
      borderColor: 'border-emerald-700/40',
      badgeColor: 'text-emerald-300 bg-emerald-950 border-emerald-800',
      noteEn: 'Jamaat time: ' + jamaatTimes.dhuhr,
      noteUr: 'جماعت کا وقت: ' + jamaatTimes.dhuhr,
    },
    {
      id: 'asr' as const,
      nameEn: 'Asr (Hanafi)',
      nameUr: 'عصر (حنفی)',
      nameAr: 'العَصْر',
      athan: formatTo12Hour(prayerData.asr),
      jamaat: jamaatTimes.asr,
      icon: SunMedium,
      color: 'from-orange-950/40 to-amber-950/60',
      borderColor: 'border-orange-700/40',
      badgeColor: 'text-orange-300 bg-orange-950 border-orange-800',
      noteEn: 'Jamaat time: ' + jamaatTimes.asr + ' (Hanafi)',
      noteUr: 'جماعت کا وقت: ' + jamaatTimes.asr,
    },
    {
      id: 'maghrib' as const,
      nameEn: 'Maghrib',
      nameUr: 'مغرب (افطار)',
      nameAr: 'المَغْرِب',
      athan: formatTo12Hour(prayerData.maghrib),
      jamaat: jamaatTimes.maghrib,
      icon: Sunset,
      color: 'from-rose-950/40 to-purple-950/60',
      borderColor: 'border-rose-700/40',
      badgeColor: 'text-rose-300 bg-rose-950 border-rose-800',
      noteEn: 'Jamaat: ' + jamaatTimes.maghrib,
      noteUr: 'جماعت: ' + jamaatTimes.maghrib,
    },
    {
      id: 'isha' as const,
      nameEn: 'Isha',
      nameUr: 'عشاء',
      nameAr: 'العِشَاء',
      athan: formatTo12Hour(prayerData.isha),
      jamaat: jamaatTimes.isha,
      icon: Moon,
      color: 'from-blue-950/40 to-slate-950/60',
      borderColor: 'border-blue-700/40',
      badgeColor: 'text-blue-300 bg-blue-950 border-blue-800',
      noteEn: 'Jamaat time: ' + jamaatTimes.isha,
      noteUr: 'جماعت کا وقت: ' + jamaatTimes.isha,
    },
  ];

  const handleShareSchedule = () => {
    const shareText = `🕌 Prayer Timetable - Jamia Masjid Usman-e-Ghani (R.A)\nST-11 Sector 5-A/1 North Karachi\n\nFajr: Athan ${formatTo12Hour(prayerData.fajr)} | Jamaat ${jamaatTimes.fajr}\nDhuhr: Athan ${formatTo12Hour(prayerData.dhuhr)} | Jamaat ${jamaatTimes.dhuhr}\nAsr: Athan ${formatTo12Hour(prayerData.asr)} | Jamaat ${jamaatTimes.asr}\nMaghrib: Athan ${formatTo12Hour(prayerData.maghrib)} | Jamaat ${jamaatTimes.maghrib}\nIsha: Athan ${formatTo12Hour(prayerData.isha)} | Jamaat ${jamaatTimes.isha}\nJumma: Azan 1 ${adminSettings?.jummaAzan || '12:50 PM'} | Bayan ${adminSettings?.jummaBayan || '01:10 PM'} | Azan 2 ${adminSettings?.jummaAzan2 || '01:40 PM'} | Khutbah ${adminSettings?.jummaKhutbah || '01:45 PM'} | Jamaat ${jamaatTimes.jumma}\n\nVerified Hanafi Karachi`;
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopiedNotification(true);
      setTimeout(() => setCopiedNotification(false), 3000);
    }
  };

  return (
    <section
      id="prayer-times"
      className="relative pt-6 pb-16 overflow-hidden bg-islamic-pattern border-b border-stone-800/80"
    >
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-emerald-600/10 via-emerald-950/5 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Optional Live Announcement Banner Configured via Admin Portal */}
        {adminSettings?.showAlertBanner && (
          <div className="mb-6 p-3 sm:p-4 rounded-xl bg-gradient-to-r from-amber-950/90 via-emerald-950 to-amber-950/90 border border-amber-500/50 shadow-lg text-amber-200 flex items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-amber-400 animate-bounce" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase bg-amber-900/60 px-2 py-0.5 rounded text-amber-300 font-bold border border-amber-700/60 mr-2">
                  {isUrdu ? 'اہم اعلان' : 'MOSQUE NOTICE'}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-white">
                  {isUrdu
                    ? adminSettings.alertBannerUr || adminSettings.alertBannerEn
                    : adminSettings.alertBannerEn || adminSettings.alertBannerUr}
                </span>
              </div>
            </div>
            {onOpenAdminModal && (
              <button
                onClick={onOpenAdminModal}
                className="text-[11px] font-bold text-amber-400 hover:text-white underline shrink-0"
              >
                {isUrdu ? 'تبدیل کریں' : 'Edit Notice'}
              </button>
            )}
          </div>
        )}

        {/* Top Islamic Calligraphy & Welcome Banner with Mosque Logo */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          {/* Mosque Logo with glowing gold/emerald border */}
          <div className="flex justify-center mb-3">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-1 bg-gradient-to-br from-amber-400 via-emerald-600 to-amber-500 shadow-xl shadow-emerald-950/80">
              <div className="w-full h-full rounded-[14px] overflow-hidden bg-stone-950 flex items-center justify-center">
                <img
                  src="/images/masjid_logo.jpg"
                  alt="Jamia Masjid Usman-e-Ghani Logo"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 mb-2 px-4 py-1 rounded-full bg-emerald-950/80 border border-emerald-700/50 shadow-inner">
            <span className="text-sm sm:text-base font-arabic text-amber-300 tracking-wider">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
          </div>

          {/* Mosque Entrance Dua from the Gate Archway */}
          <div className="mb-2">
            <span className="text-xs sm:text-sm font-arabic font-bold text-emerald-300/90 tracking-wide bg-stone-950/70 px-3.5 py-1 rounded-full border border-emerald-800/60 inline-block">
              اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ
            </span>
          </div>

          {/* Supervision Badge */}
          <div className="mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-emerald-300 text-xs font-bold shadow-md">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>{isUrdu ? 'زیرِ نگرانی: جماعتِ اسلامی کراچی' : 'Under the Supervision of Jamaat-e-Islami Karachi'}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-2">
            {isUrdu ? (
              <span className="font-urdu text-amber-300 block text-3xl sm:text-5xl py-1">
                {MOSQUE_INFO.nameUr}
              </span>
            ) : (
              <span>{MOSQUE_INFO.nameEn}</span>
            )}
          </h1>

          <p className="text-xs sm:text-sm text-stone-300 flex items-center justify-center gap-1.5 flex-wrap">
            <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold text-emerald-300">
              {isUrdu ? MOSQUE_INFO.addressUr : MOSQUE_INFO.addressEn}
            </span>
            <span className="text-stone-600 hidden sm:inline">•</span>
            {onOpenMethodsModal ? (
              <button
                id="btn-open-prayer-methods-pill"
                onClick={onOpenMethodsModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-700/70 hover:border-amber-400 text-amber-300 text-xs transition-all hover:scale-105 shadow-sm"
                title={isUrdu ? 'اوقاتِ نماز کا طریقہ کار دیکھیں' : 'View calculation methods'}
              >
                <Compass className="w-3 h-3 text-emerald-400" />
                <span>
                  {isUrdu
                    ? `${PRAYER_CALCULATION_METHODS[currentMethod]?.nameUr || currentMethod} (فجر ${PRAYER_CALCULATION_METHODS[currentMethod]?.fajr_angle || '18°'})`
                    : `${PRAYER_CALCULATION_METHODS[currentMethod]?.name || currentMethod} (${PRAYER_CALCULATION_METHODS[currentMethod]?.fajr_angle || '18°'})`}
                </span>
                <span className="text-[10px] text-stone-400 underline ml-0.5">
                  {isUrdu ? 'تبدیل / تفصیل' : 'Details'}
                </span>
              </button>
            ) : (
              <span className="text-amber-400/90 text-xs">
                {isUrdu ? 'فقہ حنفی (کراچی وقت)' : 'Hanafi Schedule (Karachi Method)'}
              </span>
            )}
          </p>

          {/* Karachi Live Weather Badge */}
          {weatherData && (
            <div className="mt-3 flex items-center justify-center">
              <button
                id="btn-hero-weather-badge"
                onClick={onOpenWeatherModal}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-900/90 hover:bg-stone-800 border border-emerald-600/70 hover:border-amber-400 text-stone-200 text-xs shadow-md shadow-emerald-950/40 transition-all hover:scale-105 group flex-wrap justify-center"
                title={isUrdu ? 'کراچی کا موسم، ہوا کا معیار اور مکمل تفصیلات' : 'View Complete Karachi Weather, AQI & Forecast'}
              >
                <CloudSun className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform shrink-0" />
                <span className="font-bold text-amber-300">
                  {isUrdu ? 'کراچی موسم:' : 'Karachi Weather:'}
                </span>
                <span className="font-mono font-black text-white text-sm">
                  {weatherData.current.temperature}°C
                </span>
                <span className="text-stone-400 text-[11px] font-mono">
                  ({isUrdu ? 'محسوس' : 'Feels'} ~{weatherData.current.apparentTemperature}°C)
                </span>
                <span className="text-stone-500 hidden sm:inline">•</span>
                <span className="text-emerald-300 hidden sm:inline font-medium">
                  {isUrdu ? weatherData.current.conditionUr : weatherData.current.conditionEn}
                </span>
                <span className="text-stone-500 hidden md:inline">•</span>
                <span className="text-stone-300 hidden md:inline text-[11px]">
                  {isUrdu ? `نمی: ${weatherData.current.relativeHumidity}%` : `Humidity: ${weatherData.current.relativeHumidity}%`}
                </span>
                <span className="text-stone-500 hidden md:inline">•</span>
                <span className="text-teal-300 hidden md:inline text-[11px]">
                  {isUrdu ? `ہوا: ${weatherData.current.windSpeed} km/h` : `Wind: ${weatherData.current.windSpeed} km/h`}
                </span>
                <span className="text-stone-500 hidden lg:inline">•</span>
                <span className="text-amber-400 hidden lg:inline text-[11px] font-mono">
                  AQI: {weatherData.airQuality?.aqi ?? 86}
                </span>
                <span className="text-stone-500 hidden xl:inline">•</span>
                <span className="text-amber-300 hidden xl:inline-flex items-center gap-1.5 text-[11px]" dir={isUrdu ? 'rtl' : 'ltr'}>
                  <Moon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-urdu font-bold text-amber-300">
                    {isUrdu ? `${liveMoon.hijriDate.day} ${liveMoon.hijriDate.month.ur}` : `${liveMoon.hijriDate.day} ${liveMoon.hijriDate.month.en}`}
                  </span>
                  <span className="text-stone-500">•</span>
                  <span className="font-mono text-emerald-300">
                    {isUrdu ? liveMoon.currentType.nameUr : liveMoon.currentType.nameEn}
                  </span>
                  <span className="text-stone-500">•</span>
                  <span className={liveMoon.isWaxing ? 'text-emerald-400 font-mono font-bold' : 'text-amber-400 font-mono font-bold'}>
                    {liveMoon.illumination}% {liveMoon.directionSymbol}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-600 text-emerald-300 text-[10px] font-bold group-hover:bg-emerald-900 transition-colors ml-1">
                  {isUrdu ? 'موسمیات و چاند کی تفصیلات ›' : 'Weather & Moon Details ›'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* HERO LIVE COUNTDOWN & NEXT PRAYER SPOTLIGHT CARD */}
        <div
          id="hero-next-prayer-banner"
          style={{
            backgroundImage: `linear-gradient(to bottom, rgba(6, 44, 30, 0.82), rgba(28, 25, 23, 0.90)), url(${
              adminSettings?.mediaSettings?.heroBannerImage || '/images/usman_ghani_masjid_interior.jpg'
            })`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
          className="mb-8 rounded-2xl bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-950/90 border border-emerald-600/40 p-5 sm:p-7 shadow-2xl shadow-emerald-950/50 relative overflow-hidden"
        >
          {/* Subtle Islamic Arch background decoration */}
          <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-400 to-transparent pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            
            {/* Left Col: Next Prayer Name & Jamaat Schedule / Iqamah Status */}
            <div className="lg:col-span-5 text-center lg:text-left space-y-2">
              {isIqamahActive ? (
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold uppercase tracking-wider shadow-md ${
                  effectiveIqamah.isTimeForIqamah
                    ? 'bg-amber-950/80 border-amber-500/80 text-amber-300 animate-pulse'
                    : 'bg-emerald-950/80 border-emerald-500/80 text-emerald-300'
                }`}>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      effectiveIqamah.isTimeForIqamah
                        ? 'bg-amber-400 animate-ping'
                        : 'bg-emerald-400 animate-ping'
                    }`}
                  />
                  <span>
                    {effectiveIqamah.isTimeForIqamah
                      ? isUrdu
                        ? 'باجماعت اقامت کا وقت!'
                        : 'Time for Iqamah (Congregation)!'
                      : isUrdu
                      ? 'اذان مکمل • وقتِ اقامت'
                      : 'Adhan Delivered • Iqamah Pending'}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {isUrdu ? 'اگلی نماز کا وقت' : 'Next Prayer Schedule'}
                </div>
              )}

              <div className="flex items-center justify-center lg:justify-start gap-4 pt-1">
                <div>
                  <h2 className="text-3xl sm:text-4xl font-black text-white">
                    {isIqamahActive
                      ? isUrdu
                        ? `نمازِ ${effectiveIqamah.prayerNameUr}`
                        : `${effectiveIqamah.prayerNameEn} Prayer`
                      : isUrdu
                      ? nextPrayer.nextPrayerNameUr
                      : nextPrayer.nextPrayerNameEn}
                  </h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {isUrdu ? 'جامع مسجد عثمان غنی میں باجماعت نماز' : 'Jamia Masjid Usman-e-Ghani Jamaat'}
                  </p>
                </div>
              </div>

              {/* Azan vs Jamaat comparison badge */}
              <div className="flex items-center justify-center lg:justify-start gap-3 pt-2">
                <div className="px-3.5 py-2 rounded-xl bg-stone-900/80 border border-stone-700 text-center">
                  <span className="text-[11px] text-stone-400 block uppercase">
                    {isUrdu ? 'وقت اذان' : 'Athan Time'}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-amber-300 font-mono">
                    {isIqamahActive ? effectiveIqamah.adhanTime12h : nextPrayer.nextTime12h}
                  </span>
                </div>

                {/* Jamaat Time Display */}
                <div
                  className={`px-3.5 py-2 rounded-xl text-center shadow-lg transition-all ${
                    isIqamahActive
                      ? 'bg-emerald-900/80 border-2 border-amber-400 ring-2 ring-amber-400/40 scale-105'
                      : 'bg-emerald-900/50 border border-emerald-600/60'
                  }`}
                >
                  <span className="text-[11px] text-emerald-300 block uppercase font-bold">
                    {isUrdu ? 'وقت جماعت (اقامت)' : 'Jamaat Time (Iqamah)'}
                  </span>
                  <span className="text-base sm:text-lg font-black text-amber-300 font-mono">
                    {isIqamahActive ? effectiveIqamah.jamaatTime12h : nextPrayer.nextJamaat12h}
                  </span>
                </div>
              </div>
            </div>

            {/* Middle Col: Live Seconds-Precision Countdown Timer or Iqamah Banner */}
            {isIqamahActive ? (
              effectiveIqamah.isTimeForIqamah ? (
                /* ZERO STATE: Time for Iqamah Notice */
                <div className="lg:col-span-4 flex flex-col items-center justify-center py-3 lg:border-x lg:border-stone-800/80 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center text-amber-300 shadow-lg shadow-amber-950/60 animate-bounce">
                    <Bell className="w-6 h-6" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-amber-200">
                    {isUrdu ? 'باجماعت نماز کا وقت ہو چکا ہے!' : 'IT IS TIME FOR IQAMAH!'}
                  </div>
                  <div className="text-sm font-arabic font-bold text-amber-300 tracking-wide">
                    « اسْتَوُوا وَاعْتَدِلُوا وَتَرَاصُّوا »
                  </div>
                  <div className="text-xs text-stone-300 max-w-xs leading-relaxed">
                    {isUrdu
                      ? 'برائے کرم صفیں سیدھی و برابر فرما لیں، خلا پُر کریں اور موبائل فون خاموش یا بند کر لیں۔'
                      : 'Straighten your rows, fill the gaps, and silence or switch off mobile phones.'}
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-600/70 text-emerald-300 text-xs font-bold animate-pulse">
                    <Users className="w-3.5 h-3.5" />
                    <span>{isUrdu ? 'جماعت کھڑی ہو رہی ہے' : 'Jamaat is Standing Now'}</span>
                  </div>
                </div>
              ) : (
                /* LIVE COUNTDOWN TO IQAMAH */
                <div className="lg:col-span-4 flex flex-col items-center justify-center py-2 lg:border-x lg:border-stone-800/80">
                  <span className="text-xs text-amber-300 uppercase tracking-widest font-bold mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    {isUrdu ? 'باقی ماندہ وقت برائے اقامت (جماعت)' : 'Live Countdown to Iqamah'}
                  </span>

                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Minutes */}
                    <div className="flex flex-col items-center">
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-stone-950/90 border border-amber-500/50 flex items-center justify-center text-2xl sm:text-3xl font-black text-amber-300 font-mono shadow-inner">
                        {effectiveIqamah.minutesRemaining.toString().padStart(2, '0')}
                      </div>
                      <span className="text-[10px] text-stone-400 mt-1 uppercase font-semibold">
                        {isUrdu ? 'منٹ' : 'Minutes'}
                      </span>
                    </div>

                    <span className="text-2xl font-bold text-amber-400 mb-4 animate-pulse">:</span>

                    {/* Seconds */}
                    <div className="flex flex-col items-center">
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-stone-950/90 border border-amber-500/50 flex items-center justify-center text-2xl sm:text-3xl font-black text-emerald-400 font-mono shadow-inner">
                        {effectiveIqamah.secondsPart.toString().padStart(2, '0')}
                      </div>
                      <span className="text-[10px] text-stone-400 mt-1 uppercase font-semibold">
                        {isUrdu ? 'سیکنڈ' : 'Seconds'}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar between Adhan and Iqamah */}
                  <div className="w-full max-w-xs mt-3 px-2">
                    <div className="w-full bg-stone-900/90 h-2 rounded-full overflow-hidden border border-emerald-700/50">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 rounded-full transition-all duration-1000"
                        style={{ width: `${effectiveIqamah.progressPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-stone-400 mt-1">
                      <span>{isUrdu ? 'اذان' : 'Adhan'}</span>
                      <span className="text-amber-300 font-bold">
                        {effectiveIqamah.progressPercent}% {isUrdu ? 'مکمل' : 'elapsed'}
                      </span>
                      <span>{isUrdu ? 'اقامت' : 'Iqamah'}</span>
                    </div>
                  </div>
                </div>
              )
            ) : (
              /* STANDARD COUNTDOWN TO ATHAN */
              <div className="lg:col-span-4 flex flex-col items-center justify-center py-2 lg:border-x lg:border-stone-800/80">
                <span className="text-xs text-stone-400 uppercase tracking-widest font-semibold mb-2">
                  {isUrdu ? 'باقی ماندہ وقت برائے اذان' : 'Countdown to Athan'}
                </span>

                <div className="flex items-center gap-1.5 sm:gap-3">
                  {/* Hours */}
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-stone-950/90 border border-emerald-500/40 flex items-center justify-center text-lg sm:text-2xl font-black text-amber-300 font-mono shadow-inner">
                      {countdown.hours}
                    </div>
                    <span className="text-[9px] sm:text-[10px] text-stone-400 mt-1 uppercase font-semibold">
                      {isUrdu ? 'گھنٹے' : 'Hours'}
                    </span>
                  </div>

                  <span className="text-xl sm:text-2xl font-bold text-emerald-500 mb-3 sm:mb-4 animate-pulse">:</span>

                  {/* Minutes */}
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-stone-950/90 border border-emerald-500/40 flex items-center justify-center text-lg sm:text-2xl font-black text-amber-300 font-mono shadow-inner">
                      {countdown.minutes}
                    </div>
                    <span className="text-[9px] sm:text-[10px] text-stone-400 mt-1 uppercase font-semibold">
                      {isUrdu ? 'منٹ' : 'Minutes'}
                    </span>
                  </div>

                  <span className="text-xl sm:text-2xl font-bold text-emerald-500 mb-3 sm:mb-4 animate-pulse">:</span>

                  {/* Seconds */}
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-stone-950/90 border border-emerald-500/40 flex items-center justify-center text-lg sm:text-2xl font-black text-emerald-400 font-mono shadow-inner">
                      {countdown.seconds}
                    </div>
                    <span className="text-[9px] sm:text-[10px] text-stone-400 mt-1 uppercase font-semibold">
                      {isUrdu ? 'سیکنڈ' : 'Seconds'}
                    </span>
                  </div>
                </div>

                {/* Visual Prayer Interval Progress Bar (Current Prayer -> Next Prayer) */}
                <div className="w-full max-w-xs mt-3.5 px-2">
                  <div className="flex justify-between items-center text-[11px] text-stone-300 font-medium mb-1.5">
                    <span className="flex items-center gap-1 text-emerald-400 truncate max-w-[125px]">
                      {React.createElement(getPrayerIcon(prayerProgress.currentPrayerId), {
                        className: 'w-3 h-3 text-emerald-400 shrink-0',
                      })}
                      <span className="truncate">
                        {isUrdu ? prayerProgress.currentNameUr : prayerProgress.currentNameEn}
                      </span>
                      {prayerProgress.currentTime12h && (
                        <span className="text-[10px] text-stone-400 font-mono hidden sm:inline">
                          ({prayerProgress.currentTime12h})
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-1 text-amber-300 font-bold shrink-0">
                      <span>{prayerProgress.progressPercent}%</span>
                      <span className="text-[9px] text-stone-400 font-normal">
                        {isUrdu ? 'مکمل' : 'elapsed'}
                      </span>
                    </span>
                    <span className="flex items-center gap-1 text-amber-300 truncate max-w-[125px] justify-end">
                      <span className="truncate">
                        {isUrdu ? prayerProgress.nextNameUr : prayerProgress.nextNameEn}
                      </span>
                      {React.createElement(getPrayerIcon(prayerProgress.nextPrayerId), {
                        className: 'w-3 h-3 text-amber-400 shrink-0',
                      })}
                    </span>
                  </div>

                  {/* Animated Progress Bar */}
                  <div
                    role="progressbar"
                    aria-valuenow={prayerProgress.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={
                      isUrdu
                        ? `نماز کا دورانیہ: ${prayerProgress.progressPercent}%`
                        : `Prayer Interval Progress: ${prayerProgress.progressPercent}%`
                    }
                    className="w-full bg-stone-900/90 h-2.5 rounded-full overflow-hidden border border-emerald-700/50 p-0.5 relative shadow-inner"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 rounded-full transition-all duration-1000 ease-out relative"
                      style={{ width: `${prayerProgress.progressPercent}%` }}
                    >
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-sm shadow-amber-300 animate-ping" />
                    </div>
                  </div>

                  {/* Elapsed and Remaining Details */}
                  <div className="flex justify-between items-center text-[10px] text-stone-400 mt-1.5 px-0.5">
                    <span className="text-emerald-300/90 flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5 text-emerald-400" />
                      <span>
                        {formatDurationHM(prayerProgress.elapsedSeconds, isUrdu)}{' '}
                        {isUrdu ? 'گزر چکے' : 'elapsed'}
                      </span>
                    </span>
                    <span className="text-amber-300/90 flex items-center gap-1">
                      <Timer className="w-2.5 h-2.5 text-amber-400" />
                      <span>
                        {formatDurationHM(prayerProgress.secondsRemaining, isUrdu)}{' '}
                        {isUrdu ? 'باقی' : 'left'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Right Col: Current Time & Date & API Sync details */}
            <div className="lg:col-span-3 text-center lg:text-right space-y-2" dir={isUrdu ? 'rtl' : 'ltr'}>
              <div className="p-3 rounded-xl bg-stone-950/60 border border-stone-800">
                <div className={`flex items-center justify-center ${isUrdu ? 'lg:justify-start' : 'lg:justify-end'} gap-1.5 text-xs text-stone-400 mb-1`} dir={isUrdu ? 'rtl' : 'ltr'}>
                  <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    {formatKarachiGregorianDate(new Date(), isUrdu ? 'ur' : 'en')}
                  </span>
                </div>
                <div className={`flex items-center justify-center ${isUrdu ? 'lg:justify-start' : 'lg:justify-end'} gap-1.5 flex-wrap`} dir={isUrdu ? 'rtl' : 'ltr'}>
                  <span className="text-amber-300 font-arabic text-base sm:text-lg font-bold">
                    {isUrdu ? liveMoon.hijriDate.formattedUr : liveMoon.hijriDate.formattedEn}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-950/90 text-emerald-300 border border-emerald-700/60 font-medium shrink-0">
                    {isUrdu ? 'مصدقہ اسلامی تاریخ' : 'Verified Hijri'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenMoonModal || onOpenWeatherModal}
                  className={`w-full flex items-center justify-center ${isUrdu ? 'lg:justify-start' : 'lg:justify-end'} gap-1.5 text-[11px] text-stone-300 hover:text-white transition-colors group/moon mt-0.5`}
                  title={isUrdu ? 'چاند کی تفصیلی صورتحال، روشن فیصد اور ماہانہ قمری کیلنڈر دیکھنے کے لیے کلک کریں' : 'Click to view Moon Phase & Monthly Calendar'}
                  dir={isUrdu ? 'rtl' : 'ltr'}
                >
                  <Moon className="w-3.5 h-3.5 text-amber-400 group-hover/moon:scale-110 transition-transform shrink-0" />
                  <span className="text-emerald-300 font-bold">{isUrdu ? liveMoon.currentType.nameUr : liveMoon.currentType.nameEn}</span>
                  <span className="text-stone-500">•</span>
                  <span className={`font-mono font-bold ${liveMoon.isWaxing ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {liveMoon.illumination}% {liveMoon.directionSymbol}
                  </span>
                  <span className="text-stone-400 text-[10px]">({isUrdu ? liveMoon.directionUr : (liveMoon.isWaxing ? 'Waxing' : 'Waning')})</span>
                </button>
              </div>

              {/* API status badge & Azan Controls */}
              <div className={`flex items-center justify-center ${isUrdu ? 'lg:justify-start' : 'lg:justify-end'} gap-2 text-[11px] flex-wrap`} dir={isUrdu ? 'rtl' : 'ltr'}>
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-800/80">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  {apiSource === 'ummah_api'
                    ? 'Ummah API Live'
                    : apiSource === 'aladhan_api'
                    ? 'Aladhan Karachi Synced'
                    : 'Karachi Hanafi Offline Engine'}
                </span>
                
                <button
                  id="btn-refresh-prayer-times"
                  onClick={onRefresh}
                  disabled={isLoading}
                  className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
                  title="Refresh timings from API"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
                </button>
              </div>

              {/* Azan Player Quick Action in Banner */}
              <div className="pt-1 flex items-center justify-center lg:justify-end gap-2">
                <button
                  id="hero-play-azan-btn"
                  onClick={() => {
                    if (playbackState.isPlaying) {
                      azanAudioEngine.stop();
                    } else {
                      azanAudioEngine.playPrayerAzan(
                        nextPrayer.nextPrayerId === 'sunrise' ? 'fajr' : nextPrayer.nextPrayerId,
                        nextPrayer.nextPrayerNameEn,
                        nextPrayer.nextPrayerNameUr
                      );
                    }
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-md ${
                    playbackState.isPlaying
                      ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                      : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white'
                  }`}
                >
                  <Volume2 className="w-4 h-4 text-amber-300" />
                  <span>
                    {playbackState.isPlaying
                      ? isUrdu
                        ? 'اذان روکیں (Stop)'
                        : 'Stop Adhan'
                      : isUrdu
                      ? 'صدائے اذان سنیں'
                      : 'Listen to Adhan'}
                  </span>
                </button>

                <button
                  id="hero-open-azan-modal-btn"
                  onClick={() =>
                    onOpenAzanModal(
                      nextPrayer.nextPrayerId === 'sunrise' ? 'fajr' : nextPrayer.nextPrayerId
                    )
                  }
                  className="p-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                  title="Open Azan & Voice Options"
                >
                  <Radio className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* PRAYER TIME INTERVAL ELAPSED & PROGRESS TRACK */}
          <div
            id="hero-prayer-progress-track"
            className="mt-6 p-4 rounded-xl bg-stone-950/80 border border-emerald-600/40 shadow-xl backdrop-blur-sm relative overflow-hidden"
          >
            {/* Top Row: Title, active interval badge & percentage */}
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                </span>
                <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                  <Timer className="w-4 h-4 text-amber-400" />
                  <span>
                    {isUrdu
                      ? 'اوقاتِ نماز کا عبوری ٹائم کاؤنٹر (گزشتہ وقت اور پیشرفت)'
                      : 'Prayer Time Interval Progress'}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Interval indicator pill */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-[11px] font-semibold text-emerald-300 shadow-sm">
                  <span className="flex items-center gap-1">
                    {React.createElement(getPrayerIcon(prayerProgress.currentPrayerId), {
                      className: 'w-3 h-3 text-emerald-400',
                    })}
                    <span>{isUrdu ? prayerProgress.currentNameUr : prayerProgress.currentNameEn}</span>
                  </span>
                  <ArrowRight className="w-3 h-3 text-amber-400 rtl:rotate-180" />
                  <span className="flex items-center gap-1 text-amber-300">
                    {React.createElement(getPrayerIcon(prayerProgress.nextPrayerId), {
                      className: 'w-3 h-3 text-amber-400',
                    })}
                    <span>{isUrdu ? prayerProgress.nextNameUr : prayerProgress.nextNameEn}</span>
                  </span>
                </div>

                {/* Percentage Badge */}
                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/60 text-amber-300 text-xs font-bold font-mono">
                  {prayerProgress.progressPercent}% {isUrdu ? 'مکمل' : 'elapsed'}
                </span>
              </div>
            </div>

            {/* The Main Wide Progress Track */}
            <div className="relative my-3">
              <div
                role="progressbar"
                aria-valuenow={prayerProgress.progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={
                  isUrdu
                    ? `نماز کا گزرا ہوا وقت: ${prayerProgress.progressPercent}%`
                    : `Prayer interval elapsed: ${prayerProgress.progressPercent}%`
                }
                className="w-full bg-stone-900 h-3 sm:h-3.5 rounded-full overflow-hidden border border-emerald-700/60 p-0.5 relative shadow-inner"
              >
                {/* 25%, 50%, 75% subtle milestone dividers */}
                <div className="absolute top-0 bottom-0 left-1/4 w-px bg-stone-700/50 pointer-events-none" />
                <div className="absolute top-0 bottom-0 left-2/4 w-px bg-stone-700/50 pointer-events-none" />
                <div className="absolute top-0 bottom-0 left-3/4 w-px bg-stone-700/50 pointer-events-none" />

                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 rounded-full transition-all duration-1000 ease-out relative shadow-sm"
                  style={{ width: `${prayerProgress.progressPercent}%` }}
                >
                  {/* Glowing end indicator bead */}
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white border border-amber-300 shadow-md shadow-amber-400/80 animate-pulse" />
                </div>
              </div>
            </div>

            {/* Bottom Metrics Cards: 4 Info Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
              {/* 1. Current Prayer Started */}
              <div className="p-2 sm:p-2.5 rounded-lg bg-stone-900/70 border border-stone-800/80 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-950/80 border border-emerald-700/60 flex items-center justify-center shrink-0 text-emerald-400">
                  {React.createElement(getPrayerIcon(prayerProgress.currentPrayerId), {
                    className: 'w-4 h-4',
                  })}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-stone-400 truncate">
                    {isUrdu ? 'موجودہ وقت کا آغاز' : 'Current Prayer Started'}
                  </div>
                  <div className="font-bold text-emerald-300 text-xs sm:text-sm font-mono truncate">
                    {isUrdu ? prayerProgress.currentNameUr : prayerProgress.currentNameEn}
                    {prayerProgress.currentTime12h ? ` (${prayerProgress.currentTime12h})` : ''}
                  </div>
                </div>
              </div>

              {/* 2. Time Elapsed */}
              <div className="p-2 sm:p-2.5 rounded-lg bg-stone-900/70 border border-emerald-800/40 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-950/80 border border-teal-700/60 flex items-center justify-center shrink-0 text-teal-400">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-teal-300/80 truncate">
                    {isUrdu ? 'گزشتہ وقت (Elapsed)' : 'Time Elapsed'}
                  </div>
                  <div className="font-bold text-white text-xs sm:text-sm font-mono truncate">
                    {formatDurationHM(prayerProgress.elapsedSeconds, isUrdu)}
                  </div>
                </div>
              </div>

              {/* 3. Time Remaining */}
              <div className="p-2 sm:p-2.5 rounded-lg bg-stone-900/70 border border-amber-800/40 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-700/60 flex items-center justify-center shrink-0 text-amber-400">
                  <Hourglass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-amber-300/80 truncate">
                    {isUrdu ? 'باقی ماندہ وقت (Remaining)' : 'Time Remaining'}
                  </div>
                  <div className="font-bold text-amber-300 text-xs sm:text-sm font-mono truncate">
                    {formatDurationHM(prayerProgress.secondsRemaining, isUrdu)}
                  </div>
                </div>
              </div>

              {/* 4. Next Prayer Begins */}
              <div className="p-2 sm:p-2.5 rounded-lg bg-stone-900/70 border border-stone-800/80 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-700/60 flex items-center justify-center shrink-0 text-amber-400">
                  {React.createElement(getPrayerIcon(prayerProgress.nextPrayerId), {
                    className: 'w-4 h-4',
                  })}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-stone-400 truncate">
                    {isUrdu ? 'اگلی نماز کا آغاز' : 'Next Prayer Begins'}
                  </div>
                  <div className="font-bold text-amber-300 text-xs sm:text-sm font-mono truncate">
                    {isUrdu ? prayerProgress.nextNameUr : prayerProgress.nextNameEn} ({prayerProgress.nextTime12h})
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* IQAMAH COUNTDOWN INTERACTIVE TEST & PREVIEW TOOLBAR */}
          <div className="mt-3 pt-3 border-t border-emerald-800/40 flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-amber-300/90 font-semibold">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{isUrdu ? 'اقامت کاؤنٹ ڈاؤن سسٹم:' : 'Iqamah Countdown System:'}</span>
              </span>
              {simulatedIqamah ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-600/80 text-amber-300 text-[10px] font-bold">
                  {isUrdu ? 'ڈیمو موڈ فعال ہے' : 'Demo Mode Active'}
                </span>
              ) : isIqamahActive ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-600/80 text-emerald-300 text-[10px] font-bold">
                  {isUrdu ? 'لائیو کلاک فعال ہے' : 'Live Clock Active'}
                </span>
              ) : (
                <span className="text-[11px] text-stone-400">
                  {isUrdu
                    ? 'اذان کے بعد خودکار طور پر لائیو کاؤنٹ ڈاؤن شروع ہوتا ہے'
                    : 'Automatically activates after Adhan until Jamaat'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                id="btn-test-iqamah-5m"
                onClick={() => handleTestIqamah(5 * 60)}
                className="px-2.5 py-1 rounded-lg bg-stone-900/90 hover:bg-emerald-900/60 border border-stone-700 hover:border-emerald-500 text-stone-300 hover:text-white transition-all text-[11px] font-medium"
                title="Simulate 5 minutes until Iqamah"
              >
                {isUrdu ? '5 منٹ کاؤنٹ ڈاؤن' : '5m Demo'}
              </button>

              <button
                id="btn-test-iqamah-1m"
                onClick={() => handleTestIqamah(60)}
                className="px-2.5 py-1 rounded-lg bg-stone-900/90 hover:bg-emerald-900/60 border border-stone-700 hover:border-emerald-500 text-stone-300 hover:text-white transition-all text-[11px] font-medium"
                title="Simulate 1 minute until Iqamah"
              >
                {isUrdu ? '1 منٹ' : '1m Demo'}
              </button>

              <button
                id="btn-test-iqamah-10s"
                onClick={() => handleTestIqamah(10)}
                className="px-2.5 py-1 rounded-lg bg-stone-900/90 hover:bg-amber-900/60 border border-stone-700 hover:border-amber-500 text-stone-300 hover:text-white transition-all text-[11px] font-medium"
                title="Simulate 10 seconds countdown to zero"
              >
                {isUrdu ? '10 سیکنڈ' : '10s Demo'}
              </button>

              <button
                id="btn-test-iqamah-zero"
                onClick={() => handleTestIqamah(0)}
                className="px-2.5 py-1 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-600 text-amber-200 transition-all text-[11px] font-bold flex items-center gap-1 shadow-sm"
                title="Simulate countdown reaching zero (Time for Iqamah)"
              >
                <Bell className="w-3 h-3 text-amber-300 animate-bounce" />
                <span>{isUrdu ? 'اقامت کا وقت (0:00)' : 'Time for Iqamah (0:00)'}</span>
              </button>

              <button
                id="btn-test-iqamah-chime"
                onClick={() => azanAudioEngine.playIqamahChime()}
                className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
                title="Test Iqamah Chime Audio"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              </button>

              {simulatedIqamah && (
                <button
                  id="btn-reset-iqamah-live"
                  onClick={handleResetLive}
                  className="px-2 py-1 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 transition-all text-[11px] font-bold flex items-center gap-1"
                  title="Return to real-time clock"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isUrdu ? 'لائیو وقت پر واپس' : 'Live Clock'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CONDITIONAL RAMADAN SEHRI & IFTAR BANNER / CARD (Only in Ramadan & Demo Mode) */}
        {isRamadanActive && (
          <div
            id="ramadan-hero-section"
            className="mb-6 rounded-2xl bg-gradient-to-r from-amber-950/70 via-stone-900 to-emerald-950/80 border-2 border-amber-500/50 p-4 sm:p-6 shadow-2xl relative overflow-hidden"
          >
            {/* Decorative background Islamic geometry glow */}
            <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 -mb-8 -ml-8 w-44 h-44 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

            {/* Header row */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-amber-500/30">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-inner">
                  <MoonStar className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                      <span>{isUrdu ? 'ماہِ رمضان المبارک ۱۴۴۸ھ - سحری و افطار شیڈول' : 'Ramadan Mubarak 1448 AH (2027) - Sehri & Iftar'}</span>
                    </h3>
                    {adminSettings?.ramadanDemoMode && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                        {isUrdu ? 'ڈیمو موڈ فعال ہے' : 'Ramadan Demo Mode'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-200/80 mt-0.5">
                    {isUrdu
                      ? `روزہ نمبر: ${ramadanDay.rozaNumber} • ${ramadanDay.hijriDate} • عشرہ: ${ramadanDay.ashra}`
                      : `Roza #${ramadanDay.rozaNumber} • ${ramadanDay.gregorianDate} • ${ramadanDay.hijriDate} (${ramadanDay.ashra})`}
                  </p>
                </div>
              </div>

              {/* Action Buttons & Selectors */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Roza / Date Selector */}
                <div className="flex items-center gap-1.5 bg-stone-950/80 px-2.5 py-1.5 rounded-xl border border-stone-800 text-xs">
                  <span className="text-stone-400 font-semibold">{isUrdu ? 'روزہ:' : 'Roza:'}</span>
                  <select
                    id="select-ramadan-roza-hero"
                    value={selectedRoza}
                    onChange={(e) => setSelectedRoza(parseInt(e.target.value, 10))}
                    aria-label={isUrdu ? 'روزہ کا انتخاب کریں' : 'Select Roza'}
                    className="bg-stone-900 text-amber-300 font-bold border border-amber-500/40 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-amber-400 cursor-pointer"
                  >
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((r) => (
                      <option key={r} value={r}>
                        {isUrdu ? `روزہ ${r}` : `Roza #${r}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Location / Zone Selector */}
                <div className="flex items-center gap-1.5 bg-stone-950/80 px-2.5 py-1.5 rounded-xl border border-stone-800 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  <select
                    id="select-ramadan-location-hero"
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    aria-label={isUrdu ? 'علاقے کا انتخاب کریں' : 'Select Location'}
                    className="bg-stone-900 text-stone-200 font-semibold border border-stone-700 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-400 cursor-pointer"
                  >
                    {RAMADAN_LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {isUrdu ? loc.nameUr : loc.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Button to Open Full Ramadan Calendar Modal */}
                {onOpenRamadanModal && (
                  <button
                    id="btn-open-full-ramadan-calendar"
                    onClick={onOpenRamadanModal}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-stone-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{isUrdu ? 'مکمل ۳۰ روزہ تقویم' : 'Full 30-Day Table'}</span>
                  </button>
                )}

              </div>
            </div>

            {/* Primary Timings Display Cards (Sehri & Iftar) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
              {/* SEHRI CARD */}
              <div className="p-4 rounded-xl bg-stone-950/80 border border-amber-500/40 relative flex flex-col justify-between shadow-inner">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Sunrise className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isUrdu ? 'وقتِ ختمِ سحری (صبح صادق)' : 'Sehri End Time (Subh Sadiq)'}</span>
                    </span>
                    <span className="text-xs text-stone-400 font-mono">
                      {ramadanDay.sehriWarning ? `احتیاطی سائرن: ${ramadanDay.sehriWarning}` : ''}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3 my-2">
                    <span className="text-3xl sm:text-4xl font-black text-amber-300 font-mono tracking-tight">
                      {ramadanDay.sehriEnd}
                    </span>
                    <span className="text-xs text-amber-200/90 font-medium">
                      {isUrdu ? '(سحری کا اختتام و آغازِ روزہ)' : '(Fast Begins)'}
                    </span>
                  </div>

                  <p className="text-[11px] text-stone-300 leading-relaxed font-arabic text-right mt-2 border-t border-stone-800/80 pt-2">
                    {RAMADAN_DUAS.sehri.arabic}
                  </p>
                  <p className="text-[10px] text-stone-400 italic">
                    {isUrdu ? RAMADAN_DUAS.sehri.urdu : RAMADAN_DUAS.sehri.english}
                  </p>
                </div>

                {/* Sehri Siren Trigger Buttons */}
                <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-stone-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>{isUrdu ? 'سائرن الارم:' : 'Siren Alarm:'}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      id="btn-play-sehri-siren"
                      onClick={() => handlePlaySiren('sehri')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all shadow-sm ${
                        sirenPlaying === 'sehri'
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'bg-amber-950/80 hover:bg-amber-900 text-amber-200 border border-amber-600/60'
                      }`}
                      title="Play Sehri warning siren"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{sirenPlaying === 'sehri' ? (isUrdu ? 'سائرن جاری ہے...' : 'Siren Active...') : (isUrdu ? 'سحری سائرن سنیں' : 'Sehri Siren')}</span>
                    </button>
                    {sirenPlaying && (
                      <button
                        onClick={handleStopSiren}
                        className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs"
                      >
                        {isUrdu ? 'بند کریں' : 'Stop'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* IFTAR CARD */}
              <div className="p-4 rounded-xl bg-stone-950/80 border border-emerald-500/40 relative flex flex-col justify-between shadow-inner">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Sunset className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isUrdu ? 'وقتِ افطار (غروبِ آفتاب)' : 'Iftar Time (Sunset / Fast Breaking)'}</span>
                    </span>
                    <span className="text-xs text-stone-400 font-mono">
                      {isUrdu ? 'اذانِ مغرب کے ساتھ' : 'With Maghrib Adhan'}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3 my-2">
                    <span className="text-3xl sm:text-4xl font-black text-emerald-400 font-mono tracking-tight">
                      {ramadanDay.iftarTime}
                    </span>
                    <span className="text-xs text-emerald-300/90 font-medium">
                      {isUrdu ? '(افطار و اذانِ مغرب)' : '(Fast Breaking Time)'}
                    </span>
                  </div>

                  <p className="text-[11px] text-emerald-200/90 leading-relaxed font-arabic text-right mt-2 border-t border-stone-800/80 pt-2">
                    {RAMADAN_DUAS.iftar.arabic}
                  </p>
                  <p className="text-[10px] text-stone-400 italic">
                    {isUrdu ? RAMADAN_DUAS.iftar.urdu : RAMADAN_DUAS.iftar.english}
                  </p>
                </div>

                {/* Iftar Siren Trigger Buttons */}
                <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-stone-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-400" />
                    <span>{isUrdu ? 'افطار سائرن:' : 'Iftar Siren:'}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      id="btn-play-iftar-siren"
                      onClick={() => handlePlaySiren('iftar')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all shadow-sm ${
                        sirenPlaying === 'iftar'
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 border border-emerald-600/60'
                      }`}
                      title="Play Iftar siren"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{sirenPlaying === 'iftar' ? (isUrdu ? 'افطار سائرن جاری...' : 'Siren Active...') : (isUrdu ? 'افطار سائرن سنیں' : 'Iftar Siren')}</span>
                    </button>
                    {sirenPlaying && (
                      <button
                        onClick={handleStopSiren}
                        className="px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs"
                      >
                        {isUrdu ? 'بند کریں' : 'Stop'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Location adjustment note */}
            <div className="pt-2 border-t border-stone-800/70 flex items-center justify-between gap-2 flex-wrap text-xs text-stone-400">
              <div className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  {isUrdu
                    ? 'جامع مسجد عثمان غنی سیکٹر 5-اے/1 اور نارتھ کراچی کے لیے معیاری اوقات، دیگر علاقوں کے لیے متعلقہ فرق خودکار لاگو ہوتا ہے۔'
                    : 'Standard timings for Sector 5-A/1 North Karachi. Location offsets update automatically.'}
                </span>
              </div>
              <div className="text-[11px] text-amber-300/90 font-medium">
                {isUrdu ? 'سائرن الرٹ خودکار مقررہ وقت پر بجتا ہے' : 'Siren automatically sounds at exact Sehri & Iftar times'}
              </div>
            </div>
          </div>
        )}

        {/* PROMINENT DAILY PRAYER RESTRICTIONS: SUNRISE & ZAWAL (ممنوعہ اوقاتِ نماز) */}
        <div
          id="prayer-restrictions-section"
          className="mb-6 rounded-3xl bg-gradient-to-b from-stone-900/90 via-stone-950 to-stone-950 border border-stone-800 p-4 sm:p-5 lg:p-6 shadow-xl space-y-4"
        >
          {/* Header & Badges */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-800/80">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-950/80 border border-rose-700/60 text-rose-300 text-xs font-bold">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  <span>{isUrdu ? 'ممنوعہ اوقاتِ نماز (فقہ حنفی)' : 'Prohibited Prayer Times (Hanafi Fiqh)'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-600/60 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{isUrdu ? 'روزانہ خودکار شمسی حساب برائے کراچی' : 'Daily Solar Calculation for Karachi'}</span>
                </span>
              </div>
              <h4 className="text-base sm:text-xl font-black text-white mt-1.5 flex items-center gap-2">
                <span>{isUrdu ? 'طلوعِ آفتاب و وقتِ زوال کی شرعی پابندیاں' : 'Sunrise & Zawal Prayer Restrictions'}</span>
              </h4>
              <p className="text-xs text-stone-300 mt-0.5">
                {isUrdu
                  ? 'جامعہ دارالعلوم کراچی کے فقہی معیار کے مطابق: طلوعِ آفتاب (12 منٹ) اور استواء آفتاب تا آغازِ ظہر (15 منٹ) نماز، قضا اور سجدۂ تلاوت پڑھنا مکروہِ تحریمی ہے۔'
                  : 'Hanafi standard (Jamia Darul Uloom Karachi): Offering Salah (Fard, Qada, Nafl) and Sajdah Tilawat is strictly prohibited during sunrise (~12m) and solar noon until Dhuhr (~15m).'}
              </p>
            </div>

            {/* Overall Live Restriction Summary Badge */}
            {restrictions.activeRestriction ? (
              <div className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-600/90 border border-rose-400 text-white font-extrabold text-xs shadow-lg animate-pulse">
                <AlertCircle className="w-4 h-4" />
                <span>
                  {isUrdu
                    ? `⚠️ پابندی جاری ہے (${restrictions.activeRestriction.minutesRemaining} منٹ باقی)`
                    : `⚠️ ${restrictions.activeRestriction.statusLabelEn} (${restrictions.activeRestriction.minutesRemaining}m left)`}
                </span>
              </div>
            ) : restrictions.approachingRestriction ? (
              <div className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-500 text-amber-300 font-bold text-xs">
                <Hourglass className="w-4 h-4 text-amber-400 animate-spin" />
                <span>
                  {isUrdu
                    ? `مکروہ وقت قریب ہے (${restrictions.approachingRestriction.minutesUntilStart} منٹ بعد)`
                    : `${restrictions.approachingRestriction.statusLabelEn} in ${restrictions.approachingRestriction.minutesUntilStart}m`}
                </span>
              </div>
            ) : (
              <div className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-emerald-300 font-bold text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isUrdu ? 'مباح وقت (نماز جائز ہے)' : 'Regular Time (Salah Permitted)'}</span>
              </div>
            )}
          </div>

          {/* ACTIVE RESTRICTION URGENT BANNER (Only shown when a restriction is active) */}
          {restrictions.activeRestriction && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-950/90 border-2 border-rose-500 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-100 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-900 border border-rose-400 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-black text-white">
                    {isUrdu ? restrictions.activeRestriction.shortNoticeUr : restrictions.activeRestriction.shortNoticeEn}
                  </div>
                  <div className="text-xs text-rose-200 mt-0.5">
                    {isUrdu
                      ? `${restrictions.activeRestriction.timeWindowStr} کے دوران ہر قسم کی نماز اور سجدۂ تلاوت پڑھنا ممنوع ہے۔`
                      : `Salah and Sajdah Tilawat are strictly prohibited during ${restrictions.activeRestriction.timeWindowStr}.`}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right sm:text-center px-3 py-1 bg-rose-900/80 rounded-lg border border-rose-400/60">
                <span className="block text-[10px] text-rose-200 uppercase tracking-wider font-bold">
                  {restrictions.activeRestriction.statusLabelEn}
                </span>
                <span className="font-mono text-sm font-black text-white">
                  {restrictions.activeRestriction.minutesRemaining} {isUrdu ? 'منٹ باقی' : 'mins left'}
                </span>
              </div>
            </div>
          )}

          {/* SEPARATE NOTICES GRID: 1. SUNRISE RESTRICTION & 2. ZAWAL RESTRICTION */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {/* 1. SUNRISE RESTRICTION CARD */}
            <div
              className={`rounded-2xl border p-3.5 sm:p-4.5 transition-all ${
                restrictions.sunrise.isActive
                  ? 'bg-rose-950/80 border-rose-500 ring-2 ring-rose-500/50 shadow-lg'
                  : restrictions.sunrise.isApproaching
                  ? 'bg-amber-950/50 border-amber-600/70'
                  : 'bg-stone-900/60 border-stone-800 hover:border-stone-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      restrictions.sunrise.isActive
                        ? 'bg-rose-900 border-rose-400 text-rose-200 animate-pulse'
                        : 'bg-stone-950 border-stone-800 text-amber-400'
                    }`}
                  >
                    <Sunrise className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="font-black text-sm sm:text-base text-white">
                      {isUrdu ? '1. طلوعِ آفتاب (Sunrise)' : '1. Sunrise (Tuloo-e-Aftab)'}
                    </h5>
                    <span className="text-[11px] text-stone-400 block font-mono">
                      {isUrdu ? 'ایک نیزہ بلندی (~12 منٹ)' : 'Spear Height Ascend (~12 mins)'}
                    </span>
                  </div>
                </div>

                {/* Status Badge */}
                <div>
                  {restrictions.sunrise.isActive ? (
                    <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white font-extrabold text-[10px] uppercase tracking-wider shadow animate-pulse inline-block">
                      Restriction Active
                    </span>
                  ) : restrictions.sunrise.hasEnded ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-950/90 border border-emerald-600/70 text-emerald-300 font-bold text-[10px] inline-block">
                      {isUrdu ? 'Restriction Ended (ختم)' : 'Restriction Ended'}
                    </span>
                  ) : restrictions.sunrise.isApproaching ? (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500 text-amber-300 font-bold text-[10px] inline-block">
                      {isUrdu ? `قریب ہے (${restrictions.sunrise.minutesUntilStart}m)` : `Approaching in ${restrictions.sunrise.minutesUntilStart}m`}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-stone-800 border border-stone-700 text-stone-300 font-bold text-[10px] inline-block">
                      {isUrdu ? 'آئندہ کل' : 'Upcoming Tomorrow'}
                    </span>
                  )}
                </div>
              </div>

              {/* Required Prominent Notice */}
              <div className="mt-3 p-2.5 rounded-xl bg-stone-950/80 border border-stone-800/90 space-y-1">
                <div className="text-xs sm:text-sm font-bold text-amber-300 flex items-center justify-between gap-2">
                  <span>{isUrdu ? 'طلوعِ آفتاب: نماز پڑھنا منع ہے۔' : 'Sunrise: Namaz parhna  mana hai.'}</span>
                  <span className="text-[10px] font-mono text-stone-400 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800 shrink-0">
                    Hanafi
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-800/70">
                  <span className="text-stone-400">{isUrdu ? 'ممنوعہ وقفہ (PKT):' : 'Prohibited Window (PKT):'}</span>
                  <span className="font-mono font-black text-rose-300 tracking-wide text-xs sm:text-sm">
                    {restrictions.sunrise.timeWindowStr}
                  </span>
                </div>
              </div>

              {/* Fiqh Explanation & Ishraq Transition */}
              <p className="text-[11px] text-stone-400 mt-2 leading-relaxed">
                {isUrdu
                  ? 'طلوع کے وقت سے 12 منٹ تک نماز و سجدہ مکروہِ تحریمی ہے۔ اس کے اختتام پر صلاۃ الاشراق جائز ہو جاتی ہے۔'
                  : 'Salah is prohibited from the moment sunrise begins for 12 minutes until the sun rises a spear height. Ishraq Salah becomes permissible immediately after.'}
              </p>
            </div>

            {/* 2. ZAWAL RESTRICTION CARD */}
            <div
              className={`rounded-2xl border p-3.5 sm:p-4.5 transition-all ${
                restrictions.zawal.isActive
                  ? 'bg-rose-950/80 border-rose-500 ring-2 ring-rose-500/50 shadow-lg'
                  : restrictions.zawal.isApproaching
                  ? 'bg-amber-950/50 border-amber-600/70'
                  : 'bg-stone-900/60 border-stone-800 hover:border-stone-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      restrictions.zawal.isActive
                        ? 'bg-rose-900 border-rose-400 text-rose-200 animate-pulse'
                        : 'bg-stone-950 border-stone-800 text-amber-400'
                    }`}
                  >
                    <Sun className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="font-black text-sm sm:text-base text-white">
                      {isUrdu ? '2. وقتِ زوال (Istiwa-e-Shams)' : '2. Zawal (Solar Noon / Istiwa)'}
                    </h5>
                    <span className="text-[11px] text-stone-400 block font-mono">
                      {isUrdu ? 'استواء تا آغازِ ظہر (~15 منٹ)' : 'Midday Zenith until Dhuhr (~15 mins)'}
                    </span>
                  </div>
                </div>

                {/* Status Badge */}
                <div>
                  {restrictions.zawal.isActive ? (
                    <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white font-extrabold text-[10px] uppercase tracking-wider shadow animate-pulse inline-block">
                      Restriction Active
                    </span>
                  ) : restrictions.zawal.hasEnded ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-950/90 border border-emerald-600/70 text-emerald-300 font-bold text-[10px] inline-block">
                      {isUrdu ? 'Restriction Ended (ختم)' : 'Restriction Ended'}
                    </span>
                  ) : restrictions.zawal.isApproaching ? (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500 text-amber-300 font-bold text-[10px] inline-block">
                      {isUrdu ? `قریب ہے (${restrictions.zawal.minutesUntilStart}m)` : `Approaching in ${restrictions.zawal.minutesUntilStart}m`}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-stone-800 border border-stone-700 text-stone-300 font-bold text-[10px] inline-block">
                      {isUrdu ? 'آئندہ وقت' : 'Upcoming'}
                    </span>
                  )}
                </div>
              </div>

              {/* Required Prominent Notice */}
              <div className="mt-3 p-2.5 rounded-xl bg-stone-950/80 border border-stone-800/90 space-y-1">
                <div className="text-xs sm:text-sm font-bold text-amber-300 flex items-center justify-between gap-2">
                  <span>{isUrdu ? 'وقتِ زوال: نماز پڑھنا منع ہے۔' : 'Zawal: Namaz parhna  mana hai.'}</span>
                  <span className="text-[10px] font-mono text-stone-400 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800 shrink-0">
                    Hanafi
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-800/70">
                  <span className="text-stone-400">{isUrdu ? 'ممنوعہ وقفہ (PKT):' : 'Prohibited Window (PKT):'}</span>
                  <span className="font-mono font-black text-rose-300 tracking-wide text-xs sm:text-sm">
                    {restrictions.zawal.timeWindowStr}
                  </span>
                </div>
              </div>

              {/* Fiqh Explanation & Dhuhr Entry */}
              <p className="text-[11px] text-stone-400 mt-2 leading-relaxed">
                {isUrdu
                  ? 'استواء آفتاب کے وقت نماز مکروہِ تحریمی ہے۔ جیسے ہی وقتِ ظہر داخل ہوتا ہے، زوال ختم اور نمازِ ظہر جائز ہو جاتی ہے۔'
                  : 'Calculated dynamically daily from Karachi solar coordinates. When Dhuhr begins, Zawal restriction ends and Zuhr Salah becomes valid.'}
              </p>
            </div>
          </div>
        </div>

        {/* PRIMARY PRAYER TIMETABLE 7-CARD GRID (Including Chasht) */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
            <div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-400" />
                <span>{isUrdu ? 'آج کے نماز کے اوقات و باجماعت شیڈول' : 'Today’s Prayer Timings & Jamaat Schedule'}</span>
              </h3>
              <p className="text-xs text-stone-400 mt-0.5">
                {isUrdu
                  ? 'جامع مسجد عثمان غنی، سیکٹر 5-اے/1 نارتھ کراچی (فقہ حنفی)'
                  : 'ST-11 Sector 5-A/1 North Karachi (Karachi Hanafi Standard)'}
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Ramadan Calendar Button */}
              {onOpenRamadanModal && (
                <button
                  id="btn-open-ramadan-modal-hero"
                  onClick={onOpenRamadanModal}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/50 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  title="Open full Ramadan 2027 Timetable"
                >
                  <MoonStar className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isUrdu ? 'تقویمِ رمضان' : 'Ramadan 2027'}</span>
                </button>
              )}

              {/* Azan Voice Modal Button */}
              <button
                id="btn-open-azan-modal-hero"
                onClick={() => onOpenAzanModal()}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/50 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                title="Play Adhan & View Post-Adhan Dua"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                <span>{isUrdu ? 'صدائے اذان و دعا' : 'Adhan Voice & Dua'}</span>
              </button>

              {/* Admin Portal Edit Button */}
              {onOpenAdminModal && (
                <button
                  id="btn-open-admin-portal-hero"
                  onClick={onOpenAdminModal}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/50 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  title="Edit Namaz & Jamaat Times"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isUrdu ? 'اوقات ایڈٹ کریں (Admin)' : 'Edit Namaz Times'}</span>
                </button>
              )}

              {/* Prayer Calculation Methods Modal Button */}
              {onOpenMethodsModal && (
                <button
                  id="btn-open-prayer-methods-table-header"
                  onClick={onOpenMethodsModal}
                  className="px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-amber-300 border border-emerald-700/80 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                  title="View Prayer Calculation Methods"
                >
                  <Compass className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isUrdu ? 'طریقۂ حساب (Methods)' : 'Calculation Methods'}</span>
                </button>
              )}

              <button
                id="btn-share-prayer-times"
                onClick={handleShareSchedule}
                className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>{copiedNotification ? (isUrdu ? 'کاپی ہو گیا!' : 'Copied!') : (isUrdu ? 'شیڈول شیئر کریں' : 'Share Timings')}</span>
              </button>

              <button
                id="btn-open-monthly-schedule"
                onClick={onOpenMonthlyModal}
                className="px-3 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/80 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isUrdu ? 'ماہانہ ٹائم ٹیبل' : 'Monthly Table'}</span>
              </button>

              {/* Prominent Ramadan 30-Day Timetable & Download Button */}
              {onOpenRamadanModal && (
                <button
                  id="btn-open-ramadan-timetable"
                  onClick={onOpenRamadanModal}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-950/40 ring-1 ring-amber-300"
                  title="Ramadan Calendar & Downloads"
                >
                  <Moon className="w-3.5 h-3.5 fill-stone-950" />
                  <span>{isUrdu ? 'تقویمِ رمضان (تمام نمازیں و ڈاؤن لوڈ)' : 'Ramadan Calendar & Download'}</span>
                </button>
              )}

            </div>
          </div>

          {/* Cards Grid - 1 column on <360px, 2 columns on mobile, 7 columns on xl */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5 sm:gap-3">
            {prayerCards.map((p, pIdx) => {
              const isIqamahThis = isIqamahActive && effectiveIqamah?.prayerId === p.id;
              const isNext = nextPrayer.nextPrayerId === p.id && !isIqamahThis;
              const isCurrent = nextPrayer.currentPrayerId === p.id && !isNext && !isIqamahThis;
              const IconComp = p.icon;
              const isThisPlaying =
                playbackState.isPlaying && playbackState.activePrayerId === p.id;
              const isLastOddCard = pIdx === prayerCards.length - 1 && prayerCards.length % 2 !== 0;

              return (
                <div
                  key={p.id}
                  id={`prayer-card-${p.id}`}
                  className={`relative rounded-2xl p-3 sm:p-4 transition-all duration-300 bg-gradient-to-b ${p.color} border ${
                    isLastOddCard ? 'col-span-1 min-[360px]:col-span-2 sm:col-span-2 md:col-span-3 lg:col-span-2 xl:col-span-1' : ''
                  } ${
                    isIqamahThis
                      ? 'border-amber-400 ring-2 ring-amber-400/60 scale-[1.03] shadow-2xl shadow-amber-950/50'
                      : isNext
                      ? 'border-amber-400 ring-2 ring-amber-400/30 scale-[1.02] shadow-xl shadow-amber-950/30'
                      : isCurrent
                      ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                      : `${p.borderColor} hover:border-emerald-500/50`
                  }`}
                >
                  {/* Status Indicator Pill */}
                  {isIqamahThis ? (
                    <div
                      className={`absolute -top-2.5 right-3 px-2 py-0.5 rounded-full font-extrabold text-[10px] uppercase tracking-wider shadow-md ${
                        effectiveIqamah.isTimeForIqamah
                          ? 'bg-amber-400 text-stone-950 animate-bounce'
                          : 'bg-emerald-400 text-stone-950 animate-pulse'
                      }`}
                    >
                      {effectiveIqamah.isTimeForIqamah
                        ? isUrdu
                          ? 'وقتِ جماعت!'
                          : 'Time for Iqamah!'
                        : isUrdu
                        ? `اقامت: ${effectiveIqamah.minutesRemaining}:${effectiveIqamah.secondsPart.toString().padStart(2, '0')}`
                        : `Iqamah: ${effectiveIqamah.minutesRemaining}:${effectiveIqamah.secondsPart.toString().padStart(2, '0')}`}
                    </div>
                  ) : isNext ? (
                    <div className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 font-extrabold text-[10px] uppercase tracking-wider shadow-md animate-bounce">
                      {isUrdu ? 'اگلی نماز' : 'Next Prayer'}
                    </div>
                  ) : null}

                  {/* Header: Icon, Arabic Calligraphy & Quick Play Azan */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-9 h-9 rounded-xl bg-stone-900/80 border border-stone-700/60 flex items-center justify-center">
                      <IconComp className="w-5 h-5 text-amber-300" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.id !== 'sunrise' && p.id !== 'chasht' && (
                        <button
                          onClick={() => {
                            if (isThisPlaying) {
                              azanAudioEngine.stop();
                            } else {
                              azanAudioEngine.playPrayerAzan(
                                p.id as any,
                                p.nameEn + ' Azan',
                                'اذانِ ' + p.nameUr
                              );
                            }
                          }}
                          className={`p-1 rounded-md transition-colors ${
                            isThisPlaying
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'bg-stone-900/80 hover:bg-emerald-700 text-stone-300 hover:text-white border border-stone-700/50'
                          }`}
                          title={isThisPlaying ? 'Stop Azan' : 'Play Azan'}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="font-arabic text-stone-300 text-sm font-semibold">
                        {p.nameAr}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-white mb-0.5">
                      {isUrdu ? p.nameUr : p.nameEn}
                    </h4>
                  </div>

                  {/* Athan Time */}
                  <div className="mt-3 pt-2.5 border-t border-stone-800/80 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-stone-400">{isUrdu ? 'اذان:' : 'Athan:'}</span>
                      <span className="font-bold text-white font-mono">{p.athan}</span>
                    </div>

                    {/* Jamaat Time */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-400 font-semibold">{isUrdu ? 'جماعت:' : 'Jamaat:'}</span>
                      <span className="font-extrabold text-amber-300 font-mono bg-stone-950/60 px-1.5 py-0.5 rounded border border-amber-500/30">
                        {p.jamaat}
                      </span>
                    </div>
                  </div>

                  {/* Micro Note */}
                  <div className="mt-2.5 pt-2 border-t border-stone-800/40 text-[10px] text-stone-400 line-clamp-1">
                    {isUrdu ? p.noteUr : p.noteEn}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FRIDAY JUMMA SPECIAL BANNER */}
        <div
          id="jumma-special-schedule"
          className="rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-950 to-stone-900 border border-amber-500/40 p-4 sm:p-5 shadow-lg relative overflow-hidden"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <span className="text-2xl font-arabic text-amber-300 font-bold">ج</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base sm:text-lg font-bold text-white">
                    {isUrdu ? 'جمعۃ المبارک باجماعت شیڈول' : 'Friday Juma’ah Congregation Schedule'}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold uppercase">
                    Weekly Special
                  </span>
                </div>
                <p className="text-xs text-stone-300 mt-0.5">
                  {isUrdu
                    ? (adminSettings?.jummaKhateebUr
                        ? `خطیب: ${adminSettings.jummaKhateebUr} | امام: حضرت مولانا ہدایت اللہ صاحب`
                        : 'خطیب: حضرت مولانا یونس منصوری صاحب | امام: حضرت مولانا ہدایت اللہ صاحب')
                    : (adminSettings?.jummaKhateebEn
                        ? `Khatib: ${adminSettings.jummaKhateebEn} | Imam: Maulana Hidayatullah`
                        : 'Khatib: Maulana Younus Mansori | Imam: Maulana Hidayatullah')}
                </p>
              </div>
            </div>

            {/* Friday Timetable Badges (Azan 1, Bayan, Azan 2, Khutbah & Jamaat) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              <div className="p-2 rounded-lg bg-stone-950/80 border border-stone-800">
                <span className="block text-[10px] text-stone-400 uppercase">
                  {isUrdu ? 'اذانِ اول' : '1st Athan'}
                </span>
                <span className="font-bold text-stone-200 font-mono">
                  {adminSettings?.jummaAzan || '12:50 PM'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-stone-950/80 border border-stone-800">
                <span className="block text-[10px] text-stone-400 uppercase">
                  {isUrdu ? 'درس / بیان' : 'Urdu Bayan'}
                </span>
                <span className="font-bold text-amber-300 font-mono">
                  {adminSettings?.jummaBayan || '01:10 PM'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-stone-950/80 border border-stone-800">
                <span className="block text-[10px] text-stone-400 uppercase">
                  {isUrdu ? 'اذانِ ثانی' : '2nd Athan'}
                </span>
                <span className="font-bold text-amber-200 font-mono">
                  {adminSettings?.jummaAzan2 || '01:40 PM'}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-stone-950/80 border border-stone-800">
                <span className="block text-[10px] text-stone-400 uppercase">
                  {isUrdu ? 'عربی خطبہ' : 'Khutbah'}
                </span>
                <span className="font-bold text-stone-200 font-mono">
                  {adminSettings?.jummaKhutbah || '01:45 PM'}
                </span>
              </div>

              <div className="col-span-2 sm:col-span-1 p-2 rounded-lg bg-emerald-900/60 border border-emerald-600 shadow-sm">
                <span className="block text-[10px] text-emerald-300 uppercase font-semibold">
                  {isUrdu ? 'جمعہ جماعت' : 'Jumma Jamaat'}
                </span>
                <span className="font-extrabold text-white font-mono">
                  {adminSettings?.jummaJamaat || '01:50 PM'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Community Quick Facilities Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-stone-300">
              {isUrdu ? '10 KV سولر (16 پلیٹس)' : '10 KV Solar (16 Plates)'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-stone-300">
              {isUrdu ? 'کشادہ و ہوا دار ہالز' : 'Spacious Prayer Halls'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-stone-300">
              {isUrdu ? 'کشادہ و صاف وضو خانہ' : 'Spacious Wudu Khana'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-stone-300">
              {isUrdu ? 'اسلامی دارالمطالعہ و کتب خانہ' : 'Islamic Library & Study'}
            </span>
          </div>
        </div>

      </div>
    </section>
  );
};
