'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../sistemler/veritabani.js');
const iliskiKomutu = require('../komutlar/sosyal/iliski.js');
const hediyeKomutu = require('../komutlar/sosyal/hediye.js');
const sarilKomutu = require('../komutlar/sosyal/saril.js');
const opKomutu = require('../komutlar/sosyal/op.js');
const sevKomutu = require('../komutlar/sosyal/sev.js');
const {
    BEKLEME_SURESI_MS,
    HEDIYE_KATALOGU,
    kalpBari,
    askSeviyesiGetir,
    iliskiDashboardEmbedi,
    iliskiDashboardButonlari,
    hediyeSatinAlVeGonder,
    etkilesimiIsle
} = require('../sistemler/paneller/iliskiPaneli.js');

test('Yukiora İlişki, Kasa ve Hediye Sistemi Testleri', async (t) => {
    const testGuildId = '1524712653606490223';
    const testUser1 = {
        id: 'test_iliski_u1_' + Date.now(),
        username: 'AsikAli',
        displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/1.png'
    };
    const testUser2 = {
        id: 'test_iliski_u2_' + Date.now(),
        username: 'AsikAyse',
        displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/2.png'
    };

    await t.test('1. Cooldown Süresi Kesinlikle 30 Dakika Olmalı', () => {
        assert.equal(BEKLEME_SURESI_MS, 30 * 60 * 1000, 'Bekleme süresi 30 dakika (1.800.000 ms) olmalı');
    });

    await t.test('2. Aşk Seviyeleri ve Kalp Barı Hesaplaması (Developer Portal Emojileriyle)', () => {
        const sev1 = askSeviyesiGetir(100);
        assert.equal(sev1.seviye, 1);
        assert.equal(sev1.unvan, 'Yeni Başlayan Âşıklar');
        assert.ok(String(sev1.emoji.tag || sev1.emoji).includes(':'), 'Custom emoji formatı olmalı');

        const sev2 = askSeviyesiGetir(180);
        assert.equal(sev2.seviye, 2);
        assert.equal(sev2.unvan, 'Tatlı Çift');
        assert.ok(String(sev2.emoji.tag || sev2.emoji).includes(':'));

        const sev3 = askSeviyesiGetir(250);
        assert.equal(sev3.seviye, 3);
        assert.equal(sev3.unvan, 'Tutkulu Sevgililer');
        assert.ok(String(sev3.emoji.tag || sev3.emoji).includes(':'));

        const sev4 = askSeviyesiGetir(350);
        assert.equal(sev4.seviye, 4);
        assert.equal(sev4.unvan, 'Kırılmaz Bağ');
        assert.ok(String(sev4.emoji.tag || sev4.emoji).includes(':'));

        const sev5 = askSeviyesiGetir(450);
        assert.equal(sev5.seviye, 5);
        assert.equal(sev5.unvan, 'Efsanevi Aşk');
        assert.ok(String(sev5.emoji.tag || sev5.emoji).includes(':'));

        const sev6 = askSeviyesiGetir(500);
        assert.equal(sev6.seviye, 6);
        assert.equal(sev6.unvan, 'Sonsuz & Kusursuz Çift');
        assert.ok(String(sev6.emoji.tag || sev6.emoji).includes(':'));

        const barMetni = kalpBari(300);
        assert.ok(barMetni.includes('Kırılmaz Bağ'));
        assert.ok(barMetni.includes('%60'));
        assert.ok(barMetni.includes('300 / 500 Puan'));
    });

    await t.test('3. Bekar Kullanıcı Kartı (Yalnız Kalpler Modu)', async () => {
        await db.hazir();
        const bekarUser = { id: 'bekar_user_test', username: 'YalnizKurt', displayAvatarURL: () => null };

        const sonuc = await iliskiDashboardEmbedi(testGuildId, bekarUser);
        assert.equal(sonuc.evliMi, false);
        assert.ok(sonuc.embed.data.title.includes('Bekarlık Sultanlıktır'));
    });

    await t.test('4. Evlilik Kaydı Oluşturma ve Zengin Aşk Kartı Doğrulaması', async () => {
        // Test evliliği ve bakiye ekle
        await db.pool.query(
            'INSERT INTO kullanici_evlilik (guild_id, user_id, partner_id, yuzuk, ortak_kasa, sevgi_puani, son_sarilma, evlilik_tarihi) VALUES (?, ?, ?, ?, ?, ?, NULL, NOW()) ON DUPLICATE KEY UPDATE partner_id = VALUES(partner_id)',
            [testGuildId, testUser1.id, testUser2.id, 'Zümrüt Elmas Yüzük', 5000, 220]
        );
        await db.pool.query(
            'INSERT INTO kullanici_evlilik (guild_id, user_id, partner_id, yuzuk, ortak_kasa, sevgi_puani, son_sarilma, evlilik_tarihi) VALUES (?, ?, ?, ?, ?, ?, NULL, NOW()) ON DUPLICATE KEY UPDATE partner_id = VALUES(partner_id)',
            [testGuildId, testUser2.id, testUser1.id, 'Zümrüt Elmas Yüzük', 5000, 220]
        );

        // Kullanıcı 1'e cüzdan bakiyesi ver
        await db.pool.query(
            'INSERT INTO ekonomi_sistemi (guild_id, user_id, bakiye) VALUES (?, ?, 25000) ON DUPLICATE KEY UPDATE bakiye = 25000',
            [testGuildId, testUser1.id]
        );

        const sonuc = await iliskiDashboardEmbedi(testGuildId, testUser1);
        assert.equal(sonuc.evliMi, true);
        assert.equal(sonuc.partnerId, testUser2.id);
        assert.ok(sonuc.embed.data.title.includes('Romantik Evlilik'));
        assert.ok(sonuc.embed.data.description.includes('Zümrüt Elmas Yüzük'));
        assert.ok(sonuc.embed.data.description.includes('5.000 USDT'));
        assert.ok(sonuc.embed.data.description.includes('Sevgi Gösterisi Hazır'));

        // Butonları kontrol et
        const butonlar = iliskiDashboardButonlari(testUser2.id);
        assert.equal(butonlar.length, 2, '2 satır buton bulunmalı');
        const customIds = butonlar.flatMap(r => r.components.map(b => b.data.custom_id));
        assert.ok(customIds.includes(`iliski_btn_saril_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_op_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_sev_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_yatir_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_cek_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_hediye_${testUser2.id}`));
        assert.ok(customIds.includes(`iliski_btn_bosan_${testUser2.id}`));
    });

    await t.test('5. Eşe Sarılma (İlk Sarılma Başarılı & +10 Puan)', async () => {
        let replied = null;
        const fakeInteraction = {
            guild: { id: testGuildId },
            user: testUser1,
            options: {
                args: ['saril'],
                getSubcommand: () => 'saril',
                getUser: () => testUser2
            },
            client: {
                users: {
                    fetch: async () => testUser2
                }
            },
            reply: async (p) => { replied = p; return p; }
        };

        await iliskiKomutu.execute(fakeInteraction);
        assert.ok(replied, 'Yanıt verilmeli');
        assert.ok(replied.content.includes(testUser2.id), 'Partner etiketlenmeli');
        assert.ok(replied.embeds && replied.embeds.length === 1, 'Sarılma embedi gitmeli');
        assert.ok(replied.embeds[0].data.description.includes('+10 Sevgi Puanı'), '10 puan kazanıldığı yazmalı');

        // DB kontrolü
        const [rows] = await db.pool.query('SELECT sevgi_puani, son_sarilma FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser1.id]);
        assert.equal(rows[0].sevgi_puani, 230, 'Sevgi puanı 220 den 230 a çıkmalı');
        assert.ok(rows[0].son_sarilma, 'son_sarilma güncellenmeli');
    });

    await t.test('6. 30 Dakikalık Cooldown Devredeyken İkinci Sarılmanın Engellenmesi', async () => {
        let replied = null;
        const fakeInteraction = {
            guild: { id: testGuildId },
            user: testUser1,
            options: {
                args: ['saril'],
                getSubcommand: () => 'saril',
                getUser: () => testUser2
            },
            client: {
                users: {
                    fetch: async () => testUser2
                }
            },
            reply: async (p) => { replied = p; return p; }
        };

        await iliskiKomutu.execute(fakeInteraction);
        assert.ok(replied, 'Yanıt verilmeli');
        assert.ok(replied.content.includes('Eşinize daha yeni sarıldınız!'), 'Cooldown uyarısı verilmeli');
        assert.ok(replied.content.includes('dakika'), 'Kalan dakika bilgisi içermeli');
        assert.ok(replied.content.includes('<t:'), 'Discord göreceli zaman sayacı içermeli');
    });

    await t.test('7. 20 Zengin Romantik Hediye Kataloğu Doğrulaması', () => {
        assert.equal(HEDIYE_KATALOGU.length, 20, 'Katalogda tam 20 özel romantik hediye bulunmalı');
        for (const h of HEDIYE_KATALOGU) {
            assert.ok(h.id, 'Hediye id bulunmalı');
            assert.ok(h.kod, 'Hediye kod bulunmalı');
            assert.ok(h.isim, 'Hediye isim bulunmalı');
            assert.ok(h.fiyat > 0, 'Hediye fiyat pozitif olmalı');
            assert.ok(h.puan > 0, 'Sevgi puanı pozitif olmalı');
            const emojiStr = String(h.emoji.tag || h.emoji);
            assert.ok(emojiStr.includes(':'), `Emoji Developer Portal emojisi olmalı (${h.isim})`);
        }
    });

    await t.test('8. Hediye Satın Alma ve Teslim Etme Motoru', async () => {
        // Gül buketi gönder (150 USDT, +5 Puan)
        const sonuc = await hediyeSatinAlVeGonder({
            guildId: testGuildId,
            senderUser: testUser1,
            targetPartnerId: testUser2.id,
            hediyeId: 'gul_150'
        });

        assert.equal(sonuc.success, true, 'Gül satın alma başarılı olmalı');
        assert.equal(sonuc.hediye.kod, 'gul');
        assert.equal(sonuc.yeniPuan, 235, 'Sevgi puanı 230 + 5 = 235 olmalı');

        // Bakiye kontrolü: 25.000 - 150 = 24.850
        const [bRows] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser1.id]);
        assert.equal(Number(bRows[0].bakiye), 24850);

        // İkinci partnerin puanı da güncellenmeli
        const [p2Rows] = await db.pool.query('SELECT sevgi_puani FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser2.id]);
        assert.equal(Number(p2Rows[0].sevgi_puani), 235);
    });

    await t.test('9. Panel Modal İşlemleri: Kasaya Para Yatırma (.yatir all ve tutar)', async () => {
        let modalReply = null;
        const fakeModalSubmit = {
            customId: `iliski_modal_yatir_${testUser2.id}`,
            guild: { id: testGuildId },
            user: testUser1,
            isModalSubmit: () => true,
            isButton: () => false,
            isStringSelectMenu: () => false,
            fields: {
                getTextInputValue: (field) => field === 'yatir_miktar' ? '2000' : ''
            },
            reply: async (p) => { modalReply = p; return p; }
        };

        await etkilesimiIsle(fakeModalSubmit);
        assert.ok(modalReply, 'Modal yanıt vermeli');
        assert.ok(modalReply.content.includes('2.000 USDT'), 'Yatırılan miktar yazmalı');

        // Kasayı kontrol et: Başlangıçta 5.000 vardı, şimdi 7.000 olmalı
        const [kRows] = await db.pool.query('SELECT ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser1.id]);
        assert.equal(Number(kRows[0].ortak_kasa), 7000);
    });

    await t.test('10. Panel Modal İşlemleri: Kasadan Para Çekme (.cek)', async () => {
        let modalReply = null;
        const fakeModalSubmit = {
            customId: `iliski_modal_cek_${testUser2.id}`,
            guild: { id: testGuildId },
            user: testUser1,
            isModalSubmit: () => true,
            isButton: () => false,
            isStringSelectMenu: () => false,
            fields: {
                getTextInputValue: (field) => field === 'cek_miktar' ? '1500' : ''
            },
            reply: async (p) => { modalReply = p; return p; }
        };

        await etkilesimiIsle(fakeModalSubmit);
        assert.ok(modalReply, 'Modal yanıt vermeli');
        assert.ok(modalReply.content.includes('1.500 USDT'), 'Çekilen miktar yazmalı');

        // Kasayı kontrol et: 7000 - 1500 = 5500
        const [kRows] = await db.pool.query('SELECT ortak_kasa FROM kullanici_evlilik WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser1.id]);
        assert.equal(Number(kRows[0].ortak_kasa), 5500);
    });

    await t.test('11. Panel Select Menu İşlemleri: Hediye Menüsünden Seçim Yapma', async () => {
        let selectReply = null;
        const fakeSelectMenu = {
            customId: `iliski_secim_hediye_${testUser2.id}`,
            guild: { id: testGuildId },
            user: testUser1,
            values: ['cikolata_300'],
            isModalSubmit: () => false,
            isButton: () => false,
            isStringSelectMenu: () => true,
            reply: async (p) => { selectReply = p; return p; }
        };

        await etkilesimiIsle(fakeSelectMenu);
        assert.ok(selectReply, 'Select menu yanıt vermeli');
        assert.ok(selectReply.embeds && selectReply.embeds.length === 1, 'Hediye embedi gitmeli');
        assert.ok(selectReply.embeds[0].data.title.includes('El Yapımı Çikolata Kutusu'), 'Seçilen hediye başlıkta olmalı');
        assert.ok(selectReply.embeds[0].data.description.includes('+10 Sevgi Puanı'), '10 puan kazancı olmalı');
    });

    await t.test('12. Standalone .hediye ve .iliski hediye Komutları Eşlemesi', async () => {
        assert.equal(typeof hediyeKomutu.execute, 'function');
        assert.equal(hediyeKomutu.data.name, 'hediye');

        let hediyeReply = null;
        const fakeDirectHediye = {
            guild: { id: testGuildId },
            user: testUser1,
            options: {
                args: ['ayi'],
                getString: (opt) => opt === 'hediye' ? 'ayi' : null,
                getUser: () => null
            },
            reply: async (p) => { hediyeReply = p; return p; }
        };

        await hediyeKomutu.execute(fakeDirectHediye);
        assert.ok(hediyeReply, 'Doğrudan hediye komutu yanıt vermeli');
        assert.ok(hediyeReply.embeds && hediyeReply.embeds.length === 1);
        assert.ok(hediyeReply.embeds[0].data.title.includes('Pofuduk Kalpli Oyuncak Ayıcık'));
    });

    await t.test('13. Standalone .saril, .op ve .sev Komutlarının Eşlemesi', async () => {
        assert.equal(typeof sarilKomutu.execute, 'function');
        assert.equal(typeof opKomutu.execute, 'function');
        assert.equal(typeof sevKomutu.execute, 'function');

        assert.equal(sarilKomutu.data.name, 'saril');
        assert.equal(opKomutu.data.name, 'op');
        assert.equal(sevKomutu.data.name, 'sev');
    });

    // Test verilerini temizle
    await db.pool.query('DELETE FROM kullanici_evlilik WHERE guild_id = ? AND (user_id = ? OR user_id = ?)', [testGuildId, testUser1.id, testUser2.id]);
    await db.pool.query('DELETE FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUser1.id]);
});
