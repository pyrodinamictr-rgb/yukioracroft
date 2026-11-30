'use strict';

const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');

async function runTests() {
    console.log('--- ITIRAF TEMİZLEME TESTLERİ BAŞLIYOR ---');

    const ItirafPaneli = require('../sistemler/paneller/itirafPaneli.js');
    const itirafTemizleCmd = require('../komutlar/moderasyon/itiraftemizle.js');

    // 1. Export kontrolü
    assert.strictEqual(typeof ItirafPaneli.tumItiraflariSil, 'function', 'tumItiraflariSil fonksiyonu export edilmeli');
    console.log('✓ 1. tumItiraflariSil export kontrolü başarılı.');

    // 2. Mock veriler ile silme simülasyonu
    const TEST_GUILD_ID = 'test_guild_999999999999';
    const TEST_CHANNEL_ID = 'test_channel_999999999999';
    const deletedMessages = [];
    const bulkDeletedMessages = [];

    const mockChannel = {
        id: TEST_CHANNEL_ID,
        isTextBased: () => true,
        bulkDelete: async (ids) => {
            bulkDeletedMessages.push(...ids);
            return new Map(ids.map(id => [id, true]));
        },
        messages: {
            fetch: async (id) => ({
                id,
                delete: async () => {
                    deletedMessages.push(id);
                }
            })
        }
    };

    const mockClient = {
        channels: {
            cache: new Map([[TEST_CHANNEL_ID, mockChannel]]),
            fetch: async (id) => (id === TEST_CHANNEL_ID ? mockChannel : null)
        }
    };

    // Önce test için 2 adet sahte itiraf ekle
    await ItirafPaneli.kanalaAnonimItirafGonder({
        id: TEST_CHANNEL_ID,
        guild: { id: TEST_GUILD_ID, name: 'Test Guild' },
        send: async (payload) => ({ id: `mock_msg_${Date.now()}_${Math.random()}` })
    }, {
        guildId: TEST_GUILD_ID,
        metin: 'Bu bir otomatik test itirafıdır #1',
        kime: 'Test Hedef',
        kategori: 'Genel İtiraf',
        author: { id: 'test_user_1', username: 'TestUser1' }
    });

    await ItirafPaneli.kanalaAnonimItirafGonder({
        id: TEST_CHANNEL_ID,
        guild: { id: TEST_GUILD_ID, name: 'Test Guild' },
        send: async (payload) => ({ id: `mock_msg_${Date.now()}_${Math.random()}` })
    }, {
        guildId: TEST_GUILD_ID,
        metin: 'Bu bir otomatik test itirafıdır #2',
        kime: 'Test Hedef',
        kategori: 'Genel İtiraf',
        author: { id: 'test_user_2', username: 'TestUser2' }
    });

    const durumOnce = ItirafPaneli.durumVeArsivGetir(TEST_GUILD_ID);
    assert.strictEqual(durumOnce.confessions.length >= 2, true, 'Test sunucusuna en az 2 itiraf eklenmiş olmalı');
    console.log(`✓ 2. Test sunucusuna ${durumOnce.confessions.length} adet itiraf başarıyla kaydedildi.`);

    // 3. tumItiraflariSil fonksiyonunu çalıştır
    const sonuc = await ItirafPaneli.tumItiraflariSil(TEST_GUILD_ID, mockClient);
    assert.strictEqual(sonuc.success, true, 'Silme sonucu success: true olmalı');
    assert.strictEqual(sonuc.silinenSayisi >= 2, true, 'En az 2 itiraf silinmiş olmalı');

    const durumSonra = ItirafPaneli.durumVeArsivGetir(TEST_GUILD_ID);
    assert.strictEqual(durumSonra.confessions.length, 0, 'Silme sonrası bu sunucuya ait itiraf kalmamalı');
    console.log(`✓ 3. tumItiraflariSil çalıştırıldı, ${sonuc.silinenSayisi} itiraf temizlendi ve arşiv 0'landı.`);

    // 4. Komut yetki testi (Yetkisiz kullanıcı)
    let yetkisizYanit = null;
    await itirafTemizleCmd.execute({
        guild: { id: TEST_GUILD_ID, name: 'Test Guild', ownerId: 'gercek_sahip' },
        user: { id: 'yetkisiz_kullanici' },
        member: { permissions: { has: () => false } },
        deferReply: async () => {},
        editReply: async (data) => { yetkisizYanit = data; }
    });
    assert.strictEqual(String(yetkisizYanit?.content).includes('Yetki Yetersiz'), true, 'Yetkisiz kullanıcı engellenmeli');
    console.log('✓ 4. Komut yetkisiz erişim kontrolü başarılı.');

    // 5. Komut buton oluşturma testi (Admin kullanıcı)
    // Tekrar 1 adet itiraf ekle ki buton açılabilsin
    await ItirafPaneli.kanalaAnonimItirafGonder({
        id: TEST_CHANNEL_ID,
        guild: { id: TEST_GUILD_ID, name: 'Test Guild' },
        send: async () => ({ id: `mock_msg_btn_test` })
    }, {
        guildId: TEST_GUILD_ID,
        metin: 'Buton test itirafı 12345',
        kime: 'Genel',
        kategori: 'Genel İtiraf'
    });

    let adminYanit = null;
    await itirafTemizleCmd.execute({
        guild: { id: TEST_GUILD_ID, name: 'Test Guild', ownerId: 'admin_user' },
        user: { id: 'admin_user' },
        member: { permissions: { has: () => true } },
        options: { getBoolean: () => false },
        args: [],
        deferReply: async () => {},
        editReply: async (data) => { adminYanit = data; }
    });
    assert.strictEqual(adminYanit?.components?.length > 0, true, 'Admin için onay butonları oluşturulmalı');
    console.log('✓ 5. Komut onay butonları başarıyla üretildi.');

    // 6. Onay butonu etkileşimi testi
    let buttonYanit = null;
    await ItirafPaneli.etkilesimiIsle({
        customId: `itiraf_toplu_sil_onay_admin_user`,
        guild: { id: TEST_GUILD_ID, name: 'Test Guild', ownerId: 'admin_user' },
        user: { id: 'admin_user' },
        member: { permissions: { has: () => true } },
        client: mockClient,
        deferUpdate: async () => {},
        editReply: async (data) => { buttonYanit = data; }
    });
    assert.strictEqual(buttonYanit?.embeds?.[0]?.data?.title?.includes('Başarıyla Temizlendi'), true, 'Onay butonuyla itiraflar başarıyla temizlenmeli');
    console.log('✓ 6. Onay butonu etkileşimi başarıyla tamamlandı.');

    // Temizleme sonrası doğrulama
    const sonDurum = ItirafPaneli.durumVeArsivGetir(TEST_GUILD_ID);
    assert.strictEqual(sonDurum.confessions.length, 0, 'Final kontrol: Test sunucusunda 0 itiraf kalmalı');

    console.log('--- TÜM TESTLER BAŞARIYLA GEÇTİ (6/6) ---');
}

runTests().catch(err => {
    console.error('Test hatası:', err);
    process.exit(1);
});
