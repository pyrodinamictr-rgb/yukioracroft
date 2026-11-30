'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../sistemler/veritabani.js');
const afkMotoru = require('../sistemler/afkMotoru.js');
const afkKomut = require('../komutlar/sosyal/afk.js');

test('Yukiora AFK Sistemi Entegrasyon Testleri', async (t) => {
    const TEST_GUILD_ID = 'test_guild_afk_999';
    const TEST_USER_1 = 'test_user_afk_001';
    const TEST_USER_2 = 'test_user_afk_002';

    t.after(async () => {
        try {
            await db.afkKaldir(TEST_GUILD_ID, TEST_USER_1);
            await db.afkKaldir(TEST_GUILD_ID, TEST_USER_2);
            afkMotoru.onbellegiTemizle();
        } catch {}
    });

    await t.test('1. Veritabanı AFK Tablosu ve Temel CRUD İşlemleri', async () => {
        await db.hazir();

        // Temizle
        await db.afkKaldir(TEST_GUILD_ID, TEST_USER_1);

        // AFK Yap
        const kayit = await db.afkYap(TEST_GUILD_ID, TEST_USER_1, 'Kod yazıyorum');
        assert.equal(kayit.sebep, 'Kod yazıyorum');

        // Bilgi Sorgula
        const bilgi = await db.afkBilgi(TEST_GUILD_ID, TEST_USER_1);
        assert.ok(bilgi);
        assert.equal(bilgi.sebep, 'Kod yazıyorum');

        // Güncelle
        await db.afkYap(TEST_GUILD_ID, TEST_USER_1, 'Yemek yiyorum');
        const guncelBilgi = await db.afkBilgi(TEST_GUILD_ID, TEST_USER_1);
        assert.equal(guncelBilgi.sebep, 'Yemek yiyorum');

        // Tüm aktif AFK'ları listele
        const tumu = await db.tumAktifAfklariGetir();
        assert.ok(Array.isArray(tumu));
        const bulunan = tumu.find(k => k.guild_id === TEST_GUILD_ID && k.user_id === TEST_USER_1);
        assert.ok(bulunan);

        // Kaldır
        const silindi = await db.afkKaldir(TEST_GUILD_ID, TEST_USER_1);
        assert.equal(silindi, true);
        const silinmisBilgi = await db.afkBilgi(TEST_GUILD_ID, TEST_USER_1);
        assert.equal(silinmisBilgi, null);
    });

    await t.test('2. AFK Motoru Bellek ve Önbellek Yönetimi', async () => {
        afkMotoru.onbellegiTemizle();

        // AFK Yap
        await afkMotoru.afkYap(TEST_GUILD_ID, TEST_USER_1, 'Ders çalışıyor');
        const hafizaBilgi = afkMotoru.afkGetir(TEST_GUILD_ID, TEST_USER_1);
        assert.ok(hafizaBilgi);
        assert.equal(hafizaBilgi.sebep, 'Ders çalışıyor');

        // DB ile senkron kontrolü
        const dbBilgi = await db.afkBilgi(TEST_GUILD_ID, TEST_USER_1);
        assert.ok(dbBilgi);
        assert.equal(dbBilgi.sebep, 'Ders çalışıyor');

        // AFK Kaldır
        await afkMotoru.afkKaldir(TEST_GUILD_ID, TEST_USER_1);
        assert.equal(afkMotoru.afkGetir(TEST_GUILD_ID, TEST_USER_1), null);
    });

    await t.test('3. AFK Kullanıcı Etiketlendiğinde 2 Saniye Sonra Silinen Mesaj Denetimi', async () => {
        // Kullanıcı 1 AFK yapılır
        await afkMotoru.afkYap(TEST_GUILD_ID, TEST_USER_1, 'Film izliyorum');

        let replyGonderildi = null;
        let deleteCagirildi = false;

        // Mock Discord Mesajı (Kullanıcı 2, Kullanıcı 1'i etiketler)
        const mockMentions = new Map();
        mockMentions.set(TEST_USER_1, { id: TEST_USER_1, bot: false });

        const mockMessage = {
            author: { id: TEST_USER_2, bot: false },
            guild: { id: TEST_GUILD_ID },
            content: `Hey <@${TEST_USER_1}> film nasıl?`,
            mentions: { users: mockMentions },
            reply: async (data) => {
                replyGonderildi = data;
                return {
                    delete: async () => {
                        deleteCagirildi = true;
                    }
                };
            }
        };

        const sonuc = await afkMotoru.mesajKontrol(mockMessage);
        assert.equal(sonuc, true);
        assert.ok(replyGonderildi);
        assert.ok(replyGonderildi.content.includes(TEST_USER_1));
        assert.ok(replyGonderildi.content.includes('Film izliyorum'));
        assert.ok(replyGonderildi.content.includes('sebebiyle AFK'));

        // 2 saniyelik zaman aşımı simülasyonu
        await new Promise(r => setTimeout(r, 2100));
        assert.equal(deleteCagirildi, true, 'Botun AFK bildirim mesajı 2 saniye sonra silinmelidir.');
    });

    await t.test('4. AFK Kullanıcı Mesaj Yazdığında Otomatik AFK Modundan Çıkış', async () => {
        // Kullanıcı 1 AFK modundadır
        await afkMotoru.afkYap(TEST_GUILD_ID, TEST_USER_1, 'Kahve molası');
        assert.ok(afkMotoru.afkGetir(TEST_GUILD_ID, TEST_USER_1));

        let donusMesaji = null;
        const mockMessage = {
            author: { id: TEST_USER_1, bot: false },
            guild: { id: TEST_GUILD_ID },
            content: 'Selam millet ben geldim',
            mentions: { users: new Map() },
            reply: async (data) => {
                donusMesaji = data;
                return { delete: async () => {} };
            }
        };

        await afkMotoru.mesajKontrol(mockMessage);

        // Kullanıcının AFK modu kaldırılmış olmalıdır
        assert.equal(afkMotoru.afkGetir(TEST_GUILD_ID, TEST_USER_1), null);
        assert.ok(donusMesaji);
        assert.ok(donusMesaji.content.includes('Hoş geldin'));
        assert.ok(donusMesaji.content.includes('AFK modundan çıktın'));
    });

    await t.test('5. .afk Komutu Yürütme ve Sebebi Güncelleme', async () => {
        let komutYaniti = null;
        let komutMesajiSilindi = false;

        const fakeInteraction = {
            user: { id: TEST_USER_2 },
            author: { id: TEST_USER_2 },
            guild: { id: TEST_GUILD_ID },
            args: ['Spor', 'yapıyorum'],
            options: { getString: () => null },
            message: {
                delete: async () => { komutMesajiSilindi = true; }
            },
            reply: async (data) => {
                komutYaniti = data;
                return { delete: async () => {} };
            }
        };

        await afkKomut.execute(fakeInteraction);

        const afkBilgi = afkMotoru.afkGetir(TEST_GUILD_ID, TEST_USER_2);
        assert.ok(afkBilgi);
        assert.equal(afkBilgi.sebep, 'Spor yapıyorum');
        assert.ok(komutYaniti.content.includes('Spor yapıyorum'));
        assert.ok(komutYaniti.content.includes('AFK moduna geçtiniz'));
    });
});
