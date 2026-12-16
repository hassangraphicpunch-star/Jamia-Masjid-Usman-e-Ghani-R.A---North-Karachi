import React from 'react';
import { createPortal } from 'react-dom';
import { AdminPrayerSettings, Language } from '../types';
import { MOSQUE_INFO } from '../data/mockData';
import { RAMADAN_DUAS, RamadanDaySchedule } from '../data/ramadan2027Data';

export interface ProcessedRamadanDay extends RamadanDaySchedule {
  ishraqTime: string;
  isFriday: boolean;
}

interface RamadanA4PrintSheetProps {
  sheetRef: React.RefObject<HTMLDivElement | null>;
  language: Language;
  days: ProcessedRamadanDay[];
  locationLabel: string;
  adminSettings?: AdminPrayerSettings;
}

function formatZawalCompact(zawalStr?: string): [string, string] {
  if (!zawalStr) return ['12:15', '12:30 PM'];
  const parts = zawalStr.split('-').map((s) => s.trim());
  if (parts.length === 2) {
    return [parts[0].replace(/\s*(AM|PM)/i, ''), parts[1]];
  }
  return [zawalStr, ''];
}

export const RamadanA4PrintSheet: React.FC<RamadanA4PrintSheetProps> = ({
  sheetRef,
  language,
  days,
  locationLabel,
  adminSettings,
}) => {
  if (typeof document === 'undefined') return null;

  const isUrdu = language === 'ur';

  const sheetContent = (
    <div className="ramadan-calendar-print-portal" aria-hidden="true">
      <div
        ref={sheetRef}
        id="ramadan-a4-print-sheet"
        dir={isUrdu ? 'rtl' : 'ltr'}
        className="ramadan-calendar-print"
        style={{
          width: '194mm',
          boxSizing: 'border-box',
          background: 'linear-gradient(180deg, #042419 0%, #031a12 52%, #02120c 100%)',
          color: '#f8fafc',
          border: '1.5px solid #d97706',
          borderRadius: '6px',
          padding: '3.5mm 4mm',
          fontFamily: "'Plus Jakarta Sans', 'Amiri', sans-serif",
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        {/* TOP HEADER BANNER */}
        <div
          style={{
            borderBottom: '1.5px solid rgba(245, 158, 11, 0.55)',
            paddingBottom: '2.2mm',
            marginBottom: '2mm',
            textAlign: 'center',
          }}
        >
          <div
            dir="rtl"
            style={{
              fontFamily: "'Amiri', serif",
              fontSize: '10.5px',
              fontWeight: 700,
              color: '#fde68a',
              lineHeight: 1.25,
            }}
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '3mm',
              marginTop: '1mm',
            }}
          >
            <div style={{ textAlign: isUrdu ? 'right' : 'left', flex: 1 }}>
              <div
                style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  color: '#ffffff',
                  letterSpacing: '0.01em',
                  lineHeight: 1.2,
                }}
              >
                {isUrdu
                  ? MOSQUE_INFO.nameUr
                  : 'Jamia Masjid Usman-e-Ghani (R.A)'}
              </div>
              <div
                style={{
                  fontSize: '7.8px',
                  color: '#a7f3d0',
                  marginTop: '0.5mm',
                }}
              >
                {isUrdu
                  ? 'ST-11، سیکٹر 5-اے/1، نارتھ کراچی • رابطہ: 0323-3469424'
                  : 'ST-11, Sector 5-A/1, North Karachi • Contact: 0323-3469424'}
              </div>
            </div>

            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div
                dir="rtl"
                style={{
                  fontFamily: "'Amiri', serif",
                  fontSize: '15px',
                  fontWeight: 700,
                  color: '#fbbf24',
                  lineHeight: 1.15,
                }}
              >
                تقویمِ رمضان المبارک ۱۴۴۸ھ
              </div>
              <div
                style={{
                  fontSize: '8.2px',
                  fontWeight: 800,
                  color: '#fde68a',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginTop: '0.4mm',
                }}
              >
                RAMADAN 2027 (1448 AH) • 30-DAY SCHEDULE
              </div>
            </div>

            <div style={{ textAlign: isUrdu ? 'left' : 'right', flex: 1 }}>
              <div
                style={{
                  display: 'inline-block',
                  padding: '0.8mm 2mm',
                  borderRadius: '3px',
                  backgroundColor: 'rgba(6, 78, 59, 0.75)',
                  border: '1px solid rgba(251, 191, 36, 0.45)',
                  fontSize: '7.5px',
                  fontWeight: 700,
                  color: '#fde68a',
                }}
              >
                {locationLabel}
              </div>
              <div
                style={{
                  fontSize: '7.2px',
                  color: '#cbd5e1',
                  marginTop: '0.6mm',
                }}
              >
                {isUrdu
                  ? 'فقہ حنفی: جامعہ بنوری ٹاؤن و دارالعلوم کراچی'
                  : 'Hanafi • Banuri Town / Darul Uloom Karachi'}
              </div>
            </div>
          </div>
        </div>

        {/* MASNOON SEHRI NIYYAT & IFTAR DUA STRIP */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '2.5mm',
            marginBottom: '2.2mm',
          }}
        >
          <div
            dir="rtl"
            style={{
              backgroundColor: 'rgba(6, 78, 59, 0.45)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              borderRadius: '4px',
              padding: '1.4mm 2.4mm',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '7.3px', color: '#fcd34d', fontWeight: 700 }}>
              {isUrdu ? 'سحری (روزہ رکھنے کی نیت)' : 'Sehri Niyyat (Intention for Fasting)'}
            </div>
            <div
              style={{
                fontFamily: "'Amiri', serif",
                fontSize: '9.8px',
                fontWeight: 700,
                color: '#ffffff',
                lineHeight: 1.35,
              }}
            >
              {RAMADAN_DUAS.sehriNiyyat.arabic}
            </div>
          </div>

          <div
            dir="rtl"
            style={{
              backgroundColor: 'rgba(6, 78, 59, 0.45)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              borderRadius: '4px',
              padding: '1.4mm 2.4mm',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '7.3px', color: '#6ee7b7', fontWeight: 700 }}>
              {isUrdu ? 'افطار کرنے کی مسنون دعا' : 'Iftar Dua (Supplication for Breaking Fast)'}
            </div>
            <div
              style={{
                fontFamily: "'Amiri', serif",
                fontSize: '9.6px',
                fontWeight: 700,
                color: '#ffffff',
                lineHeight: 1.35,
              }}
            >
              {RAMADAN_DUAS.iftarDua.arabic}
            </div>
          </div>
        </div>

        {/* COMPLETE 30-DAY A4 PORTRAIT TIMETABLE */}
        <table
          style={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'collapse',
            textAlign: 'center',
            backgroundColor: '#031d15',
            border: '1px solid rgba(245, 158, 11, 0.45)',
          }}
        >
          <colgroup>
            <col style={{ width: '3.1%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '5.3%' }} />
            <col style={{ width: '6.6%' }} />
            <col style={{ width: '5.7%' }} />
            <col style={{ width: '5.4%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '5.3%' }} />
            <col style={{ width: '5.3%' }} />
            <col style={{ width: '5.7%' }} />
            <col style={{ width: '5.4%' }} />
            <col style={{ width: '5.9%' }} />
            <col style={{ width: '5.4%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '5.8%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '5.4%' }} />
            <col style={{ width: '7.7%' }} />
          </colgroup>
          <thead>
            <tr
              style={{
                backgroundColor: '#064e3b',
                color: '#fde68a',
                fontSize: '6.9px',
                fontWeight: 800,
                lineHeight: 1.15,
              }}
            >
              <th style={thStyle}>{isUrdu ? 'روزہ' : 'Roza'}</th>
              <th style={thStyle}>{isUrdu ? 'تاریخ' : 'Date'}</th>
              <th style={thStyle}>{isUrdu ? 'دن' : 'Day'}</th>
              <th style={thStyle}>{isUrdu ? 'ہجری' : 'Hijri'}</th>
              <th style={{ ...thStyle, backgroundColor: '#78350f', color: '#fef3c7' }}>
                {isUrdu ? 'سحری ختم' : 'Sehri End'}
              </th>
              <th style={thStyle}>{isUrdu ? 'فجر اذان' : 'Fajr Azan'}</th>
              <th style={{ ...thStyle, backgroundColor: '#0c4a6e', color: '#e0f2fe' }}>
                {isUrdu ? 'فجر جم' : 'Fajr Jam'}
              </th>
              <th style={thStyle}>{isUrdu ? 'طلوع' : 'Sunrise'}</th>
              <th style={thStyle}>{isUrdu ? 'اشراق' : 'Ishraq'}</th>
              <th style={thStyle}>{isUrdu ? 'زوال' : 'Zawal'}</th>
              <th style={thStyle}>{isUrdu ? 'ظہر اذان' : 'Dhuhr Azan'}</th>
              <th style={{ ...thStyle, backgroundColor: '#065f46', color: '#ecfdf5' }}>
                {isUrdu ? 'ظہر / جمعہ' : 'Dhuhr/Jum'}
              </th>
              <th style={thStyle}>{isUrdu ? 'عصر اذان' : 'Asr Azan'}</th>
              <th style={thStyle}>{isUrdu ? 'عصر جم' : 'Asr Jam'}</th>
              <th style={{ ...thStyle, backgroundColor: '#881337', color: '#fef08a' }}>
                {isUrdu ? 'وقت افطار' : 'Iftar'}
              </th>
              <th style={{ ...thStyle, backgroundColor: '#047857', color: '#ffffff' }}>
                {isUrdu ? 'مغرب جم' : 'Maghrib'}
              </th>
              <th style={thStyle}>{isUrdu ? 'عشاء اذان' : 'Isha Azan'}</th>
              <th style={{ ...thStyle, backgroundColor: '#1e3a8a', color: '#dbeafe' }}>
                {isUrdu ? 'تراویح (۲۰)' : 'Taraweeh'}
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((row, idx) => {
              const isFriday = row.isFriday;
              const isQadr = Boolean(row.isLaylatulQadrCandidate);
              const [zawalStart, zawalEnd] = formatZawalCompact(row.zawalTime);

              const rowBg = isFriday
                ? '#2a1f07'
                : isQadr
                ? '#1f1333'
                : idx % 2 === 0
                ? '#042419'
                : '#031a12';

              return (
                <tr
                  key={row.rozaNo}
                  style={{
                    backgroundColor: rowBg,
                    color: '#f1f5f9',
                    fontSize: '7.1px',
                    lineHeight: 1.15,
                    breakInside: 'avoid',
                    pageBreakInside: 'avoid',
                  }}
                >
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 800,
                      color: '#fbbf24',
                      backgroundColor: 'rgba(6, 78, 59, 0.55)',
                    }}
                  >
                    {row.rozaNo}
                  </td>
                  <td style={{ ...tdStyle, color: '#e2e8f0', fontSize: '6.8px' }}>
                    {row.dateGregorian.replace(' 2027', '')}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      fontFamily: isUrdu ? "'Amiri', serif" : "'Plus Jakarta Sans', sans-serif",
                      fontSize: isUrdu ? '7.8px' : '6.9px',
                      fontWeight: isFriday ? 800 : 600,
                      color: isFriday ? '#fbbf24' : '#cbd5e1',
                    }}
                  >
                    {isUrdu ? row.dayNameUr : row.dayNameEn.slice(0, 3)}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      fontFamily: "'Amiri', serif",
                      fontSize: '7.6px',
                      color: isQadr ? '#e9d5ff' : '#fde68a',
                      fontWeight: 700,
                    }}
                  >
                    {row.hijriDateUr.replace('1448ھ', '').trim()}
                    {isQadr ? ' ★' : ''}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 800,
                      color: '#fcd34d',
                      backgroundColor: 'rgba(120, 53, 15, 0.35)',
                    }}
                  >
                    {row.sehriEnd}
                  </td>
                  <td style={tdStyle}>{row.fajrAzan}</td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 700,
                      color: '#ffffff',
                      backgroundColor: 'rgba(12, 74, 110, 0.28)',
                    }}
                  >
                    {row.fajrJamaat}
                  </td>
                  <td style={{ ...tdStyle, color: '#fef08a' }}>{row.sunrise}</td>
                  <td style={{ ...tdStyle, color: '#99f6e4' }}>{row.ishraqTime}</td>
                  <td style={{ ...tdStyle, color: '#fda4af', fontSize: '6.1px', lineHeight: 1.05 }}>
                    <div>{zawalStart}</div>
                    <div>{zawalEnd}</div>
                  </td>
                  <td style={tdStyle}>{row.dhuhrAzan}</td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 700,
                      color: isFriday ? '#fde68a' : '#ffffff',
                      backgroundColor: 'rgba(6, 95, 70, 0.32)',
                    }}
                  >
                    {row.dhuhrJamaat}
                  </td>
                  <td style={tdStyle}>{row.asrAzan}</td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: '#ffffff' }}>
                    {row.asrJamaat}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 800,
                      color: '#fde68a',
                      backgroundColor: 'rgba(136, 19, 55, 0.36)',
                    }}
                  >
                    {row.iftarTime}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 700,
                      color: '#6ee7b7',
                      backgroundColor: 'rgba(4, 120, 87, 0.25)',
                    }}
                  >
                    {row.maghribJamaat}
                  </td>
                  <td style={tdStyle}>{row.ishaAzan}</td>
                  <td
                    style={{
                      ...tdStyle,
                      fontWeight: 700,
                      color: '#bfdbfe',
                      backgroundColor: 'rgba(30, 58, 138, 0.28)',
                    }}
                  >
                    {row.taraweehJamaat} (20)
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* BOTTOM JUMMA, TARAWEEH, CHASHT & CERTIFICATION FOOTER */}
        <div
          style={{
            marginTop: '2mm',
            paddingTop: '1.8mm',
            borderTop: '1px solid rgba(245, 158, 11, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1mm',
            fontSize: '7.1px',
            color: '#e2e8f0',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '2mm',
            }}
          >
            <span>
              <strong style={{ color: '#fbbf24' }}>
                {isUrdu ? 'جمعۃ المبارک:' : 'Jumma Schedule:'}
              </strong>{' '}
              {isUrdu
                ? `اذانِ اول ${adminSettings?.jummaAzan || '12:50 PM'} • بیان ${adminSettings?.jummaBayan || '01:10 PM'} • اذانِ ثانی ${adminSettings?.jummaAzan2 || '01:40 PM'} • جماعت ${adminSettings?.jummaJamaat || '01:50 PM'}`
                : `1st Azan ${adminSettings?.jummaAzan || '12:50 PM'} • Bayan ${adminSettings?.jummaBayan || '01:10 PM'} • 2nd Azan ${adminSettings?.jummaAzan2 || '01:40 PM'} • Jamaat ${adminSettings?.jummaJamaat || '01:50 PM'}`}
            </span>
            <span>
              <strong style={{ color: '#6ee7b7' }}>
                {isUrdu ? 'تراویح و چاشت:' : 'Taraweeh & Chasht:'}
              </strong>{' '}
              {isUrdu
                ? 'تراویح (۲۰ رکعات ختم قرآن) رات 08:00 بجے • چاشت: ~08:35 AM - 11:45 AM'
                : '20 Rakat Taraweeh daily at 08:00 PM • Chasht: ~08:35 AM - 11:45 AM'}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#94a3b8',
              fontSize: '6.7px',
            }}
          >
            <span>
              ★ {isUrdu ? 'طاق راتیں (۲۱، ۲۳، ۲۵، ۲۷، ۲۹) ممکنہ شبِ قدر' : 'Odd Nights (21, 23, 25, 27, 29): Laylatul Qadr'}
              {' • '}
              {isUrdu ? 'سحر و افطار پر مسجد کا سائرن بجایا جائے گا' : 'Mosque siren sounds at Sehri End & Iftar'}
            </span>
            <span style={{ color: '#fde68a', fontWeight: 700 }}>
              jamia-masjid-usman-e-ghani.vercel.app
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(sheetContent, document.body);
};

const thStyle: React.CSSProperties = {
  border: '1px solid rgba(245, 158, 11, 0.32)',
  padding: '1.3mm 0.5mm',
  textAlign: 'center',
  verticalAlign: 'middle',
  overflow: 'hidden',
  wordBreak: 'break-word',
};

const tdStyle: React.CSSProperties = {
  border: '1px solid rgba(16, 185, 129, 0.22)',
  padding: '1.05mm 0.4mm',
  textAlign: 'center',
  verticalAlign: 'middle',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
};
