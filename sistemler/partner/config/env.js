/**
 * Ortam Değişkenleri ve Yapılandırma Modülü
 */

const path = require('path');
const dotenv = require('dotenv');

// .env dosyasını proje kök dizininden yükle
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function guvenliTokeniAl() {
  try {
    const { tokeniGetir } = require('../../guvenlik/TokenKasasi.js');
    const token = tokeniGetir();
    if (token) return token;
  } catch {}
  return process.env.DISCORD_TOKEN || '';
}

const config = {
  // Discord Bağlantı Bilgileri (Mühürlü Token Kasası Uyumlu)
  get DISCORD_TOKEN() {
    return guvenliTokeniAl();
  },
  CLIENT_ID: process.env.CLIENT_ID || '',
  GUILD_ID: process.env.GUILD_ID || '',

  // Kanal ve Rol Yapılandırmaları
  PARTNER_CHANNEL_ID: process.env.PARTNER_CHANNEL_ID || '',
  REPORT_CHANNEL_ID: process.env.REPORT_CHANNEL_ID || '',
  LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID || '',
  ADMIN_ROLE_ID: process.env.ADMIN_ROLE_ID || '',
  STAFF_ROLE_ID: process.env.STAFF_ROLE_ID || '1529227615590678568',
  BOT_OWNER_ID: process.env.BOT_OWNER_ID || '',

  // Kurallar ve Zamanlamalar
  TIMEZONE: process.env.TIMEZONE || 'Europe/Istanbul',
  DUPLICATE_WINDOW_MINUTES: parseInt(process.env.DUPLICATE_WINDOW_MINUTES, 10) || 60,
  REPORT_CRON: process.env.REPORT_CRON || '0 23 * * *',
  WEEKLY_REPORT_CRON: process.env.WEEKLY_REPORT_CRON || '5 0 * * 1',
  MONTHLY_REPORT_CRON: process.env.MONTHLY_REPORT_CRON || '10 0 1 * *',

  // Davranış Ayarları
  STAFF_STATS_COUNT: process.env.STAFF_STATS_COUNT === 'true',
  AUTO_DELETE_INVALID: process.env.AUTO_DELETE_INVALID !== 'false', // Varsayılan true
  WARNING_DELETE_SECONDS: parseInt(process.env.WARNING_DELETE_SECONDS, 10) || 10,

  // Veritabanı ve Log
  DATABASE_PATH: process.env.DATABASE_PATH || path.resolve(__dirname, '../../../data/partner.db'),
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',

  /**
   * Canlı bot başlatılırken zorunlu alanların kontrolü
   * @param {boolean} strict - Eksik alanlarda hata fırlatılsın mı?
   */
  validate(strict = true) {
    const missing = [];
    if (!this.DISCORD_TOKEN) missing.push('DISCORD_TOKEN');
    if (!this.CLIENT_ID) missing.push('CLIENT_ID');

    if (strict && missing.length > 0) {
      throw new Error(`[YAPILANDIRMA HATASI] Eksik ortam değişkenleri: ${missing.join(', ')}. Lütfen .env dosyasını kontrol edin.`);
    }

    return missing.length === 0;
  }
};

module.exports = config;
