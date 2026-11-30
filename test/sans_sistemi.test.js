'use strict';

const assert = require('assert');
const sansMotoru = require('../sistemler/sansMotoru.js');

async function runTests() {
    console.log('🧪 [TEST] Şans Takviyesi & Buff Motoru Testleri Başlıyor...');

    const testGuildId = '999999999999999991';
    const testUser1 = '888888888888888881';
    const testUser2 = '888888888888888882';

    // 1. Önceki test verilerini temizle
    await sansMotoru.sansSil(testGuildId, testUser1);
    await sansMotoru.sansSil(testGuildId, testUser2);

    // 2. Başlangıçta şans takviyesi yok (varsayılan 1.0x)
    const baslangic = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser1);
    assert.strictEqual(baslangic.aktif, false, 'Başlangıçta aktif takviye olmamalı');
    assert.strictEqual(baslangic.carpan, 1.0, 'Varsayılan çarpan 1.0 olmalı');
    console.log('  ✅ 1. Başlangıç durumu doğrulaması başarılı.');

    // 3. Sınırsız Şans Takviyesi Ekle
    const sinirsiz = await sansMotoru.sansEkle(testGuildId, testUser1, {
        carpan: 2.5,
        sureDakika: null,
        sebep: 'VIP Destekçi',
        ekleyenId: 'TestRunner'
    });
    assert.strictEqual(sinirsiz.tur, 'sinirsiz', 'Takviye türü sınırsız olmalı');
    assert.strictEqual(sinirsiz.carpan, 2.5, 'Çarpan 2.5x olmalı');

    const kontrolSinirsiz = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser1);
    assert.strictEqual(kontrolSinirsiz.aktif, true, 'Takviye aktif olmalı');
    assert.strictEqual(kontrolSinirsiz.carpan, 2.5, 'Aktif çarpan 2.5x olmalı');
    assert.strictEqual(kontrolSinirsiz.tur, 'sinirsiz');
    console.log('  ✅ 2. Sınırsız şans takviyesi tanımlama başarılı.');

    // 4. Süreli Şans Takviyesi Ekle (60 dakika)
    const sureli = await sansMotoru.sansEkle(testGuildId, testUser2, {
        carpan: 5.0,
        sureDakika: 60,
        sebep: 'Maden Etkinliği 1.si',
        ekleyenId: 'TestRunner'
    });
    assert.strictEqual(sureli.tur, 'sureli', 'Takviye türü süreli olmalı');
    assert.strictEqual(sureli.carpan, 5.0, 'Çarpan 5.0x olmalı');
    assert(sureli.bitisZamani > Date.now(), 'Bitiş zamanı gelecekte olmalı');

    const kontrolSureli = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser2);
    assert.strictEqual(kontrolSureli.aktif, true, 'Süreli takviye aktif olmalı');
    assert.strictEqual(kontrolSureli.carpan, 5.0, 'Süreli çarpan 5.0x olmalı');
    assert(kontrolSureli.kalanMs > 0, 'Kalan milisaniye pozitif olmalı');
    console.log('  ✅ 3. Süreli şans takviyesi tanımlama başarılı.');

    // 5. Aktif Şansları Listele
    const liste = await sansMotoru.aktifSanslariListele(testGuildId);
    assert(liste.length >= 2, 'En az 2 aktif şans takviyesi bulunmalı');
    const u1 = liste.find(x => x.userId === testUser1);
    const u2 = liste.find(x => x.userId === testUser2);
    assert(u1 && u1.carpan === 2.5, 'User 1 listede bulunmalı');
    assert(u2 && u2.carpan === 5.0, 'User 2 listede bulunmalı');
    console.log('  ✅ 4. Aktif şanslar listeleme başarılı.');

    // 6. Şans Metni Formatlama
    const formatli1 = sansMotoru.formatSansMetni(kontrolSinirsiz);
    assert(formatli1.includes('2.5x') && formatli1.includes('Sınırsız'), 'Formatlı metin 2.5x ve Sınırsız içermeli');
    const formatli2 = sansMotoru.formatSansMetni(kontrolSureli);
    assert(formatli2.includes('5x') || formatli2.includes('5.0x'), 'Formatlı metin 5x içermeli');
    console.log('  ✅ 5. Şans metin formatlayıcı başarılı.');

    // 7. Süresi Dolan Takviyenin Otomatik Temizlenmesi
    // Doğrudan geçmişe dönük süreli kayıt yazalım
    const db = require('../sistemler/veritabani.js');
    await db.pool.query(
        `UPDATE kullanici_sans_takviyeleri SET bitis_zamani = ? WHERE guild_id = ? AND user_id = ?`,
        [Date.now() - 5000, testGuildId, testUser2]
    );
    const dolmusKontrol = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser2);
    assert.strictEqual(dolmusKontrol.aktif, false, 'Süresi dolan takviye pasif olmalı');
    assert.strictEqual(dolmusKontrol.carpan, 1.0, 'Süresi dolunca çarpan 1.0x olmalı');
    console.log('  ✅ 6. Süresi dolan takviyenin otomatik temizlenmesi başarılı.');

    // 8. Takviye Silme
    const silSonuc = await sansMotoru.sansSil(testGuildId, testUser1);
    assert.strictEqual(silSonuc, true, 'Silme işlemi başarılı dönmeli');
    const kontrolSilinen = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser1);
    assert.strictEqual(kontrolSilinen.aktif, false, 'Silinen kullanıcı takviyesiz olmalı');
    console.log('  ✅ 7. Şans silme işlemi başarılı.');

    // 9. Bot Komut Kanalı Şans Duyurusu & Süre Formatlayıcı Testi
    assert.strictEqual(sansMotoru.BOT_KOMUT_KANAL_ID, '1525422199417340026', 'Bot komut kanal ID 1525422199417340026 olmalı');
    assert(sansMotoru.sureyiFormatla('sinirsiz', null).includes('Sınırsız / Kalıcı'), 'Sınırsız metin formatı');
    assert(sansMotoru.sureyiFormatla('sureli', 60).includes('1 Saat'), '60 dk -> 1 Saat');
    assert(sansMotoru.sureyiFormatla('sureli', 90).includes('1 Saat 30 Dakika'), '90 dk -> 1 Saat 30 Dakika');
    assert(sansMotoru.sureyiFormatla('sureli', 1440).includes('1 Gün'), '1440 dk -> 1 Gün');

    let gonderilenMesaj = null;
    const mockChannel = {
        id: sansMotoru.BOT_KOMUT_KANAL_ID,
        isTextBased: () => true,
        send: async (payload) => {
            gonderilenMesaj = payload;
            return { id: 'mock-msg-123' };
        }
    };
    const mockClient = {
        channels: {
            cache: new Map([[sansMotoru.BOT_KOMUT_KANAL_ID, mockChannel]]),
            fetch: async () => mockChannel
        }
    };

    const duyuruSonuc = await sansMotoru.sansDuyurusuGonder(mockClient, testUser1, {
        carpan: 3.5,
        tur: 'sureli',
        sureDakika: 120,
        sebep: 'Özel Turnuva Kazanımı'
    });
    assert.strictEqual(duyuruSonuc, true, 'Duyuru başarıyla gönderilmeli');
    assert(gonderilenMesaj, 'Mesaj kanala gönderilmiş olmalı');
    assert(gonderilenMesaj.content.includes('sana göklerden bir şans armağan edildi'), 'Mesaj içeriği metni içermeli');
    assert(gonderilenMesaj.content.includes('3.5x'), 'Çarpanı içermeli');
    assert(gonderilenMesaj.content.includes('2 Saat'), 'Süreyi içermeli');
    console.log('  ✅ 8. Bot komut kanalı (1525422199417340026) duyuru motoru testi başarılı.');

    // 10. 100x Maksimum Şans Takviyesi Testi
    const maxSans = await sansMotoru.sansEkle(testGuildId, testUser1, {
        carpan: 100.0,
        sureDakika: 180,
        sebep: '100x Tanrısal Şans Etkinliği',
        ekleyenId: 'Admin'
    });
    assert.strictEqual(maxSans.carpan, 100.0, 'Çarpan 100.0x olmalı');
    const kontrol100x = await sansMotoru.kullaniciSansiGetir(testGuildId, testUser1);
    assert.strictEqual(kontrol100x.aktif, true);
    assert.strictEqual(kontrol100x.carpan, 100.0, 'Kullanıcının aktif şansı 100.0x olmalı');
    await sansMotoru.sansSil(testGuildId, testUser1);
    console.log('  ✅ 9. 100x Maksimum Şans Faktörü Doğrulaması başarılı.');

    console.log('\n🎉 [TEST BAŞARILI] Tüm Şans Takviyesi Motoru Testleri Hatasız Geçti!\n');
}

runTests().then(() => {
    process.exit(0);
}).catch(err => {
    console.error('❌ [TEST HATASI]:', err);
    process.exit(1);
});
