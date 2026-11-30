'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');
const sansMotoru = require('../sistemler/sansMotoru.js');
const { uyariMenusuOlustur } = require('../sistemler/paneller/uyariMenusu.js');
const db = require('../sistemler/veritabani.js');

test.after(async () => {
    try {
        await db.pool.end();
    } catch {}
});

test('1. Developer Portal Moderasyon ve Ceza Emojileri Doğrulaması', () => {
    const moderationKeys = [
        'ceza', 'ban', 'yargi', 'ban_tokmak', 'disiplin', 'kick',
        'karantina', 'jail', 'kilit', 'kilit_kapali', 'kilit_acik',
        'kalkan', 'shield', 'guvenlik', 'uyari', 'warn', 'ihtar',
        'timeout', 'sustur', 'unban', 'af', 'kurallar', 'rehber'
    ];

    const customEmojiRegex = /^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/;
    for (const key of moderationKeys) {
        const val = EMOJILER[key];
        assert.ok(val, `EMOJILER.${key} tanımlı ve dolu olmalı`);
        const tag = typeof val === 'object' ? val.tag : String(val);
        assert.match(tag, customEmojiRegex, `EMOJILER.${key} geçerli bir Developer Portal custom emoji tagi olmalı: ${tag}`);
    }
});

test('2. Developer Portal Oyun ve Ekonomi Emojileri Doğrulaması', () => {
    const gameKeys = ['maden', 'kazma', 'yakut', 'balik', 'olta', 'soygun', 'alarm', 'banka'];
    const customEmojiRegex = /^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/;

    for (const key of gameKeys) {
        const val = EMOJILER[key];
        assert.ok(val, `EMOJILER.${key} tanımlı ve dolu olmalı`);
        const tag = typeof val === 'object' ? val.tag : String(val);
        assert.match(tag, customEmojiRegex, `EMOJILER.${key} geçerli bir custom emoji tagi olmalı: ${tag}`);
    }
});

test('3. Şans Faktörü Emojileri ve Backtick Güvenliği Doğrulaması', () => {
    const chanceKeys = ['sans', 'yonca', 'sonsuzluk', 'sinirsiz', 'sure', 'kum_saati', 'not_defteri', 'ampul', 'shinystar'];
    const customEmojiRegex = /^<a?:[a-zA-Z0-9_]+:\d{17,20}>$/;

    for (const key of chanceKeys) {
        const val = EMOJILER[key];
        assert.ok(val, `EMOJILER.${key} tanımlı olmalı`);
        const tag = typeof val === 'object' ? val.tag : String(val);
        assert.match(tag, customEmojiRegex, `EMOJILER.${key} geçerli custom emoji olmalı: ${tag}`);
    }

    // Formatlayıcı çıktılarında kod blokları içine emoji sızmamalı
    const formatliSinirsiz = sansMotoru.formatSansMetni({ aktif: true, carpan: 3.0, tur: 'sinirsiz' });
    assert.match(formatliSinirsiz, /`3x Şans`/, 'Çarpan kod bloğunda olmalı');
    assert.doesNotMatch(formatliSinirsiz, /`<a?:/, 'Kod bloğu içinde emoji olmamalı');

    const formatliSureli = sansMotoru.formatSansMetni({ aktif: true, carpan: 2.0, tur: 'sureli', kalanMs: 1800000 });
    assert.doesNotMatch(formatliSureli, /`<a?:/, 'Süreli formatta kod bloğu içinde emoji olmamalı');
});

test('4. Ceza Rehberi Uyarı Menüsü - Seçenek ve Buton Emoji Nesneleri', async () => {
    const mockGuild = { id: '1524712653606490223' };
    const mockMember = {
        id: '1504298161030561842',
        user: { tag: 'TestUser#0001', displayAvatarURL: () => null }
    };
    const mockYetkili = { id: '1244515298120564786' };

    const menu = await uyariMenusuOlustur({
        guild: mockGuild,
        hedefMember: mockMember,
        yetkiliUser: mockYetkili
    });

    assert.ok(menu.components && menu.components.length === 2, 'Menü 2 action row içermeli');
    const selectMenu = menu.components[0].components[0];
    assert.ok(selectMenu.options && selectMenu.options.length >= 18, 'Select menüde en az 18 seçenek olmalı');

    // Her seçenekte geçerli bir Developer Portal emoji nesnesi bulunmalı
    for (const opt of selectMenu.options) {
        assert.ok(opt.data.emoji, `Seçenek [${opt.data.value}] emojiye sahip olmalı`);
        assert.ok(opt.data.emoji.id || opt.data.emoji.name, `Seçenek [${opt.data.value}] emoji ID veya geçerli Unicode emoji taşımalı`);
    }

    // Butonların emojileri doğrulanmalı
    const buttons = menu.components[1].components;
    assert.strictEqual(buttons.length, 3, '3 buton olmalı (sözlü, sicil, iptal)');
    for (const b of buttons) {
        assert.ok(b.data.emoji && b.data.emoji.id, 'Her buton geçerli custom emoji ID taşımalı');
    }
});
