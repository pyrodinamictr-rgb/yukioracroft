'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const panel = require('../sistemler/paneller/itirafPaneli.js');
const db = require('../sistemler/veritabani.js');

test('Yukiora Anonim İtiraf ve Web Loglama Testleri', async (t) => {
    await t.test('1. İtiraf Paneli Embed & Buton Tasarımı', () => {
        const embed = panel.itirafPaneliEmbediOlustur();
        assert.ok(embed, 'Embed üretilmelidir');
        assert.ok(embed.data.title.includes('İtiraf'), 'Başlık itiraf içermeli');
        assert.ok(embed.data.image?.url, 'Estetik banner görseli bulunmalı');

        const rows = panel.itirafPaneliButonlariOlustur();
        assert.equal(rows.length, 1);
        const btns = rows[0].components;
        assert.equal(btns.length, 2, 'İki buton bulunmalı (İçini Dök ve Kurallar)');
        assert.equal(btns[0].data.custom_id, 'itiraf_modal_ac');
        assert.equal(btns[1].data.custom_id, 'itiraf_kurallar_bilgi');
    });

    await t.test('2. Anonim İtiraf Gönderimi ve Yazarın Loglanması (Kim Ne Yazmış)', async () => {
        let sentEmbed = null;
        let sentComponents = null;

        const mockChannel = {
            id: 'mock_channel_123',
            guild: { id: '1524712653606490223', name: 'Yukiora Test' },
            send: async (payload) => {
                sentEmbed = payload.embeds[0];
                sentComponents = payload.components;
                return { id: 'mock_msg_456' };
            }
        };

        const testYazar = {
            id: '1529227615590678568',
            username: 'itirafci_uye',
            discriminator: '0',
            tag: 'itirafci_uye',
            globalName: 'İtirafçı Üye',
            source: 'Discord Modal'
        };

        const kayit = await panel.kanalaAnonimItirafGonder(mockChannel, {
            guildId: '1524712653606490223',
            metin: 'Bu bir test itirafıdır ve gizlidir.',
            kime: 'Yetkili Ekibi',
            kategori: 'Sır & Gizem',
            author: testYazar
        });

        assert.ok(kayit, 'Kayıt oluşmalı');
        assert.ok(kayit.id.startsWith('itf_'));
        assert.equal(kayit.metin, 'Bu bir test itirafıdır ve gizlidir.');

        // Yazar bilgisi kayıt içinde eksiksiz bulunmalı (Dashboard için)
        assert.equal(kayit.author.id, testYazar.id);
        assert.equal(kayit.author.username, testYazar.username);
        assert.equal(kayit.author.source, 'Discord Modal');

        // Discord embed'inde yazarın adı veya kimliği KESİNLİKLE GEÇMEMELİ (Anonimlik)
        const embedText = JSON.stringify(sentEmbed.data);
        assert.ok(!embedText.includes(testYazar.id), 'Embed Discord ID içermemeli');
        assert.ok(!embedText.includes(testYazar.username), 'Embed kullanıcı adı içermemeli');
        assert.ok(embedText.includes('Anonim İtiraf'), 'Embed anonim başlığı içermeli');

        // Arşivden ve kanaldan silme testi
        await panel.itirafSil(kayit.id);
        const guncel = panel.durumVeArsivGetir('1524712653606490223');
        const varMi = guncel.confessions.some(x => x.id === kayit.id);
        assert.equal(varMi, false, 'İtiraf silindikten sonra arşivde yer almamalı');
    });

    await t.test('3. Kural İhlali Filtresi ve Otomatik İçerik Engeli', () => {
        // Davet linki engeli
        const linkTest = panel.itirafMetniKuralKontrolu('Gelin bizim sunucuya discord.gg/yukiora çok iyi');
        assert.equal(linkTest.uygun, false, 'Davet linki engellenmeli');
        assert.ok(linkTest.sebep.includes('davet'), 'Sebep davet belirtmeli');

        // Toplu etiket engeli
        const mentionTest = panel.itirafMetniKuralKontrolu('Buradaki herkes dikkat etsin @everyone selam');
        assert.equal(mentionTest.uygun, false, 'Toplu etiket engellenmeli');
        assert.ok(mentionTest.sebep.includes('etiket'), 'Sebep etiket belirtmeli');

        // Telefon numarası / ifşa engeli
        const ifsaTest = panel.itirafMetniKuralKontrolu('Beni bu numaradan arayın 0555 123 45 67 hemen');
        assert.equal(ifsaTest.uygun, false, 'Telefon numarası engellenmeli');

        // Geçerli temiz itiraf
        const temizTest = panel.itirafMetniKuralKontrolu('Seni uzaktan izlemek bile içimi ısıtıyor ama söyleyemiyorum.');
        assert.equal(temizTest.uygun, true, 'Temiz itiraf kabul edilmeli');
    });

    await t.test('4. Kullanıcı Bloke / Engel Sistemi (Veritabanı Entegrasyonu)', async () => {
        const testGuildId = '1524712653606490223';
        const testUserId = 'test_bloke_user_' + Date.now();

        // 1. Başlangıçta engelli olmamalı
        let engelli = await db.itirafEngelliMi(testGuildId, testUserId);
        assert.equal(engelli, null, 'Başlangıçta kullanıcı engelli olmamalı');

        // 2. Kullanıcıyı bloke et
        await db.itirafEngelle(testGuildId, testUserId, 'TestUser#0001', 'Uygunsuz ve hakaret içeren itiraf gönderimi', '12345', 'Admin');
        engelli = await db.itirafEngelliMi(testGuildId, testUserId);
        assert.ok(engelli, 'Kullanıcı engelli listesinde bulunmalı');
        assert.equal(engelli.user_id, testUserId);
        assert.equal(engelli.sebep, 'Uygunsuz ve hakaret içeren itiraf gönderimi');

        // 3. Liste getirme
        const liste = await db.itirafEngellileriGetir(testGuildId);
        assert.ok(liste.some(x => x.user_id === testUserId), 'Engelliler listesinde yer almalı');

        // 4. Engeli kaldır
        const kaldirildi = await db.itirafEngeliKaldir(testGuildId, testUserId);
        assert.equal(kaldirildi, true, 'Engel başarıyla kaldırılmalı');
        engelli = await db.itirafEngelliMi(testGuildId, testUserId);
        assert.equal(engelli, null, 'Engel kalktıktan sonra null dönmeli');
    });
});
