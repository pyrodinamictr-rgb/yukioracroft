/**
 * Yukiora Partner Bot — Emoji & Görsel Tema Kütüphanesi
 * Discord Developer Portal Application Emojileri.
 * Tüm emojiler botun resmi Developer Portal uygulama emojileriyle senkronize çalışır.
 */

const central = require('../../emojiler');

// Discord Developer Portal Uygulama Emojileri
const EMOJIS = {
  // --- 1. Marka & Partner Kimliği ---
  YUKİORA: central.pinkgirlyflower?.tag || '<a:pinkgirlyflower:1561703731815256154>',
  YUKİORA_PARTNER_GIF: central.pinksparklebutterfly?.tag || '<a:pinksparklebutterfly:1561703759229231194>',
  PARTNER_CHANNEL: central.animated_announcements?.tag || '<a:animated_announcements:1561682303623893002>',
  HANDSHAKE: central.pinksparklebutterfly?.tag || '<a:pinksparklebutterfly:1561703759229231194>',
  SPARKLE: central.parilti_yildiz?.tag || central.dans_sparklystarflowerdance?.tag || '<a:dans_sparklystarflowerdance:1561682498264498308>',
  STAR: central.saritac?.tag || '<:saritac:1561682329712463933>',
  GEM: central.purplerubycrownheart?.tag || '<:purplerubycrownheart:1561703721296068679>',
  ARROW: central['3770_this_animated_right']?.tag || central.ok_sag?.tag || '<a:3770_this_animated_right:1561682289321189406>',
  BUTTERFLY_PINK: central.pinksparklebutterfly?.tag || '<a:pinksparklebutterfly:1561703759229231194>',
  FIRE_RED: central.animated_red_excl?.tag || '<a:animated_red_excl:1561682293678931988>',

  // --- 2. Partner Sunucu Durum Rozetleri ---
  STATUS_PRESENT: central.yes_yes?.tag || '<a:yes_yes:1561682292315783240>',     // Aktif Partner (Yeşil Onay)
  STATUS_LEFT: central.Cross_Animated?.tag || '<a:Cross_Animated:1561682302390505572>',         // Ayrıldı (Kırmızı Çarpı)
  STATUS_PENDING: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',   // Kontrol Bekliyor (Saat)
  STATUS_REPARTNER: central.AnimatedBlueFire?.tag || '<a:AnimatedBlueFire:1561682294874316800>', // Yeniden Onaylı
  STATUS_UNKNOWN: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',

  // --- 3. Bildirim & Sistem İkonları ---
  SUCCESS: central.yes_yes?.tag || '<a:yes_yes:1561682292315783240>',
  CHECK: central.checkmark?.tag || '<:checkmark:1561703363073019906>',
  CHECK_BOX: central.yes_yes?.tag || '<a:yes_yes:1561682292315783240>',
  CHECK_DB: central.checkmark?.tag || '<:checkmark:1561703363073019906>',
  ERROR: central.Cross_Animated?.tag || '<a:Cross_Animated:1561682302390505572>',
  WARNING: central.animated_red_excl?.tag || '<a:animated_red_excl:1561682293678931988>',
  INFO: central.exclamation_animated?.tag || '<a:exclamation_animated:1561682296686379049>',
  REFRESH: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',
  TRASH: central.Cross_Animated?.tag || '<a:Cross_Animated:1561682302390505572>',
  SEARCH: central.pin?.tag || '<a:pin:1561682331360698409>',
  NOTE: central.rules?.tag || '<:rules:1561682338402930738>',
  LINK: central.pin?.tag || '<a:pin:1561682331360698409>',
  BELL: central.animated_announcements?.tag || '<a:animated_announcements:1561682303623893002>',
  PING_SHIELD: central.shield_secure?.tag || '<:shield_secure:1561773553261486223>',
  RIBBON_PINK: central.pinksparklebutterfly?.tag || '<a:pinksparklebutterfly:1561703759229231194>',

  // --- 4. Roller & Yetkilendirme ---
  OWNER: central.saritac?.tag || '<:saritac:1561682329712463933>',
  ADMIN_ROLE: central.shield_secure?.tag || '<:shield_secure:1561773553261486223>',
  STAFF_MEMBERS: central.role_mod?.tag || '<:role_mod:1561682336477876284>',
  SETTINGS: central.ayar_cark?.tag || '<:ayar_cark:1561776148550127789>',
  SHIELD: central.shield?.tag || '<:shield:1561682333734666320>',
  SHIELD_DISCORD: central.shield_secure?.tag || '<:shield_secure:1561773553261486223>',
  BADGE: central.purplerubycrownheart?.tag || '<:purplerubycrownheart:1561703721296068679>',
  KEY: central.channel_unlock?.tag || '<:channel_unlock:1561773545598488689>',

  // --- 5. İstatistik & Liderlik Tablosu ---
  STATS: central.grafik_artis?.tag || '<:grafik_artis:1561776212765048915>',
  CHART: central.grafik_artis?.tag || '<:grafik_artis:1561776212765048915>',
  TROPHY: central.kupa_altin?.tag || '<:kupa_altin:1561776175012118659>',
  MEDAL_1: central.saritac?.tag || '<:saritac:1561682329712463933>',
  MEDAL_2: central.kupa_altin?.tag || '<:kupa_altin:1561776175012118659>',
  MEDAL_3: central.purplerubycrownheart?.tag || '<:purplerubycrownheart:1561703721296068679>',
  PIN: central.pin?.tag || '<a:pin:1561682331360698409>',
  ROCKET: central['3770_this_animated_right']?.tag || '<a:3770_this_animated_right:1561682289321189406>',

  // --- 6. Süre & Zamanlama ---
  COOLDOWN: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',
  HOURGLASS: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',
  CLOCK: central.Animated_Loading_3?.tag || '<a:Animated_Loading_3:1561682305494417488>',
  CALENDAR: central.rules?.tag || '<:rules:1561682338402930738>',

  // --- 7. Kanallar ---
  LOG_CHANNEL: central.shield_secure?.tag || '<:shield_secure:1561773553261486223>',
  REPORT_CHANNEL: central.grafik_artis?.tag || '<:grafik_artis:1561776212765048915>',
  CHAT_CHANNEL: central['3770_this_animated_right']?.tag || '<a:3770_this_animated_right:1561682289321189406>'
};

/**
 * Developer Portal'dan yüklenen veya çekilen özel emojileri günceller.
 * @param {Record<string, string>} customMap
 */
function updateDynamicEmojis(customMap) {
  if (!customMap || typeof customMap !== 'object') return;
  for (const [key, val] of Object.entries(customMap)) {
    if (val) {
      EMOJIS[key] = val;
    }
  }
}

/**
 * Durum kodunu renkli durum emojisine dönüştürür.
 * @param {string} status
 */
function getStatusEmoji(status) {
  switch (status?.toUpperCase()) {
    case 'PRESENT':
      return EMOJIS.STATUS_PRESENT;
    case 'LEFT':
      return EMOJIS.STATUS_LEFT;
    case 'PENDING_CHECK':
      return EMOJIS.STATUS_PENDING;
    case 'REPARTNER_APPROVED':
      return EMOJIS.STATUS_REPARTNER;
    default:
      return EMOJIS.STATUS_UNKNOWN;
  }
}

module.exports = {
  EMOJIS,
  updateDynamicEmojis,
  getStatusEmoji
};
