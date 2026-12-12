import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  Language,
  PrayerTimesApiResponse,
  AdminPrayerSettings,
  IqamahCountdownState,
} from './types';
import {
  fetchPrayerTimes,
  getLocalKarachiPrayerTimes,
  computeNextPrayer,
  calculateJamaatTimes,
  getStoredAdminSettings,
  fetchPublishedAdminSettings,
} from './services/prayerService';
import { azanAudioEngine } from './services/azanAudioService';
import { Navbar } from './components/Navbar';
import { HeroPrayerTimes } from './components/HeroPrayerTimes';
import { RamadanCountdownSection } from './components/RamadanCountdownSection';
import { RamadanWelcomeModal } from './components/RamadanWelcomeModal';
import { MosqueVideoSection } from './components/MosqueVideoSection';
import { AnnouncementsSection } from './components/AnnouncementsSection';
import { ServicesFacilities } from './components/ServicesFacilities';
import { DailyWisdomAndTasbih } from './components/DailyWisdomAndTasbih';
import { QiblaAndLocation } from './components/QiblaAndLocation';
import { DonationAndBank } from './components/DonationAndBank';
import { Footer } from './components/Footer';
import { AzanPlayingBanner } from './components/AzanPlayingBanner';
import { IqamahAlertBanner } from './components/IqamahAlertBanner';
import { NotificationBanner } from './components/NotificationBanner';
import { fetchKarachiWeather, KarachiWeatherData, getFallbackKarachiWeather } from './services/weatherService';

const MonthlyTimetableModal = lazy(() =>
  import('./components/MonthlyTimetableModal').then((m) => ({ default: m.MonthlyTimetableModal }))
);
const AdminPortalModal = lazy(() =>
  import('./components/AdminPortalModal').then((m) => ({ default: m.AdminPortalModal }))
);
const AzanPlayerModal = lazy(() =>
  import('./components/AzanPlayerModal').then((m) => ({ default: m.AzanPlayerModal }))
);
const NotificationModal = lazy(() =>
  import('./components/NotificationModal').then((m) => ({ default: m.NotificationModal }))
);
const RamadanCalendarModal = lazy(() =>
  import('./components/RamadanCalendarModal').then((m) => ({ default: m.RamadanCalendarModal }))
);
const QuranModal = lazy(() =>
  import('./components/QuranModal').then((m) => ({ default: m.QuranModal }))
);
const MasnoonDuasModal = lazy(() =>
  import('./components/MasnoonDuasModal').then((m) => ({ default: m.MasnoonDuasModal }))
);
const PrayerMethodsModal = lazy(() =>
  import('./components/PrayerMethodsModal').then((m) => ({ default: m.PrayerMethodsModal }))
);
const KarachiWeatherModal = lazy(() =>
  import('./components/KarachiWeatherModal').then((m) => ({ default: m.KarachiWeatherModal }))
);
const MosqueChatbot = lazy(() =>
  import('./components/MosqueChatbot').then((m) => ({ default: m.MosqueChatbot }))
);
import { initPermanentDarkTheme } from './services/skyThemeService';
import { usePWA } from './hooks/usePWA';
import { trackPageView, sendHeartbeat } from './services/analyticsClient';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { OfflineAndUpdateBanners } from './components/OfflineAndUpdateBanners';
import { PrivacyConsentBanner } from './components/PrivacyConsentBanner';
import { EmergencyAlertBanner } from './components/EmergencyAlertBanner';

export default function App() {
  const [language, setLanguage] = useState<Language>('ur');
  const [prayerData, setPrayerData] = useState<PrayerTimesApiResponse>(() =>
    getLocalKarachiPrayerTimes(new Date())
  );
  const [adminSettings, setAdminSettings] = useState<AdminPrayerSettings>(() =>
    getStoredAdminSettings()
  );
  const [calculationMethod, setCalculationMethod] = useState<string>(
    () => adminSettings.calculationMethod || 'Karachi'
  );
  const [apiSource, setApiSource] = useState<'ummah_api' | 'aladhan_api' | 'karachi_offline'>('ummah_api');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [monthlyModalOpen, setMonthlyModalOpen] = useState<boolean>(false);
  const [ramadanModalOpen, setRamadanModalOpen] = useState<boolean>(false);
  const [quranModalOpen, setQuranModalOpen] = useState<boolean>(false);
  const [duasModalOpen, setDuasModalOpen] = useState<boolean>(false);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [notificationModalOpen, setNotificationModalOpen] = useState<boolean>(false);
  const [weatherModalOpen, setWeatherModalOpen] = useState<boolean>(false);
  const [weatherModalTab, setWeatherModalTab] = useState<'overview' | 'moon_phase'>('overview');

  const handleOpenWeatherModal = (tab: 'overview' | 'moon_phase' = 'overview') => {
    setWeatherModalTab(tab);
    setWeatherModalOpen(true);
  };
  const [weatherData, setWeatherData] = useState<KarachiWeatherData | null>(() => getFallbackKarachiWeather());
  const [isWeatherRefreshing, setIsWeatherRefreshing] = useState<boolean>(false);
  const [azanModalOpen, setAzanModalOpen] = useState<boolean>(false);
  const [prayerMethodsModalOpen, setPrayerMethodsModalOpen] = useState<boolean>(false);
  const [selectedAzanPrayer, setSelectedAzanPrayer] = useState<
    'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
  >('fajr');
  const [activeSection, setActiveSection] = useState<string>('prayer-times');
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [simulatedIqamah, setSimulatedIqamah] = useState<IqamahCountdownState | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [restoredAuthToken, setRestoredAuthToken] = useState<string | null>(null);
  const [hasUnsavedAdminChanges, setHasUnsavedAdminChanges] = useState<boolean>(false);
  const [ramadanWelcomeOpen, setRamadanWelcomeOpen] = useState<boolean>(false);
  const [ramadanWelcomePreview, setRamadanWelcomePreview] = useState<{
    isPreview: boolean;
    audioUrl?: string;
    audioTitle?: string;
  }>({ isPreview: false });

  const pwa = usePWA();

  // Load Prayer Times for selected method and madhab
  const loadTimings = useCallback(
    async (customMethod?: string, customMadhab?: string) => {
      setIsLoading(true);
      const methodToUse = customMethod || calculationMethod;
      const madhabToUse = customMadhab || adminSettings.madhab || 'Hanafi';
      try {
        const res = await fetchPrayerTimes(methodToUse, madhabToUse);
        setPrayerData(res.data);
        setApiSource(res.source as any);
      } catch (err) {
        console.warn('Error loading prayer times, using Karachi local calculation:', err);
        setPrayerData(getLocalKarachiPrayerTimes(new Date()));
        setApiSource('karachi_offline');
      } finally {
        setIsLoading(false);
      }
    },
    [calculationMethod, adminSettings.madhab]
  );

  const handleSelectMethod = (methodId: string) => {
    setCalculationMethod(methodId);
    loadTimings(methodId);
  };

  const loadWeather = useCallback(async () => {
    setIsWeatherRefreshing(true);
    try {
      const data = await fetchKarachiWeather();
      setWeatherData(data);
    } catch (e) {
      console.warn('Weather fetch error in App:', e);
    } finally {
      setIsWeatherRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWeather();
    // Refresh weather every 10 minutes
    const weatherInterval = setInterval(loadWeather, 10 * 60 * 1000);
    return () => clearInterval(weatherInterval);
  }, [loadWeather]);

  useEffect(() => {
    loadTimings();
  }, [loadTimings]);

  // Initialize and lock permanent Dark Theme
  useEffect(() => {
    initPermanentDarkTheme();
  }, []);

  // Restore active admin session across page refreshes via HttpOnly cookie
  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status', {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((st) => {
        if (!active || !st?.success) return;
        if (st.isAuthenticated && typeof st.token === 'string') {
          setRestoredAuthToken(st.token);
          setIsAdminAuthenticated(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Track public page views & real-time heartbeat (automatically excludes authenticated Admin sessions)
  useEffect(() => {
    const sectionTitles: Record<string, string> = {
      hero: 'Home - Jamia Masjid Usman-e-Ghani R.A.',
      'prayer-times': 'Prayer Timings & Timetable',
      'video-gallery': 'Videos & Live Bayan',
      announcements: 'Announcements & Notice Board',
      facilities: 'Facilities & Dar-ul-Quran',
      'wisdom-tasbih': 'Daily Wisdom & Tasbih',
      'qibla-location': 'Qibla Direction & Location',
      donate: 'Mosque Donations & Bank Details',
    };
    const path = activeSection === 'hero' ? '/' : `/#${activeSection}`;
    const title = sectionTitles[activeSection] || 'Jamia Masjid Usman-e-Ghani R.A.';
    trackPageView(path, title, { isAdminSession: isAdminAuthenticated });

    const hb = setInterval(() => {
      sendHeartbeat(path, title, isAdminAuthenticated);
    }, 30000);
    return () => clearInterval(hb);
  }, [activeSection, isAdminAuthenticated]);

  // Synchronize live admin portal updates across tabs, internal events, and server backend
  useEffect(() => {
    // Initial fetch from server to get permanently published settings for all visitors
    fetchPublishedAdminSettings().then((published) => {
      if (published) {
        setAdminSettings(published);
      }
    });

    const handleSettingsUpdate = (e: any) => {
      if (e.detail) {
        setAdminSettings(e.detail);
      } else {
        setAdminSettings(getStoredAdminSettings());
      }
    };
    window.addEventListener('mosque_admin_settings_updated', handleSettingsUpdate);
    window.addEventListener('storage', handleSettingsUpdate);

    // Periodic sync from server every 45 seconds for automatic live synchronization across all users
    const syncInterval = setInterval(() => {
      fetchPublishedAdminSettings().then((published) => {
        if (published) {
          setAdminSettings((prev) => {
            // Only update if timestamp is newer
            if (
              published.lastSavedTimestamp &&
              published.lastSavedTimestamp !== prev.lastSavedTimestamp
            ) {
              return published;
            }
            return prev;
          });
        }
      });
    }, 45000);

    return () => {
      window.removeEventListener('mosque_admin_settings_updated', handleSettingsUpdate);
      window.removeEventListener('storage', handleSettingsUpdate);
      clearInterval(syncInterval);
    };
  }, []);

  // Trigger Ramadan Welcome Experience automatically once per activation when Moon Sighting is officially confirmed
  useEffect(() => {
    const isConfirmedActive =
      Boolean(adminSettings.ramadanModeEnabled) &&
      adminSettings.ramadanMoonSightingStatus === 'confirmed' &&
      adminSettings.ramadanWelcomeEnabled !== false;

    if (!isConfirmedActive) return;

    const experienceId = adminSettings.ramadanExperienceId || 'ramadan-1448-default';
    try {
      const dismissedId = localStorage.getItem('masjid_ramadan_welcome_dismissed_id');
      if (dismissedId !== experienceId) {
        setRamadanWelcomePreview({ isPreview: false });
        setRamadanWelcomeOpen(true);
      }
    } catch {
      setRamadanWelcomePreview({ isPreview: false });
      setRamadanWelcomeOpen(true);
    }
  }, [
    adminSettings.ramadanModeEnabled,
    adminSettings.ramadanMoonSightingStatus,
    adminSettings.ramadanWelcomeEnabled,
    adminSettings.ramadanExperienceId,
  ]);

  // Live timer tick every second for precision countdown & simulated countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());

      setSimulatedIqamah((prev) => {
        if (!prev) return null;
        const newSecs = Math.max(0, prev.secondsRemaining - 1);
        const isTimeForIqamah = newSecs === 0;
        const elapsed = prev.totalDurationSeconds - newSecs;
        const progressPercent = Math.min(
          100,
          Math.max(0, Math.round((elapsed / prev.totalDurationSeconds) * 100))
        );

        return {
          ...prev,
          secondsRemaining: newSecs,
          minutesRemaining: Math.floor(newSecs / 60),
          secondsPart: newSecs % 60,
          isTimeForIqamah,
          elapsedSeconds: elapsed,
          progressPercent,
        };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Compute next prayer & countdown with admin settings overrides
  const jamaatTimes = calculateJamaatTimes(prayerData, adminSettings);
  const nextPrayer = computeNextPrayer(prayerData, jamaatTimes, currentTime, adminSettings);

  // Determine active effective Iqamah state
  const effectiveIqamah =
    simulatedIqamah !== null
      ? simulatedIqamah
      : nextPrayer.iqamahCountdown || null;

  // Format countdown string for navbar
  const formatCountdownPill = (totalSecs: number) => {
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m ${secs}s`;
  };

  const navbarCountdownStr = effectiveIqamah?.isIqamahPeriod
    ? effectiveIqamah.isTimeForIqamah
      ? language === 'ur'
        ? 'باجماعت اقامت!'
        : 'Iqamah Time!'
      : language === 'ur'
      ? `اقامت: ${effectiveIqamah.minutesRemaining}m ${effectiveIqamah.secondsPart.toString().padStart(2, '0')}s`
      : `Iqamah: ${effectiveIqamah.minutesRemaining}m ${effectiveIqamah.secondsPart.toString().padStart(2, '0')}s`
    : formatCountdownPill(nextPrayer.secondsRemaining);

  const navbarPrayerName = effectiveIqamah?.isIqamahPeriod
    ? {
        en: effectiveIqamah.prayerNameEn,
        ur: effectiveIqamah.prayerNameUr,
      }
    : {
        en: nextPrayer.nextPrayerNameEn,
        ur: nextPrayer.nextPrayerNameUr,
      };

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    if (sectionId === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTimeout(() => {
      const elem = document.getElementById(sectionId);
      if (elem) {
        const yOffset = -70;
        const y = elem.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }, 50);
  };

  const handleOpenAzanModal = (
    prayerId?: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
  ) => {
    if (prayerId) {
      setSelectedAzanPrayer(prayerId);
    }
    setAzanModalOpen(true);
  };

  return (
    <div
      dir={language === 'ur' ? 'rtl' : 'ltr'}
      className={`min-h-screen bg-[#0B1220] text-stone-100 flex flex-col font-sans overflow-x-hidden w-full ${language === 'ur' ? 'dir-rtl' : 'dir-ltr'}`}
    >
      {/* Offline Status & App Update Available Banners */}
      <OfflineAndUpdateBanners
        language={language}
        isOffline={pwa.isOffline}
        lastSyncedAt={pwa.lastSyncedAt}
        updateAvailable={pwa.updateAvailable}
        hasUnsavedAdminChanges={hasUnsavedAdminChanges}
        onUpdateNow={() => pwa.applyServiceWorkerUpdate(hasUnsavedAdminChanges)}
      />

      {/* Website-Wide Emergency Announcement Banner & Push Notification Opt-In */}
      <EmergencyAlertBanner
        language={language}
        pushSupported={pwa.pushSupported}
        vapidConfigured={pwa.vapidConfigured}
        isSubscribedPush={pwa.isSubscribedPush}
        pushBusy={pwa.pushBusy}
        pushStatusMessage={pwa.pushStatusMessage}
        onSubscribePush={() => pwa.subscribeToPush(language)}
        onUnsubscribePush={() => pwa.unsubscribeFromPush(language)}
      />

      {/* Live Floating Azan Banner (Appears when Adhan is actively playing) */}
      <AzanPlayingBanner
        language={language}
        onOpenDetails={() => setAzanModalOpen(true)}
      />

      {/* Live Floating Iqamah Banner (Appears when Iqamah is pending or zero-state reached) */}
      <IqamahAlertBanner
        language={language}
        iqamahState={effectiveIqamah}
        onScrollToPrayerTimes={() => handleNavigate('hero')}
      />

      {/* Notification Announcement Banner */}
      <NotificationBanner
        language={language}
        onOpenNotifications={() => setNotificationModalOpen(true)}
      />

      {/* Navigation Header */}
      <Navbar
        language={language}
        setLanguage={setLanguage}
        nextPrayerInfo={{
          nameEn: navbarPrayerName.en,
          nameUr: navbarPrayerName.ur,
          countdownStr: navbarCountdownStr,
        }}
        audioMuted={audioMuted}
        setAudioMuted={setAudioMuted}
        onNavigate={handleNavigate}
        activeSection={activeSection}
        onOpenAdminModal={() => setAdminModalOpen(true)}
        onOpenAzanModal={() => handleOpenAzanModal()}
        onOpenNotifications={() => setNotificationModalOpen(true)}
        onOpenRamadanModal={() => setRamadanModalOpen(true)}
        onOpenQuranModal={() => setQuranModalOpen(true)}
        onOpenDuasModal={() => setDuasModalOpen(true)}
        onOpenWeatherModal={() => handleOpenWeatherModal('overview')}
        weatherData={weatherData}
        adminSettings={adminSettings}
        isPWAInstallable={pwa.isInstallable}
        isPWAInstalled={pwa.isInstalled}
        onOpenPWAInstall={pwa.triggerInstallPrompt}
      />

      {/* Main Content Sections */}
      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        {/* 1. Hero & Prominent Prayer Schedule (Requested API integration for Karachi) */}
        <HeroPrayerTimes
          language={language}
          prayerData={prayerData}
          apiSource={apiSource}
          isLoading={isLoading}
          onRefresh={loadTimings}
          onOpenMonthlyModal={() => setMonthlyModalOpen(true)}
          onOpenAdminModal={() => setAdminModalOpen(true)}
          onOpenAzanModal={handleOpenAzanModal}
          onOpenRamadanModal={() => setRamadanModalOpen(true)}
          adminSettings={adminSettings}
          nextPrayer={nextPrayer}
          audioMuted={audioMuted}
          setAudioMuted={setAudioMuted}
          simulatedIqamah={simulatedIqamah}
          onSetSimulatedIqamah={setSimulatedIqamah}
          currentMethod={calculationMethod}
          onOpenMethodsModal={() => setPrayerMethodsModalOpen(true)}
          weatherData={weatherData}
          onOpenWeatherModal={() => handleOpenWeatherModal('overview')}
          onOpenMoonModal={() => handleOpenWeatherModal('moon_phase')}
        />

        {/* 1.5 Ramadan Countdown / Official Ramadan Mubarak Banner */}
        <RamadanCountdownSection
          language={language}
          adminSettings={adminSettings}
          onOpenRamadanModal={() => setRamadanModalOpen(true)}
          onOpenWelcomeExperience={() => {
            setRamadanWelcomePreview({ isPreview: false });
            setRamadanWelcomeOpen(true);
          }}
        />

        {/* 2. Announcements & Notice Board (Requested feature) */}
        <AnnouncementsSection
          language={language}
          adminSettings={adminSettings}
        />

            {/* 3. Mosque Video Portal & Friday Sermon Stream (Requested video option) */}
            <MosqueVideoSection
              language={language}
              adminSettings={adminSettings}
              onOpenAdminModal={() => setAdminModalOpen(true)}
            />

            {/* 4. Mosque Facilities & Dar-ul-Quran Maktab */}
            <ServicesFacilities
              language={language}
              adminSettings={adminSettings}
            />

            {/* 5. Daily Quran/Hadith Wisdom & Interactive Digital Tasbih */}
            <DailyWisdomAndTasbih
              language={language}
              onOpenQuranModal={() => setQuranModalOpen(true)}
              onOpenDuasModal={() => setDuasModalOpen(true)}
            />

            {/* 6. Location ST-11 Sector 5-A/1 North Karachi, Directions & Qibla Bearing */}
            <QiblaAndLocation
              language={language}
            />

        {/* 7. Transparent Donation & Mosque Leadership Committee */}
        <DonationAndBank
          language={language}
          adminSettings={adminSettings}
        />
      </main>

      {/* Footer */}
      <Footer
        language={language}
        onNavigate={handleNavigate}
        onOpenAdminModal={() => setAdminModalOpen(true)}
      />

      <Suspense fallback={null}>
        {/* Monthly Printable Timetable Modal */}
        {monthlyModalOpen && (
          <MonthlyTimetableModal
            isOpen={monthlyModalOpen}
            onClose={() => setMonthlyModalOpen(false)}
            language={language}
            adminSettings={adminSettings}
          />
        )}

        {/* Admin Namaz & Notice Portal Modal */}
        {adminModalOpen && (
          <AdminPortalModal
            isOpen={adminModalOpen}
            onClose={() => setAdminModalOpen(false)}
            language={language}
            onSettingsSaved={(newSettings) => {
              setAdminSettings({ ...newSettings });
              if (newSettings.calculationMethod) {
                setCalculationMethod(newSettings.calculationMethod);
                loadTimings(newSettings.calculationMethod, newSettings.madhab);
              }
            }}
            initialAuthToken={restoredAuthToken}
            onAuthTokenChange={(token) => {
              setRestoredAuthToken(token);
              setIsAdminAuthenticated(Boolean(token));
            }}
            onAuthSessionChange={setIsAdminAuthenticated}
            onUnsavedChangesChange={setHasUnsavedAdminChanges}
            onPreviewRamadanWelcome={(audioUrl, audioTitle) => {
              setRamadanWelcomePreview({ isPreview: true, audioUrl, audioTitle });
              setRamadanWelcomeOpen(true);
            }}
            isAppInstalled={pwa.isInstalled}
            canTriggerInstall={pwa.isInstallable}
            onTriggerInstall={() => {
              pwa.triggerInstallPrompt();
            }}
          />
        )}

        {/* Azan Voice Player & Post-Azan Dua Modal */}
        {azanModalOpen && (
          <AzanPlayerModal
            isOpen={azanModalOpen}
            onClose={() => setAzanModalOpen(false)}
            language={language}
            initialPrayerId={selectedAzanPrayer}
          />
        )}

        {/* Mosque Notification & Announcement Center Modal */}
        {notificationModalOpen && (
          <NotificationModal
            isOpen={notificationModalOpen}
            onClose={() => setNotificationModalOpen(false)}
            language={language}
          />
        )}

        {/* Official Ramadan 2027 Calendar Modal */}
        {ramadanModalOpen && (
          <RamadanCalendarModal
            isOpen={ramadanModalOpen}
            onClose={() => setRamadanModalOpen(false)}
            language={language}
            adminSettings={adminSettings}
          />
        )}

        {/* The Holy Quran - 114 Surahs, 6236 Verses, 13 Reciters & Translations */}
        {quranModalOpen && (
          <QuranModal
            isOpen={quranModalOpen}
            onClose={() => setQuranModalOpen(false)}
            language={language}
          />
        )}

        {/* Hisn-ul-Muslim: 126 Masnoon Duas (27 Categories) */}
        {duasModalOpen && (
          <MasnoonDuasModal
            isOpen={duasModalOpen}
            onClose={() => setDuasModalOpen(false)}
            language={language}
          />
        )}

        {/* Global Prayer Calculation Methods & Juristic Standards Modal (28 Methods) */}
        {prayerMethodsModalOpen && (
          <PrayerMethodsModal
            isOpen={prayerMethodsModalOpen}
            onClose={() => setPrayerMethodsModalOpen(false)}
            language={language}
            currentMethod={calculationMethod}
            onSelectMethod={handleSelectMethod}
          />
        )}

        {/* Live Karachi Weather & 5-Day Forecast Modal */}
        {weatherModalOpen && (
          <KarachiWeatherModal
            isOpen={weatherModalOpen}
            onClose={() => setWeatherModalOpen(false)}
            language={language}
            weatherData={weatherData}
            onRefreshWeather={loadWeather}
            isRefreshing={isWeatherRefreshing}
            initialTab={weatherModalTab}
            adminSettings={adminSettings}
          />
        )}

        {/* Floating & Mobile Bottom-Sheet Mosque Chatbot */}
        <MosqueChatbot
          language={language}
          adminSettings={adminSettings}
          prayerData={prayerData}
          weatherData={weatherData}
          onOpenMonthlyModal={() => setMonthlyModalOpen(true)}
          onOpenWeatherModal={() => setWeatherModalOpen(true)}
          onOpenRamadanModal={() => setRamadanModalOpen(true)}
        />
      </Suspense>

      {/* PWA Install Prompt (Android, Desktop, iOS Safari guided) */}
      <PWAInstallPrompt
        language={language}
        show={pwa.showInstallBanner}
        isIOS={pwa.isIOS}
        isInstalled={pwa.isInstalled}
        hasNativePrompt={pwa.hasNativePrompt}
        onInstall={pwa.triggerInstallPrompt}
        onDismiss={pwa.dismissInstallBanner}
      />

      {/* Full-Screen Ramadan Mubarak Moon Sighting Welcome Experience & Custom Dua Audio Player */}
      <RamadanWelcomeModal
        isOpen={ramadanWelcomeOpen}
        language={language}
        isPreview={ramadanWelcomePreview.isPreview}
        audioUrl={
          ramadanWelcomePreview.isPreview
            ? ramadanWelcomePreview.audioUrl || adminSettings.ramadanDuaAudioUrl || '/audio/ramadan-dua.mp3'
            : adminSettings.ramadanDuaAudioUrl || '/audio/ramadan-dua.mp3'
        }
        audioTitle={
          ramadanWelcomePreview.isPreview
            ? ramadanWelcomePreview.audioTitle || adminSettings.ramadanDuaAudioName || 'Abdul Rahman Al-Sudais — Ramadan Dua'
            : adminSettings.ramadanDuaAudioName || 'Abdul Rahman Al-Sudais — Ramadan Dua'
        }
        onDismiss={() => {
          setRamadanWelcomeOpen(false);
          if (!ramadanWelcomePreview.isPreview) {
            try {
              localStorage.setItem(
                'masjid_ramadan_welcome_dismissed_id',
                adminSettings.ramadanExperienceId || 'ramadan-1448-default'
              );
            } catch {}
          }
        }}
        onOpenRamadanCalendar={() => setRamadanModalOpen(true)}
      />

      {/* Privacy-Friendly Analytics Consent Banner */}
      <PrivacyConsentBanner
        language={language}
        onConsentAccepted={() => {
          trackPageView(
            activeSection === 'hero' ? '/' : `/#${activeSection}`,
            'Home - Jamia Masjid Usman-e-Ghani R.A.',
            { isAdminSession: isAdminAuthenticated }
          );
        }}
      />

    </div>
  );
}
