/**
 * Partner Notları İş Mantığı Servisi
 */

class NoteService {
  /**
   * @param {import('../database/repositories/noteRepository')} noteRepo
   * @param {import('../database/repositories/partnerRepository')} partnerRepo
   */
  constructor(noteRepo, partnerRepo) {
    this.noteRepo = noteRepo;
    this.partnerRepo = partnerRepo;
  }

  /**
   * Bir partner sunucusuna veya davet koduna not ekler.
   */
  addNote({ guildId, inviteOrId, note, authorId }) {
    if (!note || typeof note !== 'string' || note.trim().length === 0) {
      throw new Error('Not metni boş olamaz.');
    }

    const trimmed = note.trim();
    if (trimmed.length > 1000) {
      throw new Error('Not metni en fazla 1000 karakter olabilir.');
    }

    let partnerServerId = null;
    let inviteCode = String(inviteOrId).trim().toLowerCase();

    // ID girildiyse sunucuyu ID ile ara
    if (Number.isInteger(Number(inviteOrId))) {
      const server = this.partnerRepo.findServerById(Number(inviteOrId));
      if (server) {
        partnerServerId = server.id;
        inviteCode = server.invite_code;
      }
    } else {
      // Davet kodu girildiyse
      const server = this.partnerRepo.findServerByInvite(guildId, inviteCode);
      if (server) {
        partnerServerId = server.id;
      }
    }

    return this.noteRepo.addNote({
      guildId,
      partnerServerId,
      inviteCode,
      note: trimmed,
      authorId
    });
  }

  /**
   * Belirtilen sunucuya ait notları listeler.
   */
  listNotes(guildId, inviteOrId) {
    return this.noteRepo.listNotes(guildId, inviteOrId);
  }

  /**
   * Notlar içerisinde kelime araması yapar.
   */
  searchNotes(guildId, query, limit = 10) {
    if (!query || query.trim().length === 0) {
      return [];
    }
    return this.noteRepo.searchNotes(guildId, query.trim(), limit);
  }

  /**
   * Belirtilen ID'ye sahip notu siler.
   */
  deleteNote(noteId, guildId) {
    return this.noteRepo.deleteNote(Number(noteId), guildId);
  }
}

module.exports = NoteService;
