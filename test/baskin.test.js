'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const baskinKomutu = require('../komutlar/moderasyon/baskin.js');

test('Baskın Komutu ve Zenginleştirilmiş Senaryo Testleri', async (t) => {
    await t.test('1. Komut Metadata ve Seçenek Doğrulaması', () => {
        assert.ok(baskinKomutu.data, 'Slash komut datası bulunmalı');
        assert.equal(baskinKomutu.data.name, 'baskin');
        assert.equal(typeof baskinKomutu.execute, 'function');

        const json = baskinKomutu.data.toJSON();
        assert.equal(json.name, 'baskin');
        assert.equal(json.options?.length, 1);
        assert.equal(json.options[0].name, 'kisi');
        assert.equal(json.options[0].required, true);
    });

    await t.test('2. Havuz Boyutları ve En Az +30 Zenginleştirme Denetimi', () => {
        const {
            BASKIN_GIFLERI,
            TAKTIK_TIMLER,
            GIRIS_YONTEMLERI,
            ITHAMLAR,
            KANIT_HAVUZU,
            SUPHELI_IFADELERI,
            SEVK_TESISLERI
        } = baskinKomutu.HAVUZLAR;

        assert.ok(ITHAMLAR.length >= 50, `İthamlar en az 50 adet olmalı (Mevcut: ${ITHAMLAR.length})`);
        assert.ok(KANIT_HAVUZU.length >= 60, `Deliller en az 60 adet olmalı (Mevcut: ${KANIT_HAVUZU.length})`);
        assert.ok(SUPHELI_IFADELERI.length >= 50, `Şüpheli ifadeleri en az 50 adet olmalı (Mevcut: ${SUPHELI_IFADELERI.length})`);
        assert.ok(TAKTIK_TIMLER.length >= 20, `Taktik timler en az 20 adet olmalı (Mevcut: ${TAKTIK_TIMLER.length})`);
        assert.ok(GIRIS_YONTEMLERI.length >= 30, `Giriş yöntemleri en az 30 adet olmalı (Mevcut: ${GIRIS_YONTEMLERI.length})`);
        assert.ok(SEVK_TESISLERI.length >= 15, `Sevk tesisleri en az 15 adet olmalı (Mevcut: ${SEVK_TESISLERI.length})`);
        assert.ok(BASKIN_GIFLERI.length >= 10, `GIF havuzu en az 10 adet olmalı (Mevcut: ${BASKIN_GIFLERI.length})`);
    });

    await t.test('3. rastgeleKanitlar Fonksiyonu ve Çeşitlilik Testi', () => {
        for (let i = 0; i < 20; i++) {
            const kanitlar = baskinKomutu.rastgeleKanitlar(3);
            assert.equal(kanitlar.length, 3, 'Tam 3 kanıt seçilmeli');
            assert.notEqual(kanitlar[0], kanitlar[1], '1. ve 2. kanıt aynı olmamalı');
            assert.notEqual(kanitlar[1], kanitlar[2], '2. ve 3. kanıt aynı olmamalı');
            assert.notEqual(kanitlar[0], kanitlar[2], '1. ve 3. kanıt aynı olmamalı');
        }
    });

    await t.test('4. Şüpheli Seçilmediğinde Hata / Yönlendirme Yanıtı', async () => {
        let repliedPayload = null;
        const fakeInteraction = {
            options: {
                getUser: () => null
            },
            user: { id: '111222333', username: 'TestCagiran' },
            reply: async (p) => { repliedPayload = p; return p; }
        };

        await baskinKomutu.execute(fakeInteraction);
        assert.ok(repliedPayload, 'Yanıt verilmeli');
        assert.ok(repliedPayload.content.includes('Lütfen baskın yapılacak şüpheliyi etiketleyin'), 'Uyarı mesajı iletilmeli');
    });

    await t.test('5. Başarılı Baskın Operasyonu Yürütme ve Embed Doğrulaması', async () => {
        let alarmPayload = null;
        let finalSendPayload = null;
        let alarmDeleted = false;

        const fakeTarget = {
            id: '999888777',
            username: 'SupheliUser',
            tag: 'SupheliUser#1234'
        };

        const fakeInteraction = {
            options: {
                getUser: (name) => (name === 'kisi' ? fakeTarget : null)
            },
            user: { id: '111222333', username: 'TestCagiran' },
            reply: async (p) => {
                alarmPayload = p;
                return {
                    delete: async () => { alarmDeleted = true; }
                };
            },
            channel: {
                send: async (p) => {
                    finalSendPayload = p;
                    return p;
                }
            }
        };

        await baskinKomutu.execute(fakeInteraction);

        assert.ok(alarmPayload, 'Alarm aşaması çalışmalı');
        assert.ok(alarmPayload.content.includes('ACİL DURUM KODU: 10-99'), 'Alarm kodu içermeli');
        assert.equal(alarmDeleted, true, 'Alarm mesajı işlem bitince silinmeli');

        assert.ok(finalSendPayload, 'Nihai baskın mesajı kanala gönderilmeli');
        assert.ok(finalSendPayload.content.includes(fakeTarget.id), 'Hedef kullanıcı etiketlenmeli');
        assert.ok(finalSendPayload.embeds && finalSendPayload.embeds.length === 1, 'Baskın embedi gönderilmeli');

        const embed = finalSendPayload.embeds[0];
        assert.ok(embed.data.title.includes('BASKIN GERÇEKLEŞTİ'), 'Başlık doğru olmalı');
        assert.equal(embed.data.color, 15158332); // #e74c3c hex decimal
        assert.ok(embed.data.description.includes(fakeTarget.id), 'Açıklama şüpheliyi içermeli');
        assert.ok(embed.data.description.includes('Olay Yerinde Ele Geçirilen Deliller'), 'Deliller listelenmeli');
        assert.ok(embed.data.description.includes('Şüphelinin İlk İfadesi'), 'Şüpheli ifadesi bulunmalı');
        assert.ok(embed.data.image && embed.data.image.url, 'Raid gif görseli bulunmalı');
    });
});
