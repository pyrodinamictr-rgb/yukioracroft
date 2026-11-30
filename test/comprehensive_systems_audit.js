'use strict';

const path = require('path');
const karaListeMotoru = require('../sistemler/guvenlik/KaraListeMotoru.js');
const yetkiMotoru = require('../sistemler/yetkiMotoru.js');
const dashboardHesapMotoru = require('../sistemler/dashboardHesapMotoru.js');
const ozelOdaHafiza = require('../sistemler/ozelOdaHafizaMotoru.js');
const { TAKMA_ADLAR, MesajKomutBaglami } = require('../sistemler/prefixKomutMotoru.js');
const botyasakKomutu = require('../komutlar/moderasyon/botyasak.js');
const banKomutu = require('../komutlar/moderasyon/ban.js');
const unbanKomutu = require('../komutlar/moderasyon/unban.js');
const fakebanKomutu = require('../komutlar/moderasyon/fakeban.js');
const karantinaKomutu = require('../komutlar/moderasyon/karantina.js');
const affetKomutu = require('../komutlar/moderasyon/affet.js');

async function calistirDenetim() {
    console.log('================================================================');
    console.log('🔍 YUKİORA KAPSAMLI SİSTEM & MODÜL DENETİM TESTİ BAŞLATILIYOR...');
    console.log('================================================================\n');

    let basarili = 0;
    let toplam = 0;

    function assert(condition, message) {
        toplam++;
        if (!condition) {
            console.error(`❌ BAŞARISIZ [${toplam}]: ${message}`);
            throw new Error(message);
        }
        basarili++;
        console.log(`✅ [${toplam}] ${message}`);
    }

    // ==========================================
    // 1. GLOBAL BAN & KARA LİSTE MOTORU DENETİMİ
    // ==========================================
    console.log('\n--- 1. GLOBAL BAN & KARA LİSTE TESTLERİ ---');
    await karaListeMotoru.hazirla();

    const testId = '987654321098765432';
    const mockGuildBanLog = [];
    const mockGuildUnbanLog = [];

    const mockClient = {
        user: { id: '111111111111111111' },
        guilds: {
            cache: new Map([
                [
                    'guild_1',
                    {
                        id: 'guild_1',
                        name: 'Test Sunucusu 1',
                        bans: {
                            create: async (uid, opts) => { mockGuildBanLog.push({ guild: 'guild_1', uid, opts }); },
                            remove: async (uid, reason) => { mockGuildUnbanLog.push({ guild: 'guild_1', uid, reason }); }
                        }
                    }
                ],
                [
                    'guild_2',
                    {
                        id: 'guild_2',
                        name: 'Test Sunucusu 2',
                        bans: {
                            create: async (uid, opts) => { mockGuildBanLog.push({ guild: 'guild_2', uid, opts }); },
                            remove: async (uid, reason) => { mockGuildUnbanLog.push({ guild: 'guild_2', uid, reason }); }
                        }
                    }
                ]
            ])
        }
    };

    karaListeMotoru.setClient(mockClient);

    // Ekleme testi
    const ekleSonuc = await karaListeMotoru.ekle(testId, 'Test Kural İhlali', '1210571711255412787', mockClient);
    assert(ekleSonuc.success === true, 'Global ban ekleme başarılı dönmeli');
    assert(karaListeMotoru.karaListedeMi(testId) === true, 'Kullanıcı kara listede işaretlenmeli');
    assert(mockGuildBanLog.length === 2, 'Tüm bağlı sunucularda banlanmalı (2 sunucu)');

    // Bilgi getirme testi
    const bilgi = await karaListeMotoru.bilgiGetir(testId);
    assert(bilgi !== null && bilgi.sebep === 'Test Kural İhlali', 'Kara liste detay bilgisi doğru gelmeli');

    // Kaldırma testi
    const cikarSonuc = await karaListeMotoru.cikar(testId, mockClient);
    assert(cikarSonuc.success === true, 'Global ban kaldırma başarılı dönmeli');
    assert(karaListeMotoru.karaListedeMi(testId) === false, 'Kullanıcı kara listeden silinmeli');
    assert(mockGuildUnbanLog.length === 2, 'Tüm bağlı sunucularda ban kaldırılmalı (2 sunucu)');

    // ==========================================
    // 2. PREFIX KOMUT MOTORU ALIAS DENETİMİ
    // ==========================================
    console.log('\n--- 2. PREFIX KOMUT ALIAS VE PARSER DENETİMİ ---');
    assert(TAKMA_ADLAR['globalban'] === 'botyasak', '.globalban takma adı botyasak komutuna bağlı olmalı');
    assert(TAKMA_ADLAR['gban'] === 'botyasak', '.gban takma adı botyasak komutuna bağlı olmalı');
    assert(TAKMA_ADLAR['global-ban'] === 'botyasak', '.global-ban takma adı botyasak komutuna bağlı olmalı');
    assert(TAKMA_ADLAR['karaliste'] === 'botyasak', '.karaliste takma adı botyasak komutuna bağlı olmalı');
    assert(TAKMA_ADLAR['fakeban'] === 'fakeban', '.fakeban takma adı bağlı olmalı');
    assert(TAKMA_ADLAR['trollban'] === 'fakeban', '.trollban takma adı bağlı olmalı');

    // Doğrudan ID ile çalıştırma testi (.globalban 123456789012345678 test)
    let replyPayload = null;
    const mockMsgCtx = {
        member: { permissions: { has: () => true } },
        author: { id: '1210571711255412787' },
        user: { id: '1210571711255412787' },
        client: mockClient,
        args: ['123456789012345678', 'Spam', 've', 'Taciz'],
        options: {
            getSubcommand: () => null,
            getString: (n) => n === 'id' ? null : null
        },
        reply: async (p) => { replyPayload = p; return p; }
    };

    await botyasakKomutu.execute(mockMsgCtx);
    assert(replyPayload && replyPayload.embeds && replyPayload.embeds.length > 0, 'Doğrudan ID girilince otomatik ekle çalışmalı ve embed yanıtı vermeli');
    assert(karaListeMotoru.karaListedeMi('123456789012345678') === true, 'Doğrudan ID ile eklenen kullanıcı kara listeye girmeli');

    // Temizleme
    await karaListeMotoru.cikar('123456789012345678', mockClient);

    // ==========================================
    // 3. YARGI VE KOMUT YETKİ MOTORU DENETİMİ
    // ==========================================
    console.log('\n--- 3. YETKİ VE YARGI MOTORU ENTEGRASYON DENETİMİ ---');
    await yetkiMotoru.onbellegiYukle();

    const testStaffId = '555666777888999000';
    await yetkiMotoru.yetkiEkle(testStaffId, 'ban');
    assert(yetkiMotoru.yetkiVarMi(testStaffId, 'ban') === true, 'Kullanıcıya ban yetkisi verilmiş olmalı');
    assert(yetkiMotoru.yetkiVarMi(testStaffId, 'komut:ban') === true, 'Kullanıcıya komut:ban alias üzerinden de yetki tanınmalı');

    await yetkiMotoru.yetkiSil(testStaffId, 'ban');
    assert(yetkiMotoru.yetkiVarMi(testStaffId, 'ban') === false, 'Kullanıcının ban yetkisi silinmiş olmalı');

    // ==========================================
    // 4. ÖZEL ODA (JTC) HAFIZA SİSTEMİ DENETİMİ
    // ==========================================
    console.log('\n--- 4. ÖZEL ODA MEMORY DATA SİSTEMİ DENETİMİ ---');
    await ozelOdaHafiza.tabloyuHazirla();

    const guildId = '777888999';
    const odaSahibiId = '333444555';

    await ozelOdaHafiza.hafizayaKaydet(guildId, odaSahibiId, {
        oda_adi: '👑 Croft VIP Dinlenme Mekanı',
        kisi_limiti: 4,
        kilitli: true,
        gizli: false,
        izinli_uyeler: ['111222', '333444'],
        engelli_uyeler: ['999888']
    });

    const odaHafiza = await ozelOdaHafiza.hafizadanGetir(guildId, odaSahibiId);
    assert(odaHafiza !== null, 'Oda hafızası getirilmelidir');
    assert(odaHafiza.kilitli === true, 'Kapı kilitli hatırlanmalıdır');
    assert(odaHafiza.kisi_limiti === 4, 'Kişi limiti hatırlanmalıdır');
    assert(odaHafiza.izinli_uyeler.length === 2, '2 adet izinli üye hatırlanmalıdır');

    await ozelOdaHafiza.hafizayiSifirla(guildId, odaSahibiId);
    const sifirlandiMi = await ozelOdaHafiza.hafizadanGetir(guildId, odaSahibiId);
    assert(sifirlandiMi === null, 'Oda hafızası sıfırlandıktan sonra null dönmelidir');

    // ==========================================
    // 5. DASHBOARD HESAP VE TAB YETKİLENDİRME DENETİMİ
    // ==========================================
    console.log('\n--- 5. DASHBOARD ÇOKLU HESAP & SEKME YETKİLERİ ---');
    await dashboardHesapMotoru.initTablo();

    const testUser = 'deneme_mod_' + Date.now();
    const created = await dashboardHesapMotoru.kullaniciEkle({
        username: testUser,
        password: 'Password123!',
        displayName: 'Deneme Yetkili',
        allowedTabs: ['overview', 'security', 'moderation']
    });
    assert(Boolean(created.id), 'Dashboard kullanıcısı başarıyla oluşturulmalı (ID üretildi)');

    const authUser = await dashboardHesapMotoru.kullaniciDogrula(testUser, 'Password123!');
    assert(authUser !== null && authUser.username === testUser, 'Dashboard giriş doğrulaması başarılı olmalı (kullanıcı nesnesi döndü)');
    assert(authUser.allowedTabs.includes('security') === true, 'İzinli sekmeler kullanıcıya aktarılmalı');
    assert(authUser.isAdmin === false, 'Özel dashboard kullanıcısı kısıtlı olmalı');

    await dashboardHesapMotoru.kullaniciSil(authUser.id);

    console.log('\n================================================================');
    console.log(`🎉 TÜM TESTLER TAMAMLANDI: Toplam ${toplam} Test | ${basarili} Başarılı | 0 Hata!`);
    console.log('================================================================');
    process.exit(0);
}

calistirDenetim().catch(err => {
    console.error('\n❌ DENETİM SIRASINDA KRİTİK HATA:', err);
    process.exit(1);
});
