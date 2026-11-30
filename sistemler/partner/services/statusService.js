/**
 * Partner Sunucusu Durum Takip Servisi
 */

const { normalizeInviteCode } = require('../utils/inviteParser');

class StatusService {
  /**
   * @param {import('../database/repositories/statusRepository')} statusRepo
   * @param {import('../database/repositories/partnerRepository')} partnerRepo
   */
  constructor(statusRepo, partnerRepo) {
    this.statusRepo = statusRepo;
    this.partnerRepo = partnerRepo;
  }

  /**
   * Partner sunucusunun durumunu günceller.
   */
  updateStatus({ guildId, inviteOrId, newStatus, note = null, updatedBy }) {
    let server = null;

    if (Number.isInteger(Number(inviteOrId))) {
      server = this.partnerRepo.findServerById(Number(inviteOrId));
    } else {
      const code = normalizeInviteCode(inviteOrId) || String(inviteOrId).toLowerCase();
      server = this.partnerRepo.findServerByInvite(guildId, code);
    }

    if (!server) {
      throw new Error(`Belirtilen partner sunucu kaydı bulunamadı: "${inviteOrId}"`);
    }

    return this.statusRepo.updateStatus({
      serverId: server.id,
      newStatus,
      note,
      updatedBy
    });
  }

  /**
   * Bir sunucunun mevcut durumunu ve tarihsel durum değişikliklerini getirir.
   */
  getServerStatusDetails(guildId, inviteOrId) {
    let server = null;

    if (Number.isInteger(Number(inviteOrId))) {
      server = this.partnerRepo.findServerById(Number(inviteOrId));
    } else {
      const code = normalizeInviteCode(inviteOrId) || String(inviteOrId).toLowerCase();
      server = this.partnerRepo.findServerByInvite(guildId, code);
    }

    if (!server) return null;

    const history = this.statusRepo.getStatusHistory(server.id);

    return {
      server,
      history
    };
  }

  /**
   * Belirtilen durumdaki sunucuları listeler.
   */
  listServersByStatus(guildId, status, limit = 25) {
    return this.statusRepo.listByStatus(guildId, status, limit);
  }
}

module.exports = StatusService;
