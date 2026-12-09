export const KARACHI_TIMEZONE = 'Asia/Karachi';

export interface KarachiDateParts {
  year: number;
  month: number; // 1-12
  monthIndex: number; // 0-11
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  weekdayIndex: number; // 0 = Sunday .. 6 = Saturday
  dateKey: string; // YYYY-MM-DD
  hourKey: string; // YYYY-MM-DDTHH
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const karachiFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: KARACHI_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hour12: false,
});

export function getKarachiParts(date: Date = new Date()): KarachiDateParts {
  const parts = karachiFormatter.formatToParts(date);
  const lookup: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      lookup[p.type] = p.value;
    }
  }

  const year = parseInt(lookup.year || String(date.getUTCFullYear()), 10);
  const month = parseInt(lookup.month || String(date.getUTCMonth() + 1), 10);
  const day = parseInt(lookup.day || String(date.getUTCDate()), 10);
  let hour = parseInt(lookup.hour || '0', 10);
  if (hour === 24) hour = 0;
  const minute = parseInt(lookup.minute || '0', 10);
  const second = parseInt(lookup.second || '0', 10);
  const weekdayIndex = WEEKDAY_MAP[lookup.weekday || 'Sun'] ?? 0;

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateKey = `${year}-${pad(month)}-${pad(day)}`;
  const hourKey = `${dateKey}T${pad(hour)}`;

  return {
    year,
    month,
    monthIndex: month - 1,
    day,
    hour,
    minute,
    second,
    weekdayIndex,
    dateKey,
    hourKey,
  };
}

export function getKarachiDateKey(date: Date = new Date()): string {
  return getKarachiParts(date).dateKey;
}

export function getKarachiHourKey(date: Date = new Date()): string {
  return getKarachiParts(date).hourKey;
}

export function getKarachiSecondsSinceMidnight(date: Date = new Date()): number {
  const p = getKarachiParts(date);
  return p.hour * 3600 + p.minute * 60 + p.second;
}

export function getKarachiMinutesSinceMidnight(date: Date = new Date()): number {
  const p = getKarachiParts(date);
  return p.hour * 60 + p.minute;
}

export function getKarachiDayOfYear(date: Date = new Date()): number {
  const p = getKarachiParts(date);
  const start = Date.UTC(p.year, 0, 0);
  const current = Date.UTC(p.year, p.monthIndex, p.day);
  return Math.floor((current - start) / 86400000);
}

/**
 * Construct a real UTC Date representing a specific wall-clock time in Asia/Karachi (UTC+05:00).
 */
export function makeKarachiDate(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): Date {
  // Pakistan Standard Time is strictly UTC+05:00 (no DST)
  return new Date(Date.UTC(year, monthIndex, day, hour - 5, minute, second));
}

export function formatKarachiGregorianDate(
  date: Date = new Date(),
  lang: 'en' | 'ur' = 'en'
): string {
  if (lang === 'ur') {
    return date.toLocaleDateString('ur-PK', {
      timeZone: KARACHI_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return date.toLocaleDateString('en-PK', {
    timeZone: KARACHI_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
