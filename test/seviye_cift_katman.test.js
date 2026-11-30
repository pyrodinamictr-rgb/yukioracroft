'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../sistemler/veritabani.js');
const seviyeMotoru = require('../sistemler/seviyeMotoru.js');
const { ilerlemeHesapla, ulasilanLevel } = require('../sistemler/seviyeIlerlemesi.js');

test('Yukiora Çift Katmanlı (Chat & Ses) Seviye Sistemi Testleri', async (t) => {
    const testGuildId = '1524712653606490223';
    const testUserId = 'test_user_cift_katman_' + Date.now();

    await t.test('1. Veritabanı Şeması ve Sütun Doğrulaması', async () => {
        await db.hazir();
        const [cols] = await db.pool.query('DESCRIBE seviye_sistemi');
        const colNames = cols.map(c => c.Field);

        assert.ok(colNames.includes('chat_xp'), 'chat_xp sütunu bulunmalı');
        assert.ok(colNames.includes('chat_level'), 'chat_level sütunu bulunmalı');
        assert.ok(colNames.includes('ses_xp'), 'ses_xp sütunu bulunmalı');
        assert.ok(colNames.includes('ses_level'), 'ses_level sütunu bulunmalı');
        assert.ok(colNames.includes('mesaj_sayisi'), 'mesaj_sayisi sütunu bulunmalı');
        assert.ok(colNames.includes('ses_suresi'), 'ses_suresi sütunu bulunmalı');
    });

    await t.test('2. Chat Mesajı XP İşleme ve Chat Seviyesi Artışı', async () => {
        const ayarlar = {
            aktif: true,
            oduller: [],
            chatMinXp: 15,
            chatMaxXp: 25,
            chatCooldown: 60
        };

        // 100 XP ekleyelim
        await seviyeMotoru.chatXpVeDbOdulleriniIsle(testGuildId, testUserId, 100, ayarlar, true);

        const veri = await db.seviyeVerisiGetir(testGuildId, testUserId);
        assert.ok(veri, 'Kullanıcı kaydı oluşmalı');
        assert.equal(Number(veri.chat_xp), 100, 'Chat XP 100 olmalı');
        assert.equal(Number(veri.xp), 100, 'Kümülatif toplam XP 100 olmalı');
        assert.equal(Number(veri.mesaj_sayisi), 1, 'Mesaj sayısı 1 artmalı');
        assert.equal(Number(veri.chat_level), 1, 'Henüz level 1 olmalı');
    });

    await t.test('3. Sesli Sohbet XP İşleme ve Ses Seviyesi Artışı', async () => {
        const ayarlar = {
            aktif: true,
            oduller: [],
            sesDakikaXp: 20,
            sesDakikaPara: 15,
            sesMaxOturumXp: 1000
        };

        // 5 dakika ses süresi ve 100 Ses XP ekleyelim
        await seviyeMotoru.sesXpVeDbOdulleriniIsle(testGuildId, testUserId, 100, 5, ayarlar, true);

        const veri = await db.seviyeVerisiGetir(testGuildId, testUserId);
        assert.ok(veri, 'Kayıt güncellenmeli');
        assert.equal(Number(veri.ses_xp), 100, 'Ses XP 100 olmalı');
        assert.equal(Number(veri.ses_suresi), 5, 'Ses süresi 5 dakika olmalı');
        assert.equal(Number(veri.xp), 200, 'Kümülatif toplam XP (100 chat + 100 ses) = 200 olmalı');
        assert.equal(Number(veri.chat_xp), 100, 'Chat XP bağımsız kalmalı');
    });

    await t.test('4. Yüksek XP ile Seviye Atlama (Level Up) Doğrulaması', async () => {
        const ayarlar = {
            aktif: true,
            oduller: []
        };

        // 600 Chat XP daha verelim (Toplam chat XP = 700 -> Chat Level 2 eşiği 540'tır)
        const sonuc = await seviyeMotoru.chatXpVeDbOdulleriniIsle(testGuildId, testUserId, 600, ayarlar, true);
        assert.ok(sonuc, 'Level atlama sonucu dönmeli');
        assert.equal(sonuc.chatLevelAtladi, true, 'Chat seviyesi atlamış olmalı');
        assert.equal(sonuc.yeniChatLevel, 2, 'Yeni chat seviyesi 2 olmalı');

        const veri = await db.seviyeVerisiGetir(testGuildId, testUserId);
        assert.equal(Number(veri.chat_level), 2, 'Veritabanında chat_level 2 olmalı');
        assert.equal(Number(veri.ses_level), 1, 'Ses seviyesi bağımsız olarak 1 kalmalı');
    });

    await t.test('5. Eğlence Komutlarında Seviye XP İzolasyonu', () => {
        const balikKodu = fs.readFileSync(path.resolve(__dirname, '../komutlar/oyunlar/balik.js'), 'utf8');
        const madenKodu = fs.readFileSync(path.resolve(__dirname, '../komutlar/oyunlar/maden.js'), 'utf8');
        const soygunKodu = fs.readFileSync(path.resolve(__dirname, '../komutlar/oyunlar/soygun.js'), 'utf8');
        const duelloKodu = fs.readFileSync(path.resolve(__dirname, '../komutlar/oyunlar/duello.js'), 'utf8');

        assert.equal(balikKodu.includes('db.xpEkle('), false, 'Balık komutu seviye XP vermemeli');
        assert.equal(madenKodu.includes('db.xpEkle('), false, 'Maden komutu seviye XP vermemeli');
        assert.equal(soygunKodu.includes('db.xpEkle('), false, 'Soygun komutu seviye XP vermemeli');
        assert.equal(duelloKodu.includes('db.xpEkle('), false, 'Düello komutu seviye XP vermemeli');
    });

    await t.test('6. Manuel (Özel) XP Eşikleri ve Rol Ödülü ile Seviye Atlama', async () => {
        // Kullanıcı Seviye 3 için özel 850 XP eşiği ve özel rol belirledi
        const ayarlar = {
            aktif: true,
            oduller: [
                { seviye: 3, gerekenXp: 850, rolId: '1529227615590678568', tur: 'chat' }
            ]
        };

        // Mevcut chat XP 700 idi. 150 XP daha ekleyince tam 850 XP olur ve Seviye 3'e ulaşır
        const sonuc = await seviyeMotoru.chatXpVeDbOdulleriniIsle(testGuildId, testUserId, 150, ayarlar, true);
        assert.ok(sonuc, 'Sonuç dönmeli');
        assert.equal(sonuc.chatLevelAtladi, true, 'Özel eşikte seviye atlamalı');
        assert.equal(sonuc.yeniChatLevel, 3, 'Yeni seviye 3 olmalı');
        assert.ok(sonuc.yeniOdul, 'Özel ödül bilgisi dönmeli');
        assert.equal(sonuc.yeniOdul.rolId, '1529227615590678568', 'Özel rol ödülü doğru iletilmeli');
    });

    await t.test('7. Limitsiz Günlük ve Oturum XP Kazanımı Doğrulaması', async () => {
        const ayarlar = {
            aktif: true,
            oduller: [],
            chatGunlukLimit: 0,
            sesMaxOturumXp: 0,
            sesDakikaXp: 50,
            sesDakikaPara: 20
        };

        // Limitsiz modda tek oturumda 3000 XP rahatça eklenebilmeli
        await seviyeMotoru.sesXpVeDbOdulleriniIsle(testGuildId, testUserId, 3000, 60, ayarlar, true);

        const veri = await db.seviyeVerisiGetir(testGuildId, testUserId);
        assert.equal(Number(veri.ses_xp), 3100, 'Ses XP limitsiz olarak 3100 e ulaşmalı');
        assert.equal(Number(veri.ses_suresi), 65, 'Ses süresi 65 dakika olmalı');
    });

    await t.test('8. Chat ve Ses Rollerinin Bağımsızlığı & Eski Rol İzolasyonu', async () => {
        const ayarlar = {
            aktif: true,
            eskiRoluAl: true,
            oduller: [
                { seviye: 2, rolId: 'chat_rol_lvl2', tur: 'chat', gerekenXp: 500 },
                { seviye: 3, rolId: 'chat_rol_lvl3', tur: 'chat', gerekenXp: 850 },
                { seviye: 2, rolId: 'ses_rol_lvl2', tur: 'ses', gerekenXp: 1000 },
                { seviye: 3, rolId: 'ses_rol_lvl3', tur: 'ses', gerekenXp: 2000 }
            ]
        };

        // Chat seviye atlama simülasyonu
        const sonucChat = {
            tur: 'chat',
            chatLevelAtladi: true,
            eskiChatLevel: 2,
            yeniChatLevel: 3,
            genelLevelAtladi: false,
            eskiLevel: 1,
            yeniLevel: 1,
            verilenRoller: [],
            kaldirilanRoller: [],
            zatenVarOlanRoller: [],
            basarisizOduller: []
        };

        // Sahte üye ve guild
        const sahipRoller = new Set(['chat_rol_lvl2', 'ses_rol_lvl2']);
        const kaldirilan = [];
        const eklenen = [];

        const fakeMember = {
            id: testUserId,
            guild: { id: testGuildId },
            roles: {
                cache: {
                    has: (id) => sahipRoller.has(id)
                },
                add: async (id) => { eklenen.push(id); sahipRoller.add(id); return fakeMember; },
                remove: async (id) => { kaldirilan.push(id); sahipRoller.delete(id); return fakeMember; }
            }
        };

        const fakeGuild = {
            id: testGuildId,
            roles: {
                cache: new Map([
                    ['chat_rol_lvl3', { id: 'chat_rol_lvl3', name: 'Chat Level 3', position: 10, guild: { id: testGuildId }, editable: true, permissions: { has: () => false } }],
                    ['chat_rol_lvl2', { id: 'chat_rol_lvl2', name: 'Chat Level 2', position: 9, guild: { id: testGuildId }, editable: true, permissions: { has: () => false } }],
                    ['ses_rol_lvl2', { id: 'ses_rol_lvl2', name: 'Ses Level 2', position: 9, guild: { id: testGuildId }, editable: true, permissions: { has: () => false } }]
                ]),
                fetch: async () => fakeGuild.roles.cache
            },
            members: {
                me: { permissions: { has: () => true }, roles: { highest: { position: 100 } } },
                fetchMe: async () => fakeGuild.members.me,
                fetch: async () => fakeMember
            }
        };
        fakeMember.guild.members = fakeGuild.members;

        await seviyeMotoru.rolOdulleriniIsle(fakeGuild, testUserId, ayarlar, sonucChat);

        // Chat Level 3 rolü eklenmeli
        assert.ok(eklenen.includes('chat_rol_lvl3'), 'Chat Level 3 rolü verilmeli');
        // Eski Chat rolü (Level 2) kaldırılmalı
        assert.ok(kaldirilan.includes('chat_rol_lvl2'), 'Eski Chat rolü kaldırılmalı');
        // Ses rolü (ses_rol_lvl2) ASLA kaldırılmamalı
        assert.equal(kaldirilan.includes('ses_rol_lvl2'), false, 'Ses rolüne Chat seviyesi atlayınca dokunulmamalı');
        assert.ok(sahipRoller.has('ses_rol_lvl2'), 'Kullanıcının Ses rolü korunmalı');
    });

    // Test verilerini temizle
    await db.pool.query('DELETE FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUserId]);
});
