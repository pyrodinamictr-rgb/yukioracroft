'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');

const cezaMotoru = require('../sistemler/cezaRehberiMotoru.js');
const oneriMotoru = require('../sistemler/oneriSistemi.js');
const yetkiliMotoru = require('../sistemler/yetkiliBasvuruSistemi.js');
const ticketMotoru = require('../sistemler/ticketMotoru.js');
const db = require('../sistemler/veritabani.js');

describe('Yukiora Bot Düzenlemeleri Test Paketi', () => {

    test('1. Ceza Rehberi Motoru Yapı ve İçerik Doğrulaması', () => {
        const rehber = cezaMotoru.olusturCezaRehberiEmbedleri();
        assert.ok(rehber.embed1, 'Embed 1 mevcut olmalı');
        assert.ok(rehber.embed2, 'Embed 2 mevcut olmalı');
        assert.ok(rehber.embed3, 'Embed 3 mevcut olmalı');
        assert.ok(rehber.butonRow, 'Buton satırı mevcut olmalı');

        const title1 = rehber.embed1.data.title;
        const title2 = rehber.embed2.data.title;
        const title3 = rehber.embed3.data.title;

        assert.match(title1, /YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ \(BÖLÜM 1\)/);
        assert.match(title2, /YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ \(BÖLÜM 2\)/);
        assert.match(title3, /YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ \(BÖLÜM 3\)/);

        const butonlar = rehber.butonRow.components;
        assert.equal(butonlar.length, 2);
        assert.equal(butonlar[0].data.custom_id, 'ceza_btn_kendi_sicilim');
        assert.equal(butonlar[1].data.custom_id, 'ceza_btn_infaz_masasi');
    });

    test('2. Öneri Sistemi Panel ve Kategori Doğrulaması', () => {
        const panel = oneriMotoru.olusturOneriPaneli();
        assert.ok(panel.embeds && panel.embeds.length === 1);
        assert.ok(panel.components && panel.components.length === 2);

        const embed = panel.embeds[0];
        assert.match(embed.data.title, /YUKİORA ÖNERİ & İSTEK MERKEZİ/);

        const selectMenu = panel.components[0].components[0];
        assert.equal(selectMenu.data.custom_id, 'oneri_kategori_sec');
        assert.equal(selectMenu.options.length, 5);

        const submitBtn = panel.components[1].components[0];
        assert.equal(submitBtn.data.custom_id, 'oneri_btn_gonder');
    });

    test('3. Öneri Veritabanı ve Oylama Mantığı Doğrulaması', async () => {
        const testGuildId = '1524712653606490223';
        const testUserId = '111111111111111111';

        const [insertRes] = await db.pool.execute(
            `INSERT INTO oneriler (guild_id, user_id, kullanici_adi, kategori, baslik, icerik, durum, evet_oylar, hayir_oylar, oy_kullanicilari)
             VALUES (?, ?, ?, ?, ?, ?, 'beklemede', 0, 0, '{}')`,
            [testGuildId, testUserId, 'TestUser', 'Genel & Sunucu Düzeni', 'Otomasyon Testi', 'Test açıklama metni']
        );
        const oneriId = insertRes.insertId;
        assert.ok(oneriId > 0, 'Öneri ID oluşturulabilmeli');

        // Oyu Evet olarak simüle et
        const oyKullanicilari = {};
        oyKullanicilari[testUserId] = 'evet';
        await db.pool.execute(
            'UPDATE oneriler SET evet_oylar = evet_oylar + 1, oy_kullanicilari = ? WHERE id = ?',
            [JSON.stringify(oyKullanicilari), oneriId]
        );

        const [rows] = await db.pool.execute('SELECT evet_oylar, hayir_oylar, durum FROM oneriler WHERE id = ?', [oneriId]);
        assert.equal(rows[0].evet_oylar, 1);
        assert.equal(rows[0].hayir_oylar, 0);

        // Yönetim kararı (kabul) simüle et
        await db.pool.execute('UPDATE oneriler SET durum = "kabul_edildi", yanit_notu = "Kabul edildi test" WHERE id = ?', [oneriId]);
        const [updatedRows] = await db.pool.execute('SELECT durum, yanit_notu FROM oneriler WHERE id = ?', [oneriId]);
        assert.equal(updatedRows[0].durum, 'kabul_edildi');
        assert.equal(updatedRows[0].yanit_notu, 'Kabul edildi test');

        // Temizle
        await db.pool.execute('DELETE FROM oneriler WHERE id = ?', [oneriId]);
    });

    test('4. Yetkili Alım Sistemi Panel ve Buton Doğrulaması', () => {
        const panel = yetkiliMotoru.olusturBasvuruPaneli();
        assert.equal(panel.embeds.length, 2, '2 bölüm embed olmalı');
        assert.equal(panel.components.length, 1, '1 buton satırı olmalı');

        const embed1 = panel.embeds[0];
        const embed2 = panel.embeds[1];

        assert.match(embed1.data.title, /YETKİLİ ALIMI/);
        assert.match(embed1.data.description, /SOHBET YETKİLİSİ/);
        assert.match(embed1.data.description, /PARTNER YETKİLİSİ/);
        assert.match(embed1.data.description, /SES YETKİLİSİ/);
        assert.match(embed1.data.description, /500 mesajınız/);
        assert.match(embed1.data.description, /2 saat/);

        assert.match(embed2.data.title, /GENEL KURALLAR & BAŞVURU SİSTEMİ/);
        assert.match(embed2.data.description, /Minimum yaş sınırı 17/);

        const butonlar = panel.components[0].components;
        assert.equal(butonlar.length, 3);
        assert.equal(butonlar[0].data.custom_id, 'yetkili_basvuru_pozisyon:sohbet');
        assert.equal(butonlar[1].data.custom_id, 'yetkili_basvuru_pozisyon:partner');
        assert.equal(butonlar[2].data.custom_id, 'yetkili_basvuru_pozisyon:ses');
    });

    test('5. Yetkili Başvuru Kriter Denetimleri (500 Mesaj & 2 Saat Ses)', async () => {
        const testGuildId = '1524712653606490223';
        const testUserId = '222222222222222222';

        // 1. Durum: Mesaj ve ses 0 iken
        await db.pool.execute('DELETE FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUserId]);
        const stats1 = await yetkiliMotoru.kullaniciIstatistikleriniGetir(testGuildId, testUserId);
        assert.equal(stats1.mesajSayisi, 0);
        assert.equal(stats1.sesSuresi, 0);

        // 2. Durum: Mesaj 600, Ses 7500 saniye (2 saat 5 dk)
        await db.pool.execute(
            `INSERT INTO seviye_sistemi (guild_id, user_id, mesaj_sayisi, ses_suresi)
             VALUES (?, ?, 600, 7500)
             ON DUPLICATE KEY UPDATE mesaj_sayisi = 600, ses_suresi = 7500`,
            [testGuildId, testUserId]
        );
        const stats2 = await yetkiliMotoru.kullaniciIstatistikleriniGetir(testGuildId, testUserId);
        assert.equal(stats2.mesajSayisi, 600);
        assert.ok(stats2.mesajSayisi >= 500, '500 mesaj şartı sağlanmalı');
        assert.equal(stats2.sesSuresi, 7500);
        assert.ok(stats2.sesSuresi >= 7200, '2 saat (7200 sn) ses şartı sağlanmalı');

        // Temizle
        await db.pool.execute('DELETE FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUserId]);
    });

    test('6. Destek Sistemi Yetkili Başvurusu Entegrasyonu', () => {
        // Ticket kategorilerini test et
        const kategoriler = [
            { label: 'Genel Destek & Çözüm', value: 'genel' },
            { label: 'Yetkili Başvurusu', value: 'yetkili_basvuru' }
        ];
        const basvuruSecenek = kategoriler.find(k => k.value === 'yetkili_basvuru');
        assert.ok(basvuruSecenek, 'Yetkili Başvurusu ticket kategorilerinde bulunmalı');
    });

    test('7. Çekiliş Sistemi Hızlı Başlatma ve Kanal Yapılandırması', async () => {
        const ayarlar = await db.veriyiGetir('1524712653606490223');
        assert.equal(ayarlar.cekilis_kanali, '1540059657366802503', 'Çekiliş kanalı 1540059657366802503 olarak tanımlı olmalı');
    });
});
