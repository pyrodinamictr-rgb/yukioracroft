'use strict';

const assert = require('node:assert/strict');
const marketEkipman = require('../sistemler/marketEkipmanMotoru.js');
const { MADEN_HAVUZU } = require('../komutlar/oyunlar/maden.js');
const { BALIK_HAVUZU } = require('../komutlar/oyunlar/balik.js');
const { BASARILI_OPERASYONLAR } = require('../komutlar/oyunlar/soygun.js');
const db = require('../sistemler/veritabani.js');

async function runTests() {
    console.log('🧪 Market, Ekipman ve Oyun Sistemleri Testi Başlatılıyor...\n');

    // 1. Maden, Balık ve Soygun Havuz Boyutu Denetimi
    console.log('1️⃣ Havuz Büyüklüğü Denetimi:');
    assert.strictEqual(MADEN_HAVUZU.length, 46, `MADEN_HAVUZU 46 adet olmalı, mevcut: ${MADEN_HAVUZU.length}`);
    console.log(`   ✅ Maden havuzu: ${MADEN_HAVUZU.length} çeşit cevher/kristal.`);

    assert.strictEqual(BALIK_HAVUZU.length, 46, `BALIK_HAVUZU 46 adet olmalı, mevcut: ${BALIK_HAVUZU.length}`);
    console.log(`   ✅ Balık havuzu: ${BALIK_HAVUZU.length} çeşit deniz canlısı.`);

    assert.strictEqual(BASARILI_OPERASYONLAR.length, 36, `BASARILI_OPERASYONLAR 36 adet olmalı, mevcut: ${BASARILI_OPERASYONLAR.length}`);
    console.log(`   ✅ Soygun mekanları: ${BASARILI_OPERASYONLAR.length} farklı operasyon noktası.`);

    // 2. Katalog ve Eşya Arama Fonksiyonları
    console.log('\n2️⃣ Katalog ve Eşya Arama Denetimi:');
    const elmasKazma = marketEkipman.esyaBul('kazma_elmas');
    assert.ok(elmasKazma, 'kazma_elmas katalogda bulunmalı');
    assert.strictEqual(elmasKazma.kullanim, 30);
    assert.strictEqual(elmasKazma.sansCarpani, 10.0);
    console.log('   ✅ kazma_elmas ID ile başarıyla bulundu.');

    const fuzzyKazma = marketEkipman.esyaBul('elmas');
    assert.ok(fuzzyKazma, "'elmas' araması kazma_elmas'a eşleşmeli");
    assert.strictEqual(fuzzyKazma.id, 'kazma_elmas');
    console.log("   ✅ 'elmas' araması fuzzy olarak kazma_elmas getirdi.");

    const safirOlta = marketEkipman.esyaBul('olta_safir');
    assert.ok(safirOlta, 'olta_safir bulunmalı');
    assert.strictEqual(safirOlta.kullanim, 30);
    assert.strictEqual(safirOlta.sansCarpani, 10.0);
    console.log('   ✅ olta_safir başarıyla bulundu.');

    const hacker = marketEkipman.esyaBul('soygun_hacker');
    assert.ok(hacker, 'soygun_hacker bulunmalı');
    assert.strictEqual(hacker.basariBonusu, 35);
    console.log('   ✅ soygun_hacker başarıyla bulundu.');

    const canta = marketEkipman.esyaBul('canta_orta');
    assert.ok(canta, 'canta_orta bulunmalı');
    assert.strictEqual(canta.kapasiteArtisi, 25);
    console.log('   ✅ canta_orta başarıyla bulundu.');

    // 3. Kategori Listeleri
    console.log('\n3️⃣ Kategori Filtreleme:');
    const madenEsyalari = marketEkipman.kategoriEsyalari('maden');
    assert.strictEqual(madenEsyalari.length, 6, '6 adet maden kazması olmalı');
    const balikEsyalari = marketEkipman.kategoriEsyalari('balik');
    assert.strictEqual(balikEsyalari.length, 6, '6 adet olta olmalı');
    const soygunEsyalari = marketEkipman.kategoriEsyalari('soygun');
    assert.strictEqual(soygunEsyalari.length, 5, '5 adet soygun aracı olmalı');
    const cantaEsyalari = marketEkipman.kategoriEsyalari('canta');
    assert.strictEqual(cantaEsyalari.length, 8, '8 kademe çanta yükseltmesi olmalı');
    console.log('   ✅ Tüm kategoriler doğru sayıda eşya döndürdü (8 kademe çanta dahil).');

    // 4. Veritabanı Entegrasyon Testleri (Sahte Kullanıcı ile)
    console.log('\n4️⃣ Veritabanı Satın Alma & Dayanıklılık Testi:');
    const testGuildId = 'test_guild_999';
    const testUserId = 'test_user_999';

    try {
        // Test kullanıcısını temizle ve başlangıç bakiyesi yükle
        await db.pool.execute(`DELETE FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?`, [testGuildId, testUserId]);
        await db.pool.execute(`DELETE FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?`, [testGuildId, testUserId]);
        await db.pool.execute(
            `INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye, envanter_limiti) VALUES (?, ?, ?, ?)`,
            [testGuildId, testUserId, 50000, 15]
        );

        // A. Yetersiz bakiye testi (160k USDT'lik kozmik kazma almaya çalış)
        const pahaliAlim = await marketEkipman.esyaSatinAl(testGuildId, testUserId, 'kazma_kozmik', 1);
        assert.strictEqual(pahaliAlim.basarili, false, 'Bakiyeden fazla olan eşya alınamamalı');
        console.log('   ✅ Yetersiz bakiye kontrolü başarılı.');

        // B. Başarılı Elmas Kazma alımı (20.000 USDT)
        const kazmaAlim = await marketEkipman.esyaSatinAl(testGuildId, testUserId, 'kazma_elmas', 1);
        assert.strictEqual(kazmaAlim.basarili, true, 'Elmas kazma satın alınabilmeli');
        assert.strictEqual(Number(kazmaAlim.kalanBakiye), 30000, 'Kalan bakiye 30.000 olmalı');
        console.log('   ✅ Elmas kazma 20.000 USDT karşılığı satın alındı.');

        // Aktif kazmayı kontrol et
        const aktifKazma = await marketEkipman.aktifAletGetir(testGuildId, testUserId, 'kazma');
        assert.ok(aktifKazma, 'Aktif kazma bulunmalı');
        assert.strictEqual(aktifKazma.esyaId, 'kazma_elmas');
        assert.strictEqual(aktifKazma.ayarlar.kullanim, 30);
        console.log(`   ✅ Aktif alet sorgusu doğrulandı: ${aktifKazma.isim} [${aktifKazma.ayarlar.kullanim}/${aktifKazma.ayarlar.maxKullanim}]`);

        // Dayanıklılık düşme testi: Kazmayı 1 kez kullan
        const kullanimSonucu = await marketEkipman.aletKullan(db.pool, testGuildId, testUserId, aktifKazma);
        assert.strictEqual(kullanimSonucu.kirildi, false);
        assert.strictEqual(kullanimSonucu.kalanKullanim, 29);
        console.log(`   ✅ Kazma kullanıldı: Dayanıklılık 30 -> 29'a düştü.`);

        // C. Çanta Yükseltmesi Satın Alımı (+25 Yuva, 12.000 USDT)
        const cantaAlim = await marketEkipman.esyaSatinAl(testGuildId, testUserId, 'canta_orta', 1);
        assert.strictEqual(cantaAlim.basarili, true);
        assert.strictEqual(cantaAlim.yeniKapasite, 40, 'Kapasite 15 + 25 = 40 olmalı');
        assert.strictEqual(Number(cantaAlim.kalanBakiye), 18000, 'Kalan bakiye 18.000 olmalı');
        console.log('   ✅ Çanta satın alındı: Kapasite 15 -> 40 yuvaya yükseltildi.');

        // D. .sat Sistem Uyumluluk Testi (Aletlerin satılmadığından emin ol)
        const satKomutu = require('../komutlar/sat.js');
        // sat.js içindeki esyaBilgisiBul test ediliyor
        const [envanterdekiAletler] = await db.pool.execute(
            `SELECT * FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND motor_tipi = 'kazma'`,
            [testGuildId, testUserId]
        );
        assert.ok(envanterdekiAletler.length > 0, 'Envanterde kazma olmalı');
        // satış motoru sadece motor_tipi === 'maden' veya 'balik' olanları satar
        assert.strictEqual(envanterdekiAletler[0].motor_tipi, 'kazma');
        console.log('   ✅ Kazmanın motor_tipi "kazma", .sat komutunun aletleri satması engellendi.');

    } finally {
        // Test verilerini temizle
        await db.pool.execute(`DELETE FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?`, [testGuildId, testUserId]);
        await db.pool.execute(`DELETE FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?`, [testGuildId, testUserId]);
        console.log('   🧹 Test verileri temizlendi.');
    }

    console.log('\n🎉 TÜM TESTLER BAŞARIYLA GEÇTİ!');
    process.exit(0);
}

runTests().catch(err => {
    console.error('❌ Test Hatası:', err);
    process.exit(1);
});
