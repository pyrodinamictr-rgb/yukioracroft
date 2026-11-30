/**
 * Saat Dilimi ve Zaman İşlemleri Modülü
 * Europe/Istanbul saat dilimine göre gün, hafta ve ay başlangıçlarını hesaplar.
 */

const config = require('../config/env');

const DEFAULT_TIMEZONE = config.TIMEZONE || 'Europe/Istanbul';

/**
 * Belirtilen tarihte verilen zaman diliminin UTC'ye göre ofsetini (milisaniye) döndürür.
 */
function getTimezoneOffsetMs(date, timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false
  });

  const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
  const asTzUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === '24' ? 0 : parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );

  return asTzUtc - date.getTime();
}

/**
 * Belirtilen tarihin Europe/Istanbul'a göre gün başlangıcını (00:00:00.000) UTC milisaniyesi olarak döndürür.
 */
function getStartOfDay(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour12: false
  });

  const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
  const y = Number(parts.year);
  const m = Number(parts.month);
  const d = Number(parts.day);

  const estimateUtc = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offset = getTimezoneOffsetMs(new Date(estimateUtc), timeZone);
  return estimateUtc - offset;
}

/**
 * Belirtilen tarihin Europe/Istanbul'a göre hafta başlangıcını (Pazartesi 00:00:00.000) UTC milisaniyesi olarak döndürür.
 */
function getStartOfWeek(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour12: false
  });

  const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
  const y = Number(parts.year);
  const m = Number(parts.month);
  const d = Number(parts.day);

  const dayMap = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const diffDays = dayMap[parts.weekday] ?? 0;

  const estimateUtc = Date.UTC(y, m - 1, d, 0, 0, 0) - (diffDays * 86400000);
  const offset = getTimezoneOffsetMs(new Date(estimateUtc), timeZone);
  return estimateUtc - offset;
}

/**
 * Belirtilen tarihin Europe/Istanbul'a göre ay başlangıcını (1. Gün 00:00:00.000) UTC milisaniyesi olarak döndürür.
 */
function getStartOfMonth(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour12: false
  });

  const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type, p.value]));
  const y = Number(parts.year);
  const m = Number(parts.month);

  const estimateUtc = Date.UTC(y, m - 1, 1, 0, 0, 0);
  const offset = getTimezoneOffsetMs(new Date(estimateUtc), timeZone);
  return estimateUtc - offset;
}

/**
 * Kalan bekleme süresini kullanıcı dostu metne dönüştürür (ör. "42 dakika 15 saniye").
 */
function formatRemainingTime(ms) {
  if (ms <= 0) return '0 saniye';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (minutes > 0) parts.push(`${minutes} dakika`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} saniye`);

  return parts.join(' ');
}

/**
 * Tarihi Europe/Istanbul saat diliminde DD.MM.YYYY HH:mm:ss formatına dönüştürür.
 */
function formatDateTime(timestamp, timeZone = DEFAULT_TIMEZONE) {
  if (!timestamp) return 'Bilinmiyor';
  const date = typeof timestamp === 'number' ? new Date(timestamp) : timestamp;
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(date);
}

/**
 * Rapor tekillik anahtarı için tarih etiketi oluşturur (ör. "2026-10-22", "2026-W43", "2026-10").
 */
function getDateKey(date = new Date(), period = 'daily', timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const dateStr = formatter.format(date); // YYYY-MM-DD
  const [year, month, day] = dateStr.split('-');

  if (period === 'daily') {
    return dateStr;
  }
  if (period === 'monthly') {
    return `${year}-${month}`;
  }
  if (period === 'weekly') {
    // Hafta başlangıcı Pazartesi tarihini anahtar olarak kullan
    const mondayStart = getStartOfWeek(date, timeZone);
    const mondayStr = formatter.format(new Date(mondayStart));
    return `W-${mondayStr}`;
  }
  return dateStr;
}

module.exports = {
  DEFAULT_TIMEZONE,
  getTimezoneOffsetMs,
  getStartOfDay,
  getStartOfWeek,
  getStartOfMonth,
  formatRemainingTime,
  formatDateTime,
  getDateKey
};
