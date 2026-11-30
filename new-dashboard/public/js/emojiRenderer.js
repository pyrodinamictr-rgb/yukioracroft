'use strict';

/**
 * YUKIORA DASHBOARD CUSTOM EMOJI RENDERER
 * Discord <:name:id> ve <a:name:id> mention formatlarını güvenli CDN görsellerine dönüştürür.
 */
window.YukioraEmojiRenderer = (() => {
  const CUSTOM_EMOJI_RE = /&lt;(a?):([a-zA-Z0-9_]{2,32}):(\d{17,20})&gt;/g;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildCdnUrl(id, animated, { size = 48, playAnimated = true } = {}) {
    if (!/^\d{17,20}$/.test(String(id || ''))) return '';
    const ext = animated && playAnimated ? 'gif' : 'webp';
    return `https://cdn.discordapp.com/emojis/${id}.${ext}?size=${size}&quality=lossless`;
  }

  /**
   * Metin içindeki custom emoji etiketlerini güvenli HTML <img> öğelerine çevirir.
   */
  function renderHtml(rawText, options = {}) {
    const sizePx = Number(options.sizePx || 20);
    const playAnimated = options.playAnimated !== false;
    const escaped = escapeHtml(rawText);

    return escaped.replace(CUSTOM_EMOJI_RE, (_, aFlag, name, id) => {
      const animated = aFlag === 'a';
      const url = buildCdnUrl(id, animated, { size: 64, playAnimated });
      if (!url) return `:${escapeHtml(name)}:`;
      const alt = `:${escapeHtml(name)}:`;
      return `<img class="yk-custom-emoji" src="${url}" alt="${alt}" title="${alt} (${id})" width="${sizePx}" height="${sizePx}" loading="lazy" style="display:inline-block;vertical-align:-0.25em;object-fit:contain;" onerror="this.replaceWith(document.createTextNode('${alt}'))">`;
    });
  }

  function createImgHtml(emojiObj, { size = 48, playAnimated = true, className = '' } = {}) {
    if (!emojiObj || !/^\d{17,20}$/.test(String(emojiObj.id || ''))) {
      return '<span class="muted">?</span>';
    }
    const url = buildCdnUrl(emojiObj.id, Boolean(emojiObj.animated), { size: 96, playAnimated });
    const staticUrl = buildCdnUrl(emojiObj.id, false, { size: 96, playAnimated: false });
    const safeName = escapeHtml(emojiObj.name || 'emoji');
    return `<img src="${url}" data-anim-src="${emojiObj.animated ? buildCdnUrl(emojiObj.id, true, { size: 96, playAnimated: true }) : url}" data-static-src="${staticUrl}" alt=":${safeName}:" width="${size}" height="${size}" loading="lazy" class="${escapeHtml(className)}" style="object-fit:contain;" onerror="this.style.opacity='0.3';this.alt=':${safeName}:'">`;
  }

  return {
    escapeHtml,
    buildCdnUrl,
    renderHtml,
    createImgHtml
  };
})();
