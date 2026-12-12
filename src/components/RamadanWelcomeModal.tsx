import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  MoonStar,
  Sparkles,
  AlertCircle,
  Loader2,
  Calendar,
} from 'lucide-react';
import { Language } from '../types';

interface RamadanWelcomeModalProps {
  isOpen: boolean;
  language: Language;
  audioUrl: string;
  audioTitle?: string;
  isPreview?: boolean;
  onDismiss: () => void;
  onOpenRamadanCalendar?: () => void;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export const RamadanWelcomeModal: React.FC<RamadanWelcomeModalProps> = ({
  isOpen,
  language,
  audioUrl,
  audioTitle = 'Abdul Rahman Al-Sudais — Ramadan Dua',
  isPreview = false,
  onDismiss,
  onOpenRamadanCalendar,
}) => {
  const isUrdu = language === 'ur';
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [hasEntered, setHasEntered] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);

  const effectiveAudioUrl = audioUrl?.trim() || '/audio/ramadan-dua.mp3';

  // Reset state cleanly whenever modal opens or audio source changes
  useEffect(() => {
    if (!isOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setHasEntered(false);
      setHasEnded(false);
      setCurrentTime(0);
      setAudioError(null);
      return;
    }

    const audio = audioRef.current;
    if (audio) {
      audio.volume = isMuted ? 0 : volume;
      audio.load();
    }
  }, [isOpen, effectiveAudioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Escape key closes overlay cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const startPlaybackFromGesture = async (restart = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    setHasEnded(false);
    if (restart) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
    try {
      setIsLoadingAudio(true);
      audio.volume = isMuted ? 0 : volume;
      await audio.play();
      setIsPlaying(true);
    } catch (err: any) {
      console.warn('[RamadanWelcomeModal] Playback notice:', err);
      setIsPlaying(false);
      setAudioError(
        isUrdu
          ? 'آڈیو چلانے کے لیے نیچے پلے بٹن دبائیں۔'
          : 'Tap Play below to start listening to the Ramadan Dua.'
      );
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleEnterExperience = () => {
    setHasEntered(true);
    void startPlaybackFromGesture(false);
  };

  const handleTogglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void startPlaybackFromGesture(hasEnded);
    }
  };

  const handleReplay = () => {
    void startPlaybackFromGesture(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    if (audioRef.current && Number.isFinite(newTime)) {
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
      setHasEnded(false);
    }
  };

  const handleClose = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    onDismiss();
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      id="ramadan-welcome-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Ramadan Mubarak Welcome Experience"
      className="fixed inset-0 z-50 bg-[#040812]/98 backdrop-blur-md overflow-y-auto overflow-x-hidden flex items-center justify-center p-3 sm:p-6"
    >
      {/* Persistent Audio Element (Exact Unmodified MP3 / Custom Upload, plays once cleanly) */}
      <audio
        ref={audioRef}
        src={effectiveAudioUrl}
        preload="metadata"
        loop={false}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
          setIsLoadingAudio(false);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onCanPlay={() => setIsLoadingAudio(false)}
        onWaiting={() => setIsLoadingAudio(true)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => {
          setIsPlaying(true);
          setIsLoadingAudio(false);
          setAudioError(null);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setHasEnded(true);
        }}
        onError={() => {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          setAudioError(
            isUrdu
              ? 'دعائے رمضان کی آڈیو فائل لوڈ نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔'
              : 'Could not load the Ramadan Dua audio file. Please retry.'
          );
        }}
      />

      {/* Peaceful Cinematic Night-Sky Islamic Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Soft Golden Ambient Glows */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full bg-amber-500/12 blur-3xl" />
        <div className="absolute bottom-0 inset-x-0 h-56 bg-gradient-to-t from-emerald-950/45 via-emerald-950/10 to-transparent" />

        {/* Subtle Islamic Geometric Pattern Overlay */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.06]" aria-hidden="true">
          <defs>
            <pattern id="ramadanWelcomeLattice" width="72" height="72" patternUnits="userSpaceOnUse">
              <path
                d="M36 4 L44 28 L68 36 L44 44 L36 68 L28 44 L4 36 L28 28 Z"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="0.9"
              />
              <circle cx="36" cy="36" r="10" fill="none" stroke="#10b981" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#ramadanWelcomeLattice)" />
        </svg>

        {/* Subtle Twinkling Stars */}
        {[
          { top: '9%', left: '12%', delay: '0s', size: 2.5 },
          { top: '14%', left: '84%', delay: '1.2s', size: 2.2 },
          { top: '22%', left: '24%', delay: '2.4s', size: 1.8 },
          { top: '18%', left: '70%', delay: '0.7s', size: 2.0 },
          { top: '34%', left: '8%', delay: '3.1s', size: 1.7 },
          { top: '32%', left: '91%', delay: '1.9s', size: 2.3 },
          { top: '52%', left: '15%', delay: '2.7s', size: 1.5 },
          { top: '48%', left: '86%', delay: '0.4s', size: 1.8 },
        ].map((star, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-amber-200 ramadan-star-twinkle"
            style={{
              top: star.top,
              left: star.left,
              width: `${star.size * 2}px`,
              height: `${star.size * 2}px`,
              animationDelay: star.delay,
              boxShadow: '0 0 8px rgba(253, 230, 138, 0.7)',
            }}
          />
        ))}

        {/* Left & Right Swaying Ramadan Lanterns (Desktop & Tablet) */}
        <svg
          viewBox="0 0 60 160"
          className="hidden sm:block absolute top-0 left-6 md:left-14 w-12 md:w-16 h-36 opacity-80 ramadan-lantern-sway"
          aria-hidden="true"
        >
          <line x1="30" y1="0" x2="30" y2="54" stroke="#d97706" strokeWidth="1.5" />
          <path d="M22 54 H38 L44 68 L30 108 L16 68 Z" fill="rgba(245, 158, 11, 0.16)" stroke="#fbbf24" strokeWidth="1.6" />
          <circle cx="30" cy="76" r="5" fill="#fde68a" opacity="0.85" />
          <path d="M24 108 H36 L30 118 Z" fill="#b45309" />
        </svg>

        <svg
          viewBox="0 0 60 160"
          className="hidden sm:block absolute top-0 right-6 md:right-14 w-12 md:w-16 h-40 opacity-80 ramadan-lantern-sway"
          style={{ animationDelay: '2.2s' }}
          aria-hidden="true"
        >
          <line x1="30" y1="0" x2="30" y2="62" stroke="#d97706" strokeWidth="1.5" />
          <path d="M22 62 H38 L44 76 L30 116 L16 76 Z" fill="rgba(245, 158, 11, 0.16)" stroke="#fbbf24" strokeWidth="1.6" />
          <circle cx="30" cy="84" r="5" fill="#fde68a" opacity="0.85" />
          <path d="M24 116 H36 L30 126 Z" fill="#b45309" />
        </svg>

        {/* Subtle Floating Golden Particles */}
        {[
          { bottom: '18%', left: '22%', delay: '0s' },
          { bottom: '24%', left: '48%', delay: '3.2s' },
          { bottom: '16%', left: '74%', delay: '1.6s' },
          { bottom: '32%', left: '35%', delay: '5.1s' },
          { bottom: '28%', left: '63%', delay: '7.4s' },
        ].map((p, idx) => (
          <span
            key={idx}
            className="absolute w-1.5 h-1.5 rounded-full bg-amber-300/60 ramadan-particle-float"
            style={{ bottom: p.bottom, left: p.left, animationDelay: p.delay }}
          />
        ))}

        {/* Peaceful Mosque Silhouette Along Horizon */}
        <svg
          viewBox="0 0 1200 160"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-24 sm:h-32 opacity-35"
          aria-hidden="true"
        >
          <path
            d="M0 160 V132 H120 V110 C120 96 145 96 145 110 V132 H260 V90 L268 45 L276 90 V132 H420 V112 C420 75 510 75 510 112 V132 H540 V98 C540 52 660 52 660 98 V132 H690 V112 C690 75 780 75 780 112 V132 H924 V90 L932 45 L940 90 V132 H1055 V110 C1055 96 1080 96 1080 110 V132 H1200 V160 Z"
            fill="#071e17"
          />
        </svg>
      </div>

      {/* Main Content Card */}
      <div className="relative z-10 w-full max-w-3xl my-auto rounded-3xl bg-gradient-to-b from-[#0b1424]/95 via-[#091518]/95 to-[#08101c]/95 border border-amber-400/40 shadow-2xl shadow-black/90 p-5 sm:p-8 md:p-10 text-center space-y-6 ramadan-fade-up">
        {/* Top Bar: Preview Badge + Close Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
            <MoonStar className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {isPreview
                ? isUrdu
                  ? 'ایڈمن پیش نظارہ (Preview Mode)'
                  : 'Admin Preview Mode'
                : isUrdu
                ? 'جامع مسجد عثمانِ غنی رضی اللہ عنہ'
                : 'Jamia Masjid Usman-e-Ghani R.A.'}
            </span>
          </div>

          <button
            type="button"
            id="btn-close-ramadan-welcome"
            onClick={handleClose}
            className="p-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700 transition-colors"
            aria-label={isUrdu ? 'بند کریں' : 'Close Ramadan Welcome Screen'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crescent Moon Centerpiece */}
        <div className="flex justify-center">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-500/10 border border-amber-400/35 flex items-center justify-center shadow-inner">
            <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16 ramadan-moon-float" aria-hidden="true">
              <defs>
                <linearGradient id="welcomeMoonGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef3c7" />
                  <stop offset="55%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              <path
                d="M46 14C31.5 16.5 22 30 24.5 44.5C27 59 40.5 68.5 55 66C44.5 63.5 37 53.5 37.5 42C38 29.5 46 20 56 17C52.8 14.8 49.5 13.4 46 14Z"
                fill="url(#welcomeMoonGold)"
              />
              <circle cx="58" cy="27" r="2.2" fill="#fde68a" className="ramadan-star-twinkle" />
            </svg>
          </div>
        </div>

        {/* Required Headings & Multilingual Messages */}
        <div className="space-y-3">
          <h1 className="font-arabic text-4xl sm:text-5xl md:text-6xl font-bold text-amber-300 tracking-wide">
            رمضان المبارک
          </h1>

          <p
            dir="rtl"
            className="font-arabic text-xl sm:text-2xl md:text-3xl text-emerald-200 leading-relaxed"
          >
            أَهْلًا وَسَهْلًا يَا شَهْرَ رَمَضَان
          </p>

          <div className="space-y-1.5 pt-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Welcome, O Month of Ramadan!
            </h2>
            <p dir="rtl" className="font-urdu text-lg sm:text-xl font-bold text-amber-200">
              خوش آمدید، ماہِ رمضان المبارک
            </p>
          </div>

          <p className="text-xs sm:text-sm text-stone-300 max-w-xl mx-auto leading-relaxed pt-1">
            May Allah bless our mosque, our community and the entire Ummah with peace, mercy and forgiveness.
          </p>
          {isUrdu && (
            <p dir="rtl" className="font-urdu text-xs sm:text-sm text-emerald-200/90 max-w-xl mx-auto">
              اللہ تعالیٰ ہماری مسجد، ہمارے محلے اور پوری امتِ مسلمہ کو امن، رحمت اور مغفرت عطا فرمائے۔
            </p>
          )}
        </div>

        {/* Entry CTA vs Custom Islamic Dua Audio Player */}
        {!hasEntered ? (
          <div className="pt-2 space-y-3">
            <button
              type="button"
              id="btn-enter-ramadan-experience"
              onClick={handleEnterExperience}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-black text-sm sm:text-base tracking-wide shadow-xl shadow-amber-950/60 transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>ENTER RAMADAN EXPERIENCE</span>
            </button>
            <div>
              <button
                type="button"
                onClick={handleClose}
                className="text-xs text-stone-400 hover:text-stone-200 underline underline-offset-4 transition-colors"
              >
                {isUrdu ? 'ویب سائٹ پر جائیں' : 'Continue to Mosque Website'}
              </button>
            </div>
          </div>
        ) : (
          /* CUSTOM ISLAMIC AUDIO PLAYER FOR RAMADAN DUA */
          <div
            id="ramadan-dua-audio-player"
            dir="ltr"
            className="rounded-2xl bg-[#060c17]/95 border border-amber-500/35 p-4 sm:p-5 text-left space-y-4 shadow-inner"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div>
                <p className="text-sm sm:text-base font-bold text-amber-300">
                  Listen to the beautiful Ramadan Dua.
                </p>
                <p className="text-xs text-stone-400 mt-0.5">{audioTitle}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950 border border-emerald-700/60 text-[11px] font-semibold text-emerald-300 w-fit">
                {isPlaying
                  ? isUrdu
                    ? 'چل رہی ہے'
                    : 'Playing'
                  : hasEnded
                  ? isUrdu
                    ? 'دعا مکمل ہو گئی'
                    : 'Completed'
                  : isUrdu
                  ? 'روکا گیا'
                  : 'Paused'}
              </span>
            </div>

            {audioError && (
              <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{audioError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void startPlaybackFromGesture(false)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Progress Bar & Time Readout */}
            <div className="space-y-1.5">
              <div className="relative flex items-center">
                <input
                  type="range"
                  aria-label="Ramadan Dua playback progress"
                  min={0}
                  max={duration || 56}
                  step={0.1}
                  value={Math.min(currentTime, duration || 56)}
                  onChange={handleSeek}
                  className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-stone-800 accent-amber-400"
                  style={{
                    background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${progressPercent}%, #1f2937 ${progressPercent}%, #1f2937 100%)`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-stone-400">
                <span>{formatAudioTime(currentTime)}</span>
                <span>{duration > 0 ? formatAudioTime(duration) : '--:--'}</span>
              </div>
            </div>

            {/* Play / Pause, Replay, and Volume Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-ramadan-dua-play-pause"
                  onClick={handleTogglePlayPause}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition-colors"
                >
                  {isLoadingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>{isPlaying ? 'Pause' : hasEnded ? 'Play Again' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  id="btn-ramadan-dua-replay"
                  onClick={handleReplay}
                  className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                  <span>Replay</span>
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-2 bg-stone-900/90 border border-stone-800 rounded-xl px-3 py-1.5">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute volume' : 'Mute volume'}
                  className="text-amber-300 hover:text-amber-200 transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Audio volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const nextVol = parseFloat(e.target.value);
                    setVolume(nextVol);
                    if (nextVol > 0 && isMuted) setIsMuted(false);
                  }}
                  className="w-20 sm:w-24 h-1.5 rounded-lg appearance-none cursor-pointer bg-stone-800 accent-emerald-400"
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions inside Active Experience */}
        {hasEntered && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onOpenRamadanCalendar && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenRamadanCalendar();
                }}
                className="px-4 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 border border-emerald-600/50 text-emerald-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-300" />
                <span>{isUrdu ? 'تقویمِ رمضان 2027 کھولیں' : 'View Ramadan 2027 Schedule'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors"
            >
              {isUrdu ? 'ویب سائٹ جاری رکھیں' : 'Return to Website'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
