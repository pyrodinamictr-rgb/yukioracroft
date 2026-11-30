const { EMOJILER } = require('../../emojiler.js');
/**
 * Yukiora Partner Bot — Emoji & Developer Portal Entegrasyon Servisi
 * Discord Developer Portal'a (Application Emojis) yüklenen estetik partner emojilerini yönetir.
 */

const logger = require('../utils/logger');
const { updateDynamicEmojis } = require('../utils/emojis');

// Yukiora için özenle tasarlanmış partnerlik odaklı Developer Portal emoji kataloğu
const EMOJI_CATALOG = [
  // --- 1. Temel Marka & Partner Kimliği ---
  {
    key: 'YUKİORA_PARTNER_GIF',
    name: 'yukiorapartner',
    url: 'https://cdn.discordapp.com/emojis/1562729448510324796.gif',
    fallback: '✨'
  },
  {
    key: 'YUKİORA',
    name: 'yukiora_flower',
    url: 'https://cdn3.emoji.gg/emojis/sakurasymbol.png',
    fallback: '🌸'
  },
  {
    key: 'PARTNER_CHANNEL',
    name: 'yukiora_partner',
    url: 'https://cdn3.emoji.gg/emojis/DiscordPartner.png',
    fallback: '📢'
  },
  {
    key: 'SUCCESS',
    name: 'yukiora_verified',
    url: 'https://cdn3.emoji.gg/emojis/6990_Verified.png',
    fallback: '✅'
  },
  {
    key: 'CHECK',
    name: 'yukiora_check',
    url: 'https://cdn3.emoji.gg/emojis/CheckMark.png',
    fallback: '✔️'
  },
  {
    key: 'SHIELD',
    name: 'yukiora_shield',
    url: 'https://cdn3.emoji.gg/emojis/1180_dynoshield.png',
    fallback: '🛡️'
  },
  {
    key: 'TROPHY',
    name: 'yukiora_trophy',
    url: 'https://cdn3.emoji.gg/emojis/trophyping.png',
    fallback: '🏆'
  },
  {
    key: 'MEDAL_1',
    name: 'yukiora_gold',
    url: 'https://cdn3.emoji.gg/emojis/gold.png',
    fallback: '🥇'
  },
  {
    key: 'MEDAL_2',
    name: 'yukiora_silver',
    url: 'https://cdn3.emoji.gg/emojis/RedditSilver.png',
    fallback: '🥈'
  },
  {
    key: 'STAR_SAPPHIRE',
    name: 'yk_star_sapphire',
    url: 'https://cdn3.emoji.gg/emojis/6409_star_sapphire.png',
    fallback: '⭐'
  },

  // --- 2. Özel Partner Masası & Diplomasi İkonları ---
  {
    key: 'HANDSHAKE',
    name: 'yk_handshake',
    url: 'https://cdn.discordapp.com/emojis/1562738445653114880.png',
    fallback: '🤝'
  },
  {
    key: 'STATUS_PRESENT',
    name: 'yk_status_active',
    url: 'https://cdn.discordapp.com/emojis/1562738461935403019.png',
    fallback: '🟢'
  },
  {
    key: 'STATUS_LEFT',
    name: 'yk_status_left',
    url: 'https://cdn.discordapp.com/emojis/1562738466264191067.png',
    fallback: '🔴'
  },
  {
    key: 'STATUS_PENDING',
    name: 'yk_status_pending',
    url: 'https://cdn.discordapp.com/emojis/1562738470089265195.png',
    fallback: '🟡'
  },
  {
    key: 'STATUS_REPARTNER',
    name: 'yk_status_refresh',
    url: 'https://cdn.discordapp.com/emojis/1562738474052886619.png',
    fallback: '🟣'
  },
  {
    key: 'COOLDOWN',
    name: 'yk_cooldown',
    url: 'https://cdn.discordapp.com/emojis/1562738441786105908.png',
    fallback: '⏱️'
  },
  {
    key: 'NOTE',
    name: 'yk_scroll_note',
    url: 'https://cdn.discordapp.com/emojis/1562738453983268914.png',
    fallback: '📜'
  },
  {
    key: 'BELL',
    name: 'yk_concierge_bell',
    url: 'https://cdn.discordapp.com/emojis/1562738437654839398.png',
    fallback: '🔔'
  },
  {
    key: 'CHART',
    name: 'yk_analytics',
    url: 'https://cdn.discordapp.com/emojis/1562738428800532500.png',
    fallback: '📊'
  },
  {
    key: 'TRASH',
    name: 'yk_trash',
    url: 'https://cdn.discordapp.com/emojis/1562738477764706315.png',
    fallback: '🗑️'
  },
  {
    key: 'LINK',
    name: 'yk_link',
    url: 'https://cdn.discordapp.com/emojis/1562738449596031048.png',
    fallback: '🔗'
  },
  {
    key: 'STAFF_MEMBERS',
    name: 'yk_shield_mod',
    url: 'https://cdn.discordapp.com/emojis/1562738458349281290.png',
    fallback: '🛡️'
  },
  {
    key: 'ARROW',
    name: 'yk_arrow_bullet',
    url: 'https://cdn.discordapp.com/emojis/1562738433988755457.png',
    fallback: '›'
  },

  // --- 3. Ek Estetik Rozetler & Simgeler ---
  {
    key: 'CHECK_DB',
    name: 'yk_check_db',
    url: 'https://cdn3.emoji.gg/emojis/DatabaseCheck.png',
    fallback: '✔️'
  },
  {
    key: 'SHIELD_DISCORD',
    name: 'yk_shield_discord',
    url: 'https://cdn3.emoji.gg/emojis/DiscordShield.png',
    fallback: '🛡️'
  },
  {
    key: 'BADGE_LEVELUP',
    name: 'yk_badge_levelup',
    url: 'https://cdn3.emoji.gg/emojis/levelupbadge.png',
    fallback: '🎖️'
  },
  {
    key: 'TWITTER_VERIFIED',
    name: 'yk_twitter_verified',
    url: 'https://cdn3.emoji.gg/emojis/6133_TwitterVerified.png',
    fallback: '🔹'
  },
  {
    key: 'MEDAL_3',
    name: 'yk_crown_gold',
    url: 'https://cdn3.emoji.gg/emojis/crowndog.png',
    fallback: '👑'
  }
];

class EmojiSyncService {
  /**
   * @param {Object} [params]
   * @param {import('../database/repositories/settingsRepository')} [params.settingsRepo]
   * @param {Array} [params.catalog]
   * @param {number} [params.rateLimitDelay]
   */
  constructor({ settingsRepo, catalog, rateLimitDelay = 650 } = {}) {
    this.settingsRepo = settingsRepo;
    this.catalog = catalog || EMOJI_CATALOG;
    this.rateLimitDelay = rateLimitDelay;
  }

  /**
   * CDN'den resmi indirip Discord'un kabul ettiği Base64 Data URI'ye dönüştürür.
   * @param {string} url
   * @returns {Promise<string>}
   */
  async downloadAsDataUri(url) {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) YukioraBot/1.0'
      }
    });

    if (!response.ok) {
      throw new Error(`Resim indirilemedi: ${url} (HTTP ${response.status})`);
    }

    const contentType = response.headers.get('content-type') || (url.endsWith('.gif') ? 'image/gif' : 'image/png');
    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return `data:${contentType};base64,${base64}`;
  }

  /**
   * Discord Developer Portal'da kayıtlı Application Emojilerini yükler ve bot hafızasına bağlar.
   * @param {import('discord.js').Client} client
   */
  async loadApplicationEmojis(client) {
    if (!client.application) return {};

    try {
      logger.info('[EMOJI_SYNC] Developer Portal emojileri sorgulanıyor...');
      const existing = await client.application.emojis.fetch();
      logger.info(`[EMOJI_SYNC] Developer Portal'da ${existing.size} adet emoji bulundu.`);

      const customMap = {};
      for (const emoji of existing.values()) {
        const matched = this.catalog.find(c => c.name.toLowerCase() === emoji.name.toLowerCase());
        if (matched) {
          customMap[matched.key] = emoji.toString();
        }
      }

      if (Object.keys(customMap).length > 0) {
        updateDynamicEmojis(customMap);
      }

      return customMap;
    } catch (err) {
      logger.warn(`[EMOJI_SYNC] Developer Portal emojileri yüklenirken uyarı: ${err.message}`);
      return {};
    }
  }

  /**
   * Katalogdaki emojileri indirip Discord Developer Portal'a (Application Emojis) aktarır.
   * @param {import('discord.js').Client} client
   */
  async syncEmojisToApplication(client) {
    if (!client.application) {
      throw new Error('İstemci uygulaması (client.application) hazır değil.');
    }

    logger.info('========================================================');
    logger.info('🌸 YUKİORA: DEVELOPER PORTAL EMOJİ SENKRONİZASYONU');
    logger.info(`${EMOJILER.grafik || '📊'} Toplam Katalog: ${this.catalog.length} adet özel emoji`);
    logger.info('========================================================');

    let existing;
    try {
      existing = await client.application.emojis.fetch();
    } catch (err) {
      logger.error('Developer Portal emojileri alınamadı:', err.message);
      existing = new Map();
    }

    const existingNames = new Set(Array.from(existing.values()).map(e => e.name.toLowerCase()));
    const customMap = {};
    let uploadedCount = 0;
    let existingCount = 0;

    for (const item of this.catalog) {
      if (existingNames.has(item.name.toLowerCase())) {
        const found = Array.from(existing.values()).find(e => e.name.toLowerCase() === item.name.toLowerCase());
        customMap[item.key] = found.toString();
        existingCount++;
        continue;
      }

      try {
        logger.info(`[EMOJI_SYNC] İndiriliyor: ${item.name}`);
        const dataUri = await this.downloadAsDataUri(item.url);

        logger.info(`[EMOJI_SYNC] Developer Portal'a yükleniyor: ${item.name}`);
        const createdEmoji = await client.application.emojis.create({
          attachment: dataUri,
          name: item.name
        });

        customMap[item.key] = createdEmoji.toString();
        uploadedCount++;
        logger.info(`[EMOJI_SYNC] ${EMOJILER.onay || '✅'} Başarıyla yüklendi (${uploadedCount + existingCount}/${this.catalog.length}): ${item.name} ➔ ${createdEmoji.toString()}`);

        if (this.rateLimitDelay > 0) {
          await new Promise(r => setTimeout(r, this.rateLimitDelay));
        }
      } catch (uploadErr) {
        logger.error(`[EMOJI_SYNC] ${EMOJILER.ret || '❌'} ${item.name} yüklenemedi:`, uploadErr.message);
      }
    }

    updateDynamicEmojis(customMap);

    if (this.settingsRepo && client.guilds.cache.size > 0) {
      for (const guild of client.guilds.cache.values()) {
        this.settingsRepo.set(guild.id, 'custom_emojis', JSON.stringify(customMap), 'system');
      }
    }

    logger.info(`[EMOJI_SYNC] Senkronizasyon tamamlandı: ${uploadedCount} yeni yüklendi, ${existingCount} zaten mevcuttu. Toplam: ${uploadedCount + existingCount}`);
    return {
      success: true,
      uploadedCount,
      existingCount,
      totalCatalog: this.catalog.length,
      customMap
    };
  }
}

module.exports = {
  EmojiSyncService,
  EMOJI_CATALOG
};
