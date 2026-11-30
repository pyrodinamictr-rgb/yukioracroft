const { PermissionsBitField } = require('discord.js');
const { EMOJILER } = require('./emojiler.js');

const MODUL_TANIMLARI = Object.freeze({
    moderasyon: Object.freeze({
        ayarAnahtari: 'moderasyon_yetkilisi',
        etiket: 'Güvenlik & Moderasyon',
        aciklama: 'Koruma, manuel moderasyon, harici sicil, Anti-Nuke ve yedek ayarları.'
    }),
    ticket: Object.freeze({
        ayarAnahtari: 'ticket_yetkilisi',
        etiket: 'Bilet (Ticket)',
        aciklama: 'Ticket ayarları ve ticket paneli kurulumu.'
    }),
    ekonomi: Object.freeze({
        ayarAnahtari: 'ekonomi_yetkilisi',
        etiket: 'Ekonomi & Market',
        aciklama: 'Ekonomi, market, eşya ve kasa yönetimi.'
    }),
    dogrulama: Object.freeze({
        ayarAnahtari: 'dogrulama_yetkilisi',
        etiket: 'Bot Doğrulama',
        aciklama: 'Honeypot ve bot doğrulama ayarları.'
    }),
    log: Object.freeze({
        ayarAnahtari: 'log_yetkilisi',
        etiket: 'Log Yönetimi',
        aciklama: 'Sunucu log kategorileri ve kanalları.'
    }),
    tag: Object.freeze({
        ayarAnahtari: 'tag_yetkilisi',
        etiket: 'Tag / Sunucu Etiketi',
        aciklama: 'Discord Server Tag rolü ve üye senkronizasyonu.'
    }),
    partner: Object.freeze({
        ayarAnahtari: 'partner_yetkilisi',
        etiket: 'Partnerlik',
        aciklama: 'Partnerlik motoru ve kanal ayarları.'
    }),
    seviye: Object.freeze({
        ayarAnahtari: 'seviye_yetkilisi',
        etiket: 'Seviye & XP',
        aciklama: 'Seviye sistemi, ödüller ve rank ayarları.'
    }),
    hosgeldin: Object.freeze({
        ayarAnahtari: 'hosgeldin_yetkilisi',
        etiket: 'Hoş Geldin & Otorol',
        aciklama: 'Karşılama ve otorol ayarları.'
    }),
    eglence: Object.freeze({
        ayarAnahtari: 'eglence_yetkilisi',
        etiket: 'Eğlence Sistemleri',
        aciklama: 'Sohbet etkinlikleri ve sayı sayma oyunu.'
    }),
    etkilesimli_menu: Object.freeze({
        ayarAnahtari: 'etkilesimli_menu_yetkilisi',
        etiket: 'Etkileşimli Menü',
        aciklama: 'Seviye şartlı rol menülerini kurma ve silme.'
    }),
    cekilis: Object.freeze({
        ayarAnahtari: 'cekilis_yetkilisi',
        etiket: 'Çekiliş Yönetimi',
        aciklama: 'Profesyonel çekilişleri, ödülleri ve merkez kanalını yönetme.'
    }),
    gorsel: Object.freeze({
        ayarAnahtari: 'gorsel_yetkilisi',
        etiket: 'Görsel Motoru',
        aciklama: 'Özel Rank, karşılama ve seviye atlama JSON tasarımları.'
    })
});

const KATEGORI_MODULLERI = Object.freeze({
    kategori_moderasyon: 'moderasyon',
    kategori_ticket: 'ticket',
    kategori_ekonomi: 'ekonomi',
    kategori_dogrulama: 'dogrulama',
    kategori_log: 'log',
    kategori_tag: 'tag',
    kategori_seviye: 'seviye',
    kategori_hosgeldin: 'hosgeldin',
    kategori_sohbet_etkinlik: 'eglence',
    kategori_sayi: 'eglence',
    kategori_etkilesimli_menu: 'etkilesimli_menu',
    kategori_cekilis: 'cekilis',
    kategori_gorsel: 'gorsel',
    kategori_rbac: 'rbac'
});

const KOMUT_MODULLERI = Object.freeze({
    ayarlar: 'ayarlar',
    sistem: 'ekonomi',
    itemler: 'ekonomi',
    'ticket-kur': 'ticket',
    cekilis: 'cekilis',
    ban: 'moderasyon',
    kick: 'moderasyon',
    timeout: 'moderasyon',
    uyari: 'moderasyon',
    karantina: 'moderasyon',
    sil: 'moderasyon',
    affet: 'moderasyon',
    sicil: 'moderasyon',
    yasakla: 'moderasyon',
    izinver: 'moderasyon',
    karaliste: 'moderasyon',
    kilit: 'moderasyon',
    seviye: 'seviye'
});

const SADECE_YONETICI_KOMUTLARI = new Set([
    'sistemi-kur',
    'app-emoji'
]);

function rolIdleriniNormalizeEt(deger) {
    const adaylar = Array.isArray(deger) ? deger : (typeof deger === 'string' ? [deger] : []);
    return [...new Set(adaylar.map(String).filter(id => /^\d{16,22}$/.test(id)))].slice(0, 10);
}

function varsayilanModulYetkileriOlustur() {
    return Object.fromEntries(
        Object.values(MODUL_TANIMLARI).map(tanim => [tanim.ayarAnahtari, []])
    );
}

function modulYetkileriniNormalizeEt(veri = {}) {
    const kaynak = veri && typeof veri === 'object' && !Array.isArray(veri) ? veri : {};
    const sonuc = varsayilanModulYetkileriOlustur();
    for (const tanim of Object.values(MODUL_TANIMLARI)) {
        sonuc[tanim.ayarAnahtari] = rolIdleriniNormalizeEt(kaynak[tanim.ayarAnahtari]);
    }
    return sonuc;
}

function yoneticiMi(interaction) {
    if (!interaction?.guild || !interaction?.user) return false;
    if (interaction.user.id === '1210571711255412787' || interaction.user.id === '967070249876848650') return true;
    if (interaction.user.id === interaction.guild.ownerId) return true;

    const izinler = interaction.memberPermissions || interaction.member?.permissions;
    return Boolean(izinler?.has?.(PermissionsBitField.Flags.Administrator));
}

function uyeRolIdleriniGetir(interaction) {
    const roller = interaction?.member?.roles;
    if (roller?.cache?.keys) return new Set(roller.cache.keys());
    if (Array.isArray(roller)) return new Set(roller.map(String));
    return new Set();
}

function modulRolIdleriniGetir(ayarlar, modul) {
    const tanim = MODUL_TANIMLARI[modul];
    if (!tanim) return [];
    const modulYetkileri = ayarlar?.modulYetkileri || {};
    return rolIdleriniNormalizeEt(modulYetkileri[tanim.ayarAnahtari]);
}

function herhangiBirModulYetkisiVar(interaction, ayarlar) {
    if (yoneticiMi(interaction)) return true;
    const uyeRolleri = uyeRolIdleriniGetir(interaction);
    return Object.keys(MODUL_TANIMLARI).some(modul =>
        modulRolIdleriniGetir(ayarlar, modul).some(rolId => uyeRolleri.has(rolId))
    );
}

function modulYetkisiVar(interaction, ayarlar, modul) {
    if (yoneticiMi(interaction)) return true;
    if (modul === 'rbac') return false;
    if (modul === 'ayarlar') return herhangiBirModulYetkisiVar(interaction, ayarlar);

    const uyeRolleri = uyeRolIdleriniGetir(interaction);
    return modulRolIdleriniGetir(ayarlar, modul).some(rolId => uyeRolleri.has(rolId));
}

function komutModulunuBul(komutAdi) {
    if (SADECE_YONETICI_KOMUTLARI.has(komutAdi)) return 'rbac';
    return KOMUT_MODULLERI[komutAdi] || null;
}

function etkilesimModulunuBul(interaction) {
    const id = interaction?.customId || '';
    if (!id) return null;
    if (id.startsWith('ayar_tag_')) return 'tag';

    if (id === 'ayar_ana_menusu') return KATEGORI_MODULLERI[interaction.values?.[0]] || 'ayarlar';
    if (id === 'ayar_ana_menuye_don' || id === 'ana_menuye_don') return 'ayarlar';
    if (id.startsWith('ayar_rbac_')) return 'rbac';
    if (id.startsWith('rmenu_panel_') || id.startsWith('rmenu_builder_')) return 'etkilesimli_menu';
    if (id.startsWith('ayar_cekilis_')) return 'cekilis';
    if (id.startsWith('cekilis_kurulum_')) return 'cekilis';
    if (id.startsWith('gorsel_studyo_json_')) return null;
    if (id.startsWith('ayar_antinuke_') || id.startsWith('ayar_modal_antinuke_')
        || id.startsWith('ayar_yedek_') || id.startsWith('ayar_modal_yedek_')) return 'moderasyon';
    if (id.startsWith('ayar_ticket_') || id.startsWith('ayar_modal_ayar_ticket_')) return 'ticket';
    if (id.startsWith('ayar_seviye_') || id.startsWith('s_')) return 'seviye';
    if (id.startsWith('ayar_hg_') || id.startsWith('ayar_modal_hg_')) return 'hosgeldin';
    if (id.startsWith('ayar_etkinlik_') || id.startsWith('ayar_modal_etkinlik_')
        || id.startsWith('ayar_sayi_') || id.startsWith('ayar_modal_sayi_')) return 'eglence';
    if (id.startsWith('ayar_dogrulama_')) return 'dogrulama';
    if (id.startsWith('ayar_log_')) return 'log';
    if (id.startsWith('ekonomi_') || id.startsWith('ayar_motor_')
        || id.startsWith('ayar_modal_kasa_') || id.startsWith('ayar_modal_esya_')
        || id.startsWith('ayar_modal_ekonomi_') || id === 'ayar_modal_yeni_kasa'
        || id.startsWith('ayar_market_') || id.startsWith('ayar_ekonomi_')) return 'ekonomi';
    if (/^(ayar_|modal_|yedek_)/.test(id)) return 'moderasyon';
    return null;
}

function erisimRedMesaji(modul) {
    if (modul === 'rbac') {
        return `${EMOJILER.ret} Bu işlem yalnızca sunucu sahibi veya **Yönetici** yetkisine sahip üyeler tarafından yapılabilir.`;
    }
    if (modul === 'ayarlar') {
        return `${EMOJILER.ret} \`.ayarlar\` paneline erişebileceğiniz bir modül yetkili rolünüz bulunmuyor.`;
    }
    const etiket = MODUL_TANIMLARI[modul]?.etiket || 'Bu';
    return `${EMOJILER.ret} **${etiket}** modülünü yönetmek için atanmış bir yetkili rolüne sahip değilsiniz.`;
}

module.exports = {
    MODUL_TANIMLARI,
    KATEGORI_MODULLERI,
    yoneticiMi,
    modulYetkisiVar,
    herhangiBirModulYetkisiVar,
    modulRolIdleriniGetir,
    modulYetkileriniNormalizeEt,
    varsayilanModulYetkileriOlustur,
    komutModulunuBul,
    etkilesimModulunuBul,
    erisimRedMesaji
};
