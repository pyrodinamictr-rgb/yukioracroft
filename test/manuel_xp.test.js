'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../sistemler/veritabani.js');
const { manuelXpEkle, manuelXpSifirla } = require('../sistemler/seviyeMotoru.js');
const xpekleCommand = require('../komutlar/moderasyon/xpekle.js');
const xpsilCommand = require('../komutlar/moderasyon/xpsil.js');

test('Manuel XP ve Seviye Yönetim Sistemi Testleri', async (t) => {
    const testGuildId = '1524712653606490223';
    const testUserId = '999888777666555444';

    await t.test('1. Komut Metadata ve Tanımları', () => {
        assert.ok(xpekleCommand.data, 'xpekle slash komut datası tanımlı olmalı');
        assert.equal(xpekleCommand.data.name, 'xpekle');
        assert.equal(typeof xpekleCommand.execute, 'function');

        assert.ok(xpsilCommand.data, 'xpsil slash komut datası tanımlı olmalı');
        assert.equal(xpsilCommand.data.name, 'xpsil');
        assert.equal(typeof xpsilCommand.execute, 'function');
    });

    await t.test('2. manuelXpEkle - Chat XP Ekleme ve Seviye Atlama', async () => {
        // Önce temizle
        await manuelXpSifirla({ guildId: testGuildId, userId: testUserId });

        // 1,500 Chat XP ekle
        const res = await manuelXpEkle({
            guild: testGuildId,
            userId: testUserId,
            miktar: 1500,
            tur: 'chat'
        });

        assert.equal(res.userId, testUserId);
        assert.equal(res.miktar, 1500);
        assert.equal(res.tur, 'chat');
        assert.equal(res.yeniTotalXp, 1500);
        assert.ok(res.yeniChatLevel >= 2, `1500 XP ile Chat Seviyesi en az 2 olmalı (Mevcut: ${res.yeniChatLevel})`);
        assert.ok(res.yeniGenelLevel >= 2, `1500 XP ile Genel Seviye en az 2 olmalı (Mevcut: ${res.yeniGenelLevel})`);
    });

    await t.test('3. manuelXpEkle - Ses XP Ekleme', async () => {
        const res = await manuelXpEkle({
            guild: testGuildId,
            userId: testUserId,
            miktar: 800,
            tur: 'ses'
        });

        assert.equal(res.yeniTotalXp, 2300); // 1500 + 800
        assert.ok(res.yeniSesLevel >= 1, 'Ses seviyesi hesaplanmalı');
    });

    await t.test('4. manuelXpEkle - Negatif Miktar (XP Eksiltme)', async () => {
        const res = await manuelXpEkle({
            guild: testGuildId,
            userId: testUserId,
            miktar: -500,
            tur: 'chat'
        });

        assert.equal(res.yeniTotalXp, 1800); // 2300 - 500
    });

    await t.test('5. manuelXpSifirla - Kullanıcı Verilerini Sıfırlama', async () => {
        const sRes = await manuelXpSifirla({ guildId: testGuildId, userId: testUserId });
        assert.equal(sRes.success, true);

        const [rows] = await db.pool.execute(
            'SELECT xp, level, chat_xp, ses_xp FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?',
            [testGuildId, testUserId]
        );
        assert.equal(Number(rows[0].xp), 0);
        assert.equal(Number(rows[0].level), 1);
        assert.equal(Number(rows[0].chat_xp), 0);
        assert.equal(Number(rows[0].ses_xp), 0);
    });

    await t.test('6. Bot Prefix Komutu Yürütme (.xpekle)', async () => {
        const { MesajKomutBaglami } = require('../sistemler/prefixKomutMotoru.js');
        let repliedPayload = null;

        const mockTargetUser = {
            id: testUserId,
            username: 'TestUser',
            bot: false,
            tag: 'TestUser#0001'
        };

        const mockMessage = {
            id: 'msg_test_123',
            content: `.xpekle <@${testUserId}> 1000 chat`,
            author: {
                id: '1210571711255412787',
                username: 'Developer',
                bot: false
            },
            guild: {
                id: testGuildId,
                name: 'Test Guild',
                ownerId: '1210571711255412787',
                members: { cache: new Map() }
            },
            channel: {
                id: 'chan_test_123',
                send: async (p) => { repliedPayload = p; return { id: 'rep_1', ...p }; }
            },
            mentions: {
                users: new Map([[testUserId, mockTargetUser]])
            },
            reply: async (p) => { repliedPayload = p; return { id: 'rep_1', ...p }; }
        };

        const ctx = new MesajKomutBaglami(mockMessage, { commands: new Map([['xpekle', xpekleCommand]]) }, 'xpekle', [`<@${testUserId}>`, '1000', 'chat']);

        await xpekleCommand.execute(ctx);

        assert.ok(repliedPayload, 'Komut bir yanıt iletmeli');
        assert.ok(repliedPayload.embeds && repliedPayload.embeds.length > 0, 'Embed oluşturulmalı');
        const desc = repliedPayload.embeds[0].data.description;
        assert.ok(desc.includes('+1.000 XP') || desc.includes('+1,000 XP') || desc.includes('1000 XP'), 'Embed eklenen XP miktarını içermeli');
        assert.ok(desc.includes(testUserId), 'Embed hedef kullanıcıyı içermeli');

        // Temizlik
        await manuelXpSifirla({ guildId: testGuildId, userId: testUserId });
    });

    test.after(async () => {
        // Test kaydını temizle
        await db.pool.execute('DELETE FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [testGuildId, testUserId]).catch(() => {});
        if (db.pool && typeof db.pool.end === 'function') {
            await db.pool.end().catch(() => {});
        }
    });
});
