/**
 * Discord Davet Bağlantısı Ayrıştırıcı Modülü
 * discord.gg, discord.com/invite, www.discord.com/invite, http/https varyasyonlarını destekler.
 */

// Davet regexi: discord.gg/<kod> veya discord(app).com/invite/<kod>
const INVITE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li)|discord(?:app)?\.com\/invite)\/([a-zA-Z0-9-_]+)/gi;

/**
 * Verilen metin veya URL'den saf davet kodunu çıkarıp normalleştirir (küçük harf).
 * @param {string} input - Ham metin, URL veya davet kodu
 * @returns {string|null} Normalleştirilmiş davet kodu
 */
function normalizeInviteCode(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();

  // Eğer doğrudan bir kod girildiyse (URL değilse)
  if (/^[a-zA-Z0-9-_]+$/.test(trimmed) && !trimmed.includes('.')) {
    return trimmed.toLowerCase();
  }

  INVITE_REGEX.lastIndex = 0;
  const match = INVITE_REGEX.exec(trimmed);
  if (match && match[1]) {
    return match[1].toLowerCase();
  }

  return null;
}

/**
 * Mesaj metnindeki TÜM geçerli Discord davet bağlantılarını ayrıştırır.
 * @param {string} content - Mesaj metni
 * @returns {Array<{ raw: string, code: string, normalizedCode: string, url: string }>}
 */
function extractAllInvites(content) {
  if (!content || typeof content !== 'string') return [];

  const results = [];
  const seen = new Set();
  const regex = new RegExp(INVITE_REGEX.source, 'gi');

  let match;
  while ((match = regex.exec(content)) !== null) {
    const rawMatch = match[0];
    const rawCode = match[1];
    const normalized = rawCode.toLowerCase();

    if (!seen.has(normalized)) {
      seen.add(normalized);
      results.push({
        raw: rawMatch,
        code: rawCode,
        normalizedCode: normalized,
        url: `https://discord.gg/${rawCode}`
      });
    }
  }

  return results;
}

/**
 * Metinde en az bir davet bağlantısı olup olmadığını kontrol eder.
 * @param {string} content
 * @returns {boolean}
 */
function hasInvite(content) {
  if (!content || typeof content !== 'string') return false;
  const regex = new RegExp(INVITE_REGEX.source, 'i');
  return regex.test(content);
}

/**
 * Metindeki ilk geçerli daveti döndürür.
 * @param {string} content
 * @returns {{ raw: string, code: string, normalizedCode: string, url: string }|null}
 */
function getFirstInvite(content) {
  const all = extractAllInvites(content);
  return all.length > 0 ? all[0] : null;
}

module.exports = {
  INVITE_REGEX,
  normalizeInviteCode,
  extractAllInvites,
  hasInvite,
  getFirstInvite
};
