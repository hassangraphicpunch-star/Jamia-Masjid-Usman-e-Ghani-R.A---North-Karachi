const VISITOR_ID_KEY = 'jamia_analytics_visitor_id';
const SESSION_ID_KEY = 'jamia_analytics_session_id';
const CONSENT_KEY = 'jamia_analytics_consent'; // 'accepted' | 'declined'

function randomId(prefix: string): string {
  const arr = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function getOrCreateAnalyticsIds(): { visitorId: string; sessionId: string } {
  let visitorId = '';
  let sessionId = '';
  try {
    visitorId = localStorage.getItem(VISITOR_ID_KEY) || '';
    if (!visitorId) {
      visitorId = randomId('vis');
      localStorage.setItem(VISITOR_ID_KEY, visitorId);
    }
    sessionId = sessionStorage.getItem(SESSION_ID_KEY) || '';
    if (!sessionId) {
      sessionId = randomId('sess');
      sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    }
  } catch {
    visitorId = randomId('vis');
    sessionId = randomId('sess');
  }
  return { visitorId, sessionId };
}

export function getAnalyticsConsent(): 'accepted' | 'declined' | null {
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    if (val === 'accepted' || val === 'declined') return val;
  } catch {}
  return null;
}

export function setAnalyticsConsent(choice: 'accepted' | 'declined'): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {}
}

function getClientDeviceMeta(): {
  deviceType: 'mobile' | 'tablet' | 'desktop';
  os: string;
  browser: string;
} {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua) || (width >= 768 && width <= 1024 && 'ontouchstart' in window)) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android/i.test(ua) || width < 768) {
    deviceType = 'mobile';
  }

  const lower = ua.toLowerCase();
  let os = 'Other';
  if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('iphone') || lower.includes('ipad')) os = 'iOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('mac os') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('linux')) os = 'Linux';

  let browser = 'Other';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('samsungbrowser')) browser = 'Samsung Internet';
  else if (lower.includes('chrome') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('firefox')) browser = 'Firefox';
  else if (lower.includes('safari') && !lower.includes('chrome')) browser = 'Safari';

  return { deviceType, os, browser };
}

export async function trackPageView(
  path: string,
  pageTitle: string,
  options?: { isAdminSession?: boolean }
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (options?.isAdminSession) return;
  if (getAnalyticsConsent() === 'declined') return;

  const { visitorId, sessionId } = getOrCreateAnalyticsIds();
  const { deviceType, os, browser } = getClientDeviceMeta();

  try {
    await fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        visitorId,
        eventType: 'pageview',
        path,
        pageTitle,
        referrer: document.referrer || '',
        deviceType,
        os,
        browser,
        isAdminSession: Boolean(options?.isAdminSession),
      }),
    });
  } catch {
    // quiet fail when offline
  }
}

export async function sendHeartbeat(
  path: string,
  pageTitle: string,
  isAdminSession = false
): Promise<void> {
  if (typeof window === 'undefined' || isAdminSession) return;
  if (getAnalyticsConsent() === 'declined') return;

  const { sessionId } = getOrCreateAnalyticsIds();
  try {
    await fetch('/api/analytics/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, path, pageTitle, isAdminSession }),
    });
  } catch {
    // quiet fail
  }
}
