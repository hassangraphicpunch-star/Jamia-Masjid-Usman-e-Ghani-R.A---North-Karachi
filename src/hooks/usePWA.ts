import { useState, useEffect, useCallback } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { getOrCreateAnalyticsIds } from '../services/analyticsClient';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'jamia_pwa_install_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const LAST_SYNC_STORAGE_KEY = 'jamia_last_online_sync_at';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function logPwaLifecycle(eventName: 'install_prompt_shown' | 'app_installed' | 'prompt_dismissed') {
  try {
    const { sessionId, visitorId } = getOrCreateAnalyticsIds();
    fetch('/api/pwa/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: eventName, sessionId, visitorId }),
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function usePWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
  });
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [showInstallBanner, setShowInstallBanner] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_SYNC_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [updateFn, setUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  // Push notification state
  const [pushSupported, setPushSupported] = useState<boolean>(false);
  const [vapidConfigured, setVapidConfigured] = useState<boolean>(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
  const [isSubscribedPush, setIsSubscribedPush] = useState<boolean>(false);
  const [pushBusy, setPushBusy] = useState<boolean>(false);
  const [pushStatusMessage, setPushStatusMessage] = useState<string | null>(null);

  const isRecentlyDismissed = useCallback(() => {
    try {
      const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
      if (!raw) return false;
      const ts = parseInt(raw, 10);
      return !Number.isNaN(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
    } catch {
      return false;
    }
  }, []);

  // Register Service Worker & detect updates cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const ua = navigator.userAgent || '';
    const iosDetected = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(iosDetected);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsInstalled(standalone);

    // Show iOS guided prompt after brief delay if not standalone & not dismissed
    let iosTimer: ReturnType<typeof setTimeout> | undefined;
    if (iosDetected && !standalone && !isRecentlyDismissed()) {
      iosTimer = setTimeout(() => {
        setShowInstallBanner(true);
        logPwaLifecycle('install_prompt_shown');
      }, 3500);
    }

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateAvailable(true);
      },
      onOfflineReady() {
        const ts = new Date().toISOString();
        setLastSyncedAt(ts);
        try {
          localStorage.setItem(LAST_SYNC_STORAGE_KEY, ts);
        } catch {}
      },
    });
    setUpdateFn(() => updateSW);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!standalone && !isRecentlyDismissed()) {
        setShowInstallBanner(true);
        logPwaLifecycle('install_prompt_shown');
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstallBanner(false);
      setDeferredPrompt(null);
      logPwaLifecycle('app_installed');
    };

    const handleOnline = () => {
      setIsOffline(false);
      const ts = new Date().toISOString();
      setLastSyncedAt(ts);
      try {
        localStorage.setItem(LAST_SYNC_STORAGE_KEY, ts);
      } catch {}
    };

    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      if (iosTimer) clearTimeout(iosTimer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isRecentlyDismissed]);

  // Check Web Push capability & current subscription
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const supported =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushSupported(supported);
    if ('Notification' in window) {
      setPushPermission(Notification.permission);
    }

    if (!supported) return;

    fetch('/api/push/vapid-public-key')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          setVapidConfigured(Boolean(data.configured));
          setVapidPublicKey(data.publicKey || null);
        }
      })
      .catch(() => {});

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setIsSubscribedPush(Boolean(sub));
      })
      .catch(() => {});
  }, []);

  const triggerInstallPrompt = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setShowInstallBanner(false);
        logPwaLifecycle('app_installed');
      } else {
        dismissInstallBanner();
      }
      setDeferredPrompt(null);
      return true;
    }
    if (isIOS) {
      setShowInstallBanner(true);
      return true;
    }
    return false;
  }, [deferredPrompt, isIOS]);

  const dismissInstallBanner = useCallback(() => {
    setShowInstallBanner(false);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {}
    logPwaLifecycle('prompt_dismissed');
  }, []);

  const applyServiceWorkerUpdate = useCallback(
    async (hasUnsavedAdminChanges = false) => {
      if (hasUnsavedAdminChanges) {
        return false;
      }
      if (updateFn) {
        await updateFn(true);
      } else {
        window.location.reload();
      }
      return true;
    },
    [updateFn]
  );

  const subscribeToPush = useCallback(
    async (language: 'en' | 'ur') => {
      setPushStatusMessage(null);
      if (!pushSupported) {
        setPushStatusMessage(
          language === 'ur'
            ? 'آپ کا براؤزر پش نوٹیفکیشنز کو سپورٹ نہیں کرتا۔'
            : 'Push notifications are not supported in this browser.'
        );
        return false;
      }
      if (!vapidConfigured || !vapidPublicKey) {
        setPushStatusMessage(
          language === 'ur'
            ? 'سرور پر VAPID کیز ابھی کنفیگر نہیں کی گئیں۔'
            : 'Server VAPID keys are not configured yet.'
        );
        return false;
      }

      setPushBusy(true);
      try {
        const perm = await Notification.requestPermission();
        setPushPermission(perm);
        if (perm !== 'granted') {
          setPushStatusMessage(
            language === 'ur'
              ? 'براہِ کرم براؤزر سیٹنگز سے نوٹیفکیشنز کی اجازت دیں۔'
              : 'Notification permission was denied in browser settings.'
          );
          return false;
        }

        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }

        const ua = navigator.userAgent;
        const deviceType = /mobile|iphone|android/i.test(ua) ? 'mobile' : 'desktop';
        const browser = ua.includes('Chrome')
          ? 'Chrome'
          : ua.includes('Firefox')
          ? 'Firefox'
          : ua.includes('Safari')
          ? 'Safari'
          : 'Browser';

        const resp = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscription: sub.toJSON(),
            deviceType,
            browser,
            language,
          }),
        });

        if (resp.ok) {
          setIsSubscribedPush(true);
          setPushStatusMessage(
            language === 'ur'
              ? 'ہنگامی اعلانات کے الرٹس کامیابی سے فعال ہو گئے!'
              : 'Emergency push alerts enabled on this device!'
          );
          return true;
        }
        return false;
      } catch (err: any) {
        setPushStatusMessage(err?.message || 'Could not enable push notifications.');
        return false;
      } finally {
        setPushBusy(false);
      }
    },
    [pushSupported, vapidConfigured, vapidPublicKey]
  );

  const unsubscribeFromPush = useCallback(async (language: 'en' | 'ur') => {
    setPushBusy(true);
    setPushStatusMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        });
      }
      setIsSubscribedPush(false);
      setPushStatusMessage(
        language === 'ur' ? 'نوٹیفکیشن سبسکرپشن ختم کر دی گئی۔' : 'Unsubscribed from push alerts.'
      );
      return true;
    } catch {
      return false;
    } finally {
      setPushBusy(false);
    }
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt) || (isIOS && !isInstalled),
    hasNativePrompt: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    showInstallBanner,
    triggerInstallPrompt,
    dismissInstallBanner,
    openInstallPrompt: () => setShowInstallBanner(true),
    isOffline,
    lastSyncedAt,
    updateAvailable,
    applyServiceWorkerUpdate,
    pushSupported,
    vapidConfigured,
    pushPermission,
    isSubscribedPush,
    pushBusy,
    pushStatusMessage,
    subscribeToPush,
    unsubscribeFromPush,
  };
}
