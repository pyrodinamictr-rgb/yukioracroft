/**
 * Tekrar Partner Kontrol Servisi
 * 60 dakikalık (veya yapılandırılan) bekleme süresini denetler.
 */

const { formatRemainingTime } = require('../utils/timeUtils');

class DuplicateService {
  /**
   * @param {import('../database/repositories/partnerRepository')} partnerRepo
   * @param {number} windowMinutes
   */
  constructor(partnerRepo, windowMinutes = 60) {
    this.partnerRepo = partnerRepo;
    this.windowMinutes = windowMinutes;
  }

  /**
   * Davet kodu veya harici sunucu kimliği için cooldown kontrolü yapar.
   * @param {Object} params
   * @param {string} params.guildId - Bizim sunucu ID
   * @param {string} params.inviteCode - Davet kodu
   * @param {string|null} [params.externalGuildId] - Karşı sunucu Discord ID
   * @param {number} [params.currentTime] - Mevcut zaman (testler için parametre olarak geçilebilir)
   * @param {number|string|null} [params.customMinutes] - Sunucuya özel bekleme süresi
   * @returns {{ isDuplicate: boolean, remainingMs: number, remainingFormatted: string, lastEvent: Object|null }}
   */
  checkDuplicate({ guildId, inviteCode, externalGuildId = null, currentTime = Date.now(), customMinutes = null }) {
    const minutes = (customMinutes !== null && !isNaN(customMinutes)) ? Number(customMinutes) : this.windowMinutes;
    const cooldownWindowMs = minutes * 60 * 1000;

    // En son geçerli/başarılı partner kaydını getir
    const lastEvent = this.partnerRepo.getLastSuccessfulEvent(guildId, inviteCode, externalGuildId);

    if (!lastEvent) {
      return {
        isDuplicate: false,
        remainingMs: 0,
        remainingFormatted: '0 saniye',
        lastEvent: null
      };
    }

    const elapsedMs = currentTime - lastEvent.created_at;
    const remainingMs = cooldownWindowMs - elapsedMs;

    if (remainingMs > 0) {
      return {
        isDuplicate: true,
        remainingMs,
        remainingFormatted: formatRemainingTime(remainingMs),
        lastEvent
      };
    }

    return {
      isDuplicate: false,
      remainingMs: 0,
      remainingFormatted: '0 saniye',
      lastEvent
    };
  }
}

module.exports = DuplicateService;
