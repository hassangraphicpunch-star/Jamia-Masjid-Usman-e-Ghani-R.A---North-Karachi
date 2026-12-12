import React, { useEffect, useState, useMemo } from 'react';
import { MoonStar, Calendar, Sparkles, Volume2, BookOpen } from 'lucide-react';
import { AdminPrayerSettings, Language } from '../types';
import { makeKarachiDate } from '../utils/karachiTime';

interface RamadanCountdownSectionProps {
  language: Language;
  adminSettings?: AdminPrayerSettings;
  onOpenWelcomeExperience?: () => void;
  onOpenRamadanModal?: () => void;
}

function parseExpectedDateYmd(dateStr?: string): { year: number; month: number; day: number } {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    const [y, m, d] = dateStr.trim().split('-').map((n) => parseInt(n, 10));
    if (y >= 2024 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return { year: y, month: m, day: d };
    }
  }
  return { year: 2027, month: 2, day: 8 };
}

function formatExpectedDateDisplay(dateStr: string | undefined, isUrdu: boolean): string {
  const { year, month, day } = parseExpectedDateYmd(dateStr);
  const enMonths = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const urMonths = [
    'جنوری',
    'فروری',
    'مارچ',
    'اپریل',
    'مئی',
    'جون',
    'جولائی',
    'اگست',
    'ستمبر',
    'اکتوبر',
    'نومبر',
    'دسمبر',
  ];
  if (isUrdu) {
    return `${day} ${urMonths[month - 1]} ${year}ء`;
  }
  return `${day} ${enMonths[month - 1]} ${year}`;
}

export const RamadanCountdownSection: React.FC<RamadanCountdownSectionProps> = ({
  language,
  adminSettings,
  onOpenWelcomeExperience,
  onOpenRamadanModal,
}) => {
  const isUrdu = language === 'ur';
  const countdownEnabled = adminSettings?.ramadanCountdownEnabled !== false;
  const isOfficiallyConfirmed =
    Boolean(adminSettings?.ramadanModeEnabled) ||
    adminSettings?.ramadanMoonSightingStatus === 'confirmed';

  const expectedDateStr = adminSettings?.ramadanExpectedDate || '2027-02-08';

  const targetDateMs = useMemo(() => {
    const { year, month, day } = parseExpectedDateYmd(expectedDateStr);
    // Start of expected Ramadan day at 00:00:00 Asia/Karachi (PKT UTC+05:00)
    return makeKarachiDate(year, month - 1, day, 0, 0, 0).getTime();
  }, [expectedDateStr]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (isOfficiallyConfirmed) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOfficiallyConfirmed]);

  // If Countdown is explicitly disabled by admin and official Ramadan mode is not active, hide section cleanly
  if (!countdownEnabled && !isOfficiallyConfirmed) {
    return null;
  }

  const diffSeconds = Math.max(0, Math.floor((targetDateMs - nowMs) / 1000));
  const days = Math.floor(diffSeconds / 86400);
  const hours = Math.floor((diffSeconds % 86400) / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;
  const hasReachedEstimatedDate = diffSeconds === 0 && !isOfficiallyConfirmed;

  const formattedExpectedDate = formatExpectedDateDisplay(expectedDateStr, isUrdu);

  const timeUnits = [
    {
      value: days.toString().padStart(2, '0'),
      labelEn: 'Days',
      labelUr: 'دن',
    },
    {
      value: hours.toString().padStart(2, '0'),
      labelEn: 'Hours',
      labelUr: 'گھنٹے',
    },
    {
      value: minutes.toString().padStart(2, '0'),
      labelEn: 'Minutes',
      labelUr: 'منٹ',
    },
    {
      value: seconds.toString().padStart(2, '0'),
      labelEn: 'Seconds',
      labelUr: 'سیکنڈ',
    },
  ];

  return (
    <section
      id="ramadan-countdown"
      className="relative py-6 sm:py-8 px-3 sm:px-6 bg-[#070d17] border-y border-amber-500/20 overflow-hidden"
    >
      {/* Subtle nocturnal mosque sky radial glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-20 left-1/4 w-72 h-72 rounded-full bg-amber-500/8 blur-3xl" />
        <div className="absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-emerald-600/10 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto">
        {isOfficiallyConfirmed ? (
          /* OFFICIAL RAMADAN MUBARAK GREETING STATE (Countdown Stopped Upon Official Moon Sighting) */
          <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0d192b] via-[#0c1b18] to-[#08101d] border border-amber-400/45 p-5 sm:p-8 shadow-2xl">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-start">
                {/* Glowing Crescent Moon Illustration */}
                <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-400/35">
                  <svg
                    viewBox="0 0 80 80"
                    className="w-14 h-14 sm:w-16 sm:h-16 ramadan-moon-float"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="ramadanMoonGoldActive" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fde68a" />
                        <stop offset="55%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#b45309" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M46 14C31.5 16.5 22 30 24.5 44.5C27 59 40.5 68.5 55 66C44.5 63.5 37 53.5 37.5 42C38 29.5 46 20 56 17C52.8 14.8 49.5 13.4 46 14Z"
                      fill="url(#ramadanMoonGoldActive)"
                    />
                    <circle cx="57" cy="28" r="2.2" fill="#fde68a" className="ramadan-star-twinkle" />
                    <circle cx="62" cy="40" r="1.5" fill="#fcd34d" className="ramadan-star-twinkle" />
                  </svg>
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {isUrdu
                        ? 'ماہِ رمضان المبارک کا چاند نظر آ گیا — رمضان المبارک شروع ہو چکا ہے'
                        : 'Ramadan Moon Officially Sighted — Ramadan Mubarak'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-center sm:justify-start gap-x-4 gap-y-1">
                    <h2 className="font-arabic text-2xl sm:text-3xl md:text-4xl font-bold text-amber-300">
                      رمضان المبارک
                    </h2>
                    <span className="font-arabic text-lg sm:text-xl text-emerald-200/95">
                      أَهْلًا وَسَهْلًا يَا شَهْرَ رَمَضَان
                    </span>
                  </div>

                  <p className="text-sm sm:text-base font-bold text-white">
                    {isUrdu
                      ? 'خوش آمدید، ماہِ رمضان المبارک — جامع مسجد عثمانِ غنی رضی اللہ عنہ'
                      : 'Welcome, O Month of Ramadan! • Ramadan 1448 AH (2027)'}
                  </p>
                  <p className="text-xs text-stone-300 max-w-2xl">
                    {isUrdu
                      ? 'اللہ تعالیٰ ہماری مسجد، ہمارے محلے اور پوری امتِ مسلمہ کو امن، رحمت اور مغفرت عطا فرمائے۔'
                      : 'May Allah bless our mosque, our community and the entire Ummah with peace, mercy and forgiveness.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
                {onOpenWelcomeExperience && (
                  <button
                    type="button"
                    id="btn-reopen-ramadan-welcome"
                    onClick={onOpenWelcomeExperience}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-amber-950/50 transition-all"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{isUrdu ? 'استقبالیہ و دعائے رمضان سنیں' : 'Open Welcome & Ramadan Dua'}</span>
                  </button>
                )}
                {onOpenRamadanModal && (
                  <button
                    type="button"
                    onClick={onOpenRamadanModal}
                    className="px-4 py-2.5 rounded-xl bg-emerald-950/90 hover:bg-emerald-900 text-emerald-200 border border-emerald-500/40 font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-emerald-400" />
                    <span>{isUrdu ? 'تقویمِ رمضان 2027' : 'Ramadan Timetable'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* PRE-RAMADAN LIVE COUNTDOWN SECTION */
          <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0b1322] via-[#0a141d] to-[#08120e] border border-amber-500/35 p-5 sm:p-7 md:p-8 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left / Heading & Crescent Moon */}
              <div className="lg:col-span-6 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 text-center sm:text-start">
                {/* Crescent Moon SVG Illustration */}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl bg-[#070d18] border border-amber-400/30 flex items-center justify-center shadow-inner">
                  <svg
                    viewBox="0 0 100 100"
                    className="w-20 h-20 sm:w-24 sm:h-24"
                    aria-label="Crescent Moon Illustration"
                  >
                    <defs>
                      <radialGradient id="moonHaloGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="rgba(251, 191, 36, 0.28)" />
                        <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
                      </radialGradient>
                      <linearGradient id="moonCrescentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fef3c7" />
                        <stop offset="50%" stopColor="#fbbf24" />
                        <stop offset="100%" stopColor="#d97706" />
                      </linearGradient>
                    </defs>
                    <circle cx="48" cy="50" r="42" fill="url(#moonHaloGrad)" />
                    {/* Subtle stars */}
                    <circle cx="70" cy="24" r="2" fill="#fde68a" className="ramadan-star-twinkle" />
                    <circle cx="78" cy="48" r="1.4" fill="#fef3c7" className="ramadan-star-twinkle" style={{ animationDelay: '1.8s' }} />
                    <circle cx="24" cy="24" r="1.3" fill="#fcd34d" className="ramadan-star-twinkle" style={{ animationDelay: '3.1s' }} />
                    {/* Mosque dome subtle horizon */}
                    <path
                      d="M14 82 H86 V78 H72 V70 C72 62 63 58 58 65 V78 H42 V64 C42 54 30 54 30 64 V78 H14 Z"
                      fill="#0e241d"
                      opacity="0.85"
                    />
                    <g className="ramadan-moon-float">
                      <path
                        d="M55 18C38 20.5 26.5 36.5 29.5 53.5C32.5 70.5 48.5 81.5 65.5 78.5C53 75.5 44.5 64 45 50.5C45.5 36.5 54.5 25.5 66 22C62.5 19.3 58.8 17.6 55 18Z"
                        fill="url(#moonCrescentGrad)"
                      />
                    </g>
                  </svg>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[11px] font-bold">
                    <MoonStar className="w-3.5 h-3.5" />
                    <span>Ramadan 2027</span>
                    <span className="text-amber-500/60">•</span>
                    <span>Asia/Karachi</span>
                  </div>

                  <h2 className="font-arabic text-2xl sm:text-3xl md:text-4xl font-bold text-amber-300 leading-snug">
                    رمضان المبارک ۱۴۴۸ ھ
                  </h2>

                  <p className="text-sm sm:text-base font-semibold text-white">
                    {isUrdu
                      ? 'رحمتوں، مغفرت اور برکتوں والا ماہِ رمضان المبارک قریب آ رہا ہے۔'
                      : 'The Blessed Month of Ramadan Is Approaching.'}
                  </p>
                  {isUrdu && (
                    <p className="text-xs text-stone-300">
                      The Blessed Month of Ramadan Is Approaching.
                    </p>
                  )}

                  {/* Expected Starting Date + Clear Provisional Label */}
                  <div className="pt-1 flex flex-col gap-1">
                    <div className="inline-flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-emerald-200 bg-emerald-950/70 border border-emerald-700/50 rounded-xl px-3 py-1.5 w-fit mx-auto sm:mx-0">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="text-stone-300">
                        {isUrdu ? 'متوقع آغازِ رمضان:' : 'Expected Ramadan Starting Date:'}
                      </span>
                      <span className="font-bold text-amber-300">{formattedExpectedDate}</span>
                    </div>
                    <p className="text-[11px] text-amber-200/80">
                      {isUrdu
                        ? 'نوٹ: یہ متوقع تاریخ ہے — رمضان کا باضابطہ آغاز سرکاری رویتِ ہلال کے اعلان سے مشروط ہوگا۔'
                        : 'Provisional, subject to official moon sighting. Ramadan begins only after official moon sighting confirmation.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right / Live 1-Second Days Hours Minutes Seconds Counter */}
              <div className="lg:col-span-6 space-y-3">
                <div className="grid grid-cols-4 gap-2 sm:gap-3" dir="ltr">
                  {timeUnits.map((unit) => (
                    <div
                      key={unit.labelEn}
                      className="rounded-2xl bg-[#070c16] border border-amber-500/30 p-2.5 sm:p-4 text-center shadow-inner"
                    >
                      <div className="font-mono tabular-nums text-2xl sm:text-3xl md:text-4xl font-extrabold text-amber-300 tracking-tight">
                        {unit.value}
                      </div>
                      <div className="mt-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-300">
                        {unit.labelEn}
                      </div>
                      <div className="text-[11px] font-urdu text-stone-400">
                        {unit.labelUr}
                      </div>
                    </div>
                  ))}
                </div>

                {hasReachedEstimatedDate && (
                  <div className="p-2.5 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs text-center font-semibold">
                    {isUrdu
                      ? 'متوقع تاریخ آ چکی ہے — مسجد انتظامیہ کی جانب سے چاند نظر آنے کی باضابطہ تصدیق کا انتظار ہے۔'
                      : 'Expected date reached — Awaiting official moon sighting confirmation from Masjid Administration.'}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2">
                  {onOpenRamadanModal && (
                    <button
                      type="button"
                      onClick={onOpenRamadanModal}
                      className="px-3.5 py-2 rounded-xl bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-600/50 text-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isUrdu ? 'رمضان 2027 تقویم دیکھیں' : 'View Ramadan 2027 Timetable'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
