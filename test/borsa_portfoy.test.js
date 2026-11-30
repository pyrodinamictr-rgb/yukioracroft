'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../sistemler/veritabani.js');
const {
    KOINLER,
    sembolNormalizeEt,
    anlikFiyatHesapla,
    tumPiyasaFiyatlari,
    kullaniciPortfoyuGetir,
    koinAl,
    koinSat
} = require('../sistemler/borsaMotoru.js');
const {
    borsaPiyasaEmbedi,
    borsaPiyasaButonlari,
    portfoyButonlari,
    etkilesimiIsle
} = require('../sistemler/paneller/borsaPaneli.js');
const {
    TAKMA_ADLAR,
    KomutSecenekleri,
    MesajKomutBaglami
} = require('../sistemler/prefixKomutMotoru.js');

test('Borsa & Portföy Sistemi Test Paketi', async (t) => {
    const testGuildId = `test_guild_${Date.now()}`;
    const testUserId = `test_user_${Date.now()}`;

    // Test öncesi hazırlık: Kullanıcıya 100,000 USDT bakiye ver
    await db.pool.query(
        'INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bakiye = VALUES(bakiye)',
        [testGuildId, testUserId, 100000]
    );

    t.after(async () => {
        try {
            await db.pool.query('DELETE FROM kullanici_kripto WHERE guild_id = ?', [testGuildId]);
            await db.pool.query('DELETE FROM ekonomi_sistemi WHERE guild_id = ?', [testGuildId]);
        } catch {}
    });

    await t.test('1. Sembol Normalizasyonu ve Fiyat Hesaplama', () => {
        assert.equal(sembolNormalizeEt('btc'), 'BTC');
        assert.equal(sembolNormalizeEt('bitcoin'), 'BTC');
        assert.equal(sembolNormalizeEt('ETH'), 'ETH');
        assert.equal(sembolNormalizeEt('ethereum'), 'ETH');
        assert.equal(sembolNormalizeEt('solana'), 'SOL');
        assert.equal(sembolNormalizeEt('ely'), 'ELY');
        assert.equal(sembolNormalizeEt('yukiora'), 'ELY');
        assert.equal(sembolNormalizeEt('GECERSIZ_COIN'), null);

        const btcFiyat = anlikFiyatHesapla('BTC');
        assert.ok(btcFiyat);
        assert.equal(btcFiyat.sembol, 'BTC');
        assert.ok(btcFiyat.fiyat > 0);
        assert.ok(typeof btcFiyat.yuzdeDegisim === 'number');

        const tumKurlar = tumPiyasaFiyatlari();
        assert.equal(tumKurlar.length, 4);
    });

    await t.test('2. Boş Portföy Görüntüleme', async () => {
        const portfoy = await kullaniciPortfoyuGetir(testGuildId, testUserId);
        assert.equal(portfoy.varliklar.length, 0);
        assert.equal(portfoy.toplamDeger, 0);
        assert.equal(portfoy.nakitBakiye, 100000);
        assert.equal(portfoy.toplamServet, 100000);
    });

    await t.test('3. Kripto Satın Alma (.borsa al)', async () => {
        // Geçersiz sembol
        const gecersizSonuc = await koinAl(testGuildId, testUserId, 'DOGE', 1);
        assert.equal(gecersizSonuc.basarili, false);
        assert.equal(gecersizSonuc.sebep, 'gecersiz_sembol');

        // Yetersiz bakiye (milyonluk alım)
        const yetersizSonuc = await koinAl(testGuildId, testUserId, 'BTC', 1000);
        assert.equal(yetersizSonuc.basarili, false);
        assert.equal(yetersizSonuc.sebep, 'yetersiz_bakiye');

        // Başarılı 0.5 SOL alımı
        const alimSonuc = await koinAl(testGuildId, testUserId, 'SOL', 0.5);
        assert.equal(alimSonuc.basarili, true);
        assert.equal(alimSonuc.sembol, 'SOL');
        assert.equal(alimSonuc.adet, 0.5);
        assert.ok(alimSonuc.toplamTutar > 0);

        // Portföyü kontrol et
        const portfoy = await kullaniciPortfoyuGetir(testGuildId, testUserId);
        assert.equal(portfoy.varliklar.length, 1);
        assert.equal(portfoy.varliklar[0].sembol, 'SOL');
        assert.equal(portfoy.varliklar[0].adet, 0.5);
        assert.ok(portfoy.varliklar[0].deger > 0);
        assert.equal(portfoy.varliklar[0].anlikDeger, portfoy.varliklar[0].deger);
        assert.equal(portfoy.nakitBakiye, 100000 - alimSonuc.toplamTutar);
    });

    await t.test('4. Kripto Satma (.borsa sat)', async () => {
        // Sahip olunmayan koini satmaya çalışma
        const gecersizSat = await koinSat(testGuildId, testUserId, 'ETH', 1);
        assert.equal(gecersizSat.basarili, false);
        assert.equal(gecersizSat.sebep, 'yetersiz_adet');

        // Fazla koin satmaya çalışma (0.5 SOL var, 2 SOL sat)
        const fazlaSat = await koinSat(testGuildId, testUserId, 'SOL', 2);
        assert.equal(fazlaSat.basarili, false);
        assert.equal(fazlaSat.sebep, 'yetersiz_adet');

        // Kısmi satış (0.2 SOL sat)
        const kismiSat = await koinSat(testGuildId, testUserId, 'SOL', 0.2);
        assert.equal(kismiSat.basarili, true);
        assert.equal(kismiSat.adet, 0.2);
        assert.equal(kismiSat.kalanAdet, 0.3);

        // Kalanın tamamını sat (.borsa sat SOL all)
        const tumunuSat = await koinSat(testGuildId, testUserId, 'SOL', 'all');
        assert.equal(tumunuSat.basarili, true);
        assert.equal(tumunuSat.adet, 0.3);
        assert.equal(tumunuSat.kalanAdet, 0);

        // Cüzdan boşalmalı
        const portfoy = await kullaniciPortfoyuGetir(testGuildId, testUserId);
        assert.equal(portfoy.varliklar.length, 0);
        assert.equal(portfoy.toplamDeger, 0);
    });

    await t.test('5. Borsa Paneli ve Portföy Etkileşim Güvenliği', async () => {
        const embed = borsaPiyasaEmbedi();
        assert.ok(embed.data.title);
        assert.ok(embed.data.description);

        const butonlar = borsaPiyasaButonlari();
        assert.equal(butonlar.length, 1);
        assert.equal(butonlar[0].components.length, 4);

        const pButonlar = portfoyButonlari();
        assert.equal(pButonlar.length, 1);
        assert.equal(pButonlar[0].components.length, 4);

        // 1 adet BTC verip portföy butonunun çökmediğini doğrula
        await db.pool.query(
            'INSERT INTO kullanici_kripto (guild_id, user_id, sembol, adet) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE adet = 1',
            [testGuildId, testUserId, 'BTC', 1]
        );

        let replyResult = null;
        let updateResult = null;
        const fakeInteraction = {
            customId: 'borsa_btn_cuzdan',
            guild: { id: testGuildId },
            user: { id: testUserId, username: 'TestTrader' },
            deferred: false,
            replied: false,
            isButton: () => true,
            isModalSubmit: () => false,
            reply: async (p) => { replyResult = p; return p; },
            update: async (p) => { updateResult = p; return p; }
        };

        // Bu çağrı önceden 'TypeError: Cannot read properties of undefined (reading toLocaleString)' veriyordu!
        await etkilesimiIsle(fakeInteraction);
        assert.ok(replyResult);
        assert.ok(replyResult.embeds && replyResult.embeds.length > 0);
        assert.ok(replyResult.embeds[0].data.description.includes('Bitcoin (BTC)'));
    });

    await t.test('6. Prefix Motoru ve Takma Adlar (Routing)', () => {
        assert.equal(TAKMA_ADLAR['portfoy'], 'portfoy');
        assert.equal(TAKMA_ADLAR['portföy'], 'portfoy');
        assert.equal(TAKMA_ADLAR['cuzdan'], 'portfoy');
        assert.equal(TAKMA_ADLAR['cüzdan'], 'portfoy');
        assert.equal(TAKMA_ADLAR['kripto'], 'borsa');

        // .borsa al BTC 1
        const fakeMsg1 = { content: '.borsa al BTC 1', author: { id: testUserId }, guild: { id: testGuildId } };
        const baglam1 = new KomutSecenekleri(fakeMsg1, ['al', 'BTC', '1'], 'borsa', 50000);
        assert.equal(baglam1.getString('islem'), 'al');
        assert.equal(baglam1.getString('sembol'), 'BTC');
        assert.equal(baglam1.getString('adet'), '1');

        // .borsa al 2 SOL (ters argüman sırası desteği)
        const fakeMsg2 = { content: '.borsa al 2 SOL', author: { id: testUserId }, guild: { id: testGuildId } };
        const baglam2 = new KomutSecenekleri(fakeMsg2, ['al', '2', 'SOL'], 'borsa', 50000);
        assert.equal(baglam2.getString('islem'), 'al');
        assert.equal(baglam2.getString('sembol'), 'SOL');
        assert.equal(baglam2.getString('adet'), '2');

        // .borsa sat BTC all
        const fakeMsg3 = { content: '.borsa sat BTC all', author: { id: testUserId }, guild: { id: testGuildId } };
        const baglam3 = new KomutSecenekleri(fakeMsg3, ['sat', 'BTC', 'all'], 'borsa', 50000);
        assert.equal(baglam3.getString('islem'), 'sat');
        assert.equal(baglam3.getString('sembol'), 'BTC');
        assert.equal(baglam3.getString('adet'), 'all');

        // .borsa cuzdan
        const fakeMsg4 = { content: '.borsa cuzdan', author: { id: testUserId }, guild: { id: testGuildId } };
        const baglam4 = new KomutSecenekleri(fakeMsg4, ['cuzdan'], 'borsa', 50000);
        assert.equal(baglam4.getString('islem'), 'cuzdan');
    });
});
