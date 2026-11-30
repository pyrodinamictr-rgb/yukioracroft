'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const sansMotoru = require('../sistemler/sansMotoru.js');
const db = require('../sistemler/veritabani.js');

test('Casino & Kumar Oyunlarında Şans Faktörü Entegrasyonu Doğrulaması', async (t) => {
    await db.hazir();
    const testGuildId = 'test_casino_sans_guild';
    const testUserId = 'test_casino_sans_user_' + Date.now();

    // 1. Kullanıcıya başlangıç kredisi ver
    await db.bakiyeGuvenliEkle(testGuildId, testUserId, 50000);

    await t.test('1. Başlangıçta şans takviyesi yokken (1.0x) rulet ve slot çalışması', async () => {
        const ruletSonuc = await kumarhaneMotoru.oynaRulet(testGuildId, testUserId, 100, 'kirmizi');
        assert.equal(ruletSonuc.basarili, true);
        assert.ok(typeof ruletSonuc.cikanSayi === 'number');

        const slotSonuc = await kumarhaneMotoru.oynaSlot(testGuildId, testUserId, 50);
        assert.equal(slotSonuc.basarili, true);
        assert.equal(slotSonuc.makaralar.length, 3);
    });

    await t.test('2. Kullanıcıya 10x Şans Takviyesi tanımlama', async () => {
        const sonuc = await sansMotoru.sansEkle(testGuildId, testUserId, {
            carpan: 10.0,
            sureDakika: 60,
            sebep: 'VIP Casino Test Takviyesi',
            duyuruGonder: false
        });
        assert.equal(sonuc.carpan, 10.0);
        assert.equal(sonuc.tur, 'sureli');

        const sans = await sansMotoru.kullaniciSansiGetir(testGuildId, testUserId);
        assert.equal(sans.aktif, true);
        assert.equal(sans.carpan, 10.0);
    });

    await t.test('3. Şans faktörünün Rulet (oynaRulet) üzerindeki etkisi', async () => {
        let sansliKazanmaSayisi = 0;
        const toplamTur = 20;

        for (let i = 0; i < toplamTur; i++) {
            await db.bakiyeGuvenliEkle(testGuildId, testUserId, 500);
            const r = await kumarhaneMotoru.oynaRulet(testGuildId, testUserId, 100, 'kirmizi');
            assert.equal(r.basarili, true);
            assert.equal(r.sansBilgisi?.aktif, true);
            if (r.kazandi) sansliKazanmaSayisi++;
        }

        console.log(`  [Rulet Testi] 10x Şans Takviyesiyle ${toplamTur} elden ${sansliKazanmaSayisi} el kazanıldı.`);
        // 10x şans ile kazanma oranı standart %48.6'dan belirgin biçimde yüksek olmalı (>%60)
        assert.ok(sansliKazanmaSayisi >= 10, '10x şans takviyesiyle en az %50 üzerinde başarı beklenir.');
    });

    await t.test('4. Şans faktörünün Slot (oynaSlot) üzerindeki etkisi', async () => {
        let slotKazanmaSayisi = 0;
        const toplamTur = 20;

        for (let i = 0; i < toplamTur; i++) {
            await db.bakiyeGuvenliEkle(testGuildId, testUserId, 500);
            const s = await kumarhaneMotoru.oynaSlot(testGuildId, testUserId, 50);
            assert.equal(s.basarili, true);
            assert.equal(s.sansBilgisi?.aktif, true);
            if (s.kazandi) slotKazanmaSayisi++;
        }

        console.log(`  [Slot Testi] 10x Şans Takviyesiyle ${toplamTur} çevrimden ${slotKazanmaSayisi} adet kazançlı eşleşme yakalandı.`);
        assert.ok(slotKazanmaSayisi >= 8, '10x şans ile slot makinesinde belirgin eşleşme oranı elde edilmelidir.');
    });

    await t.test('5. Şans faktörünün Kazı Kazan (oynaKaziKazan) üzerindeki etkisi', async () => {
        let kaziKazanSayisi = 0;
        const toplamTur = 15;

        for (let i = 0; i < toplamTur; i++) {
            await db.bakiyeGuvenliEkle(testGuildId, testUserId, 500);
            const k = await kumarhaneMotoru.oynaKaziKazan(testGuildId, testUserId, 'klasik');
            assert.equal(k.basarili, true);
            assert.equal(k.sansBilgisi?.aktif, true);
            if (k.kazandi) kaziKazanSayisi++;
        }

        console.log(`  [Kazı Kazan Testi] 10x Şans Takviyesiyle ${toplamTur} karttan ${kaziKazanSayisi} tanesi kazandı.`);
        assert.ok(kaziKazanSayisi >= 6, '10x şans ile kazı kazanda en az %40 kazanma beklenir.');
    });

    await t.test('6. Temizlik - Test kullanıcısının şansını silme', async () => {
        const silindi = await sansMotoru.sansSil(testGuildId, testUserId);
        assert.equal(silindi, true);
        const kontrol = await sansMotoru.kullaniciSansiGetir(testGuildId, testUserId);
        assert.equal(kontrol.aktif, false);
    });
});
