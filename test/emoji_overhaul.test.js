'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { emojiRegistry } = require('../sistemler/emoji/emojiRegistry.js');
const emojiService = require('../sistemler/emoji/emojiService.js');
const { renderProgressBar, resolveThemeName } = require('../sistemler/emoji/progressBarEngine.js');
const { runHealthCheck } = require('../sistemler/emoji/emojiHealthCheck.js');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');

test('Yukiora Merkezi Emoji Altyapısı ve Asset Engine Testleri', async (t) => {
    await t.test('1. EmojiRegistry yüklenmeli ve geçerli ID/isim formatına sahip olmalı', () => {
        emojiRegistry.load(true);
        const all = emojiRegistry.getAll();
        const val = emojiService.validateEmojiRegistry();
        assert.equal(val.invalidIds, 0, 'Geçersiz snowflake ID olmamalı');
        assert.equal(val.invalidNames, 0, 'Geçersiz isim olmamalı');
        assert.equal(val.duplicateIds, 0, 'Duplicate ID olmamalı');
        assert.ok(Array.isArray(all), 'Kayıt dizisi dönmeli');
    });

    await t.test('2. EmojiService güvenli fallback ve kısıtlı bağlam koruması', () => {
        // Bilinmeyen bir semantic key çağrıldığında çökmeden güvenli fallback dönmeli
        const mention = emojiService.getEmojiMention('status.success');
        assert.ok(typeof mention === 'string' && mention.length > 0, 'status.success boş dönmemeli');

        // Discord kısıtlı bağlamlarında (<:...:...> desteklemeyen yerlerde) Unicode fallback vermeli
        const footerMention = emojiService.getEmojiMention('security.shield', 'embed_footer');
        assert.ok(!footerMention.includes('<:'), 'embed_footer içinde custom emoji tagı olmamalı');

        const chMention = emojiService.getEmojiMention('ui.settings', 'channel_name');
        assert.ok(!chMention.includes('<:'), 'channel_name içinde custom emoji tagı olmamalı');

        const missingMention = emojiService.getEmojiMention('olmayan.bir.anahtar');
        assert.equal(typeof missingMention, 'string', 'Olmayan anahtar exception atmamalı');
        assert.ok(emojiService.getFallbackReport().totalFallbackCount >= 1, 'Fallback kullanımı kaydedilmeli');
    });

    await t.test('3. Buton ve Select Menu emoji nesne dönüştürücüsü (btnEmoji)', () => {
        const obj1 = btnEmoji('<:ornek_emoji:1561682274515292180>');
        assert.deepEqual(obj1, { id: '1561682274515292180', animated: false });

        const objAnim = btnEmoji('<a:anim_emoji:1561682276855578725>');
        assert.deepEqual(objAnim, { id: '1561682276855578725', animated: true });

        assert.equal(btnEmoji(null), undefined);
        assert.equal(btnEmoji(''), undefined);
    });

    await t.test('4. Progress Bar Engine tema çözümü ve sınır değer koruması', () => {
        assert.equal(resolveThemeName('mor'), 'purple');
        assert.equal(resolveThemeName('mavi'), 'ice');
        assert.equal(resolveThemeName('yesil'), 'emerald');
        assert.equal(resolveThemeName('bilinmeyen'), 'purple');

        const bar0 = renderProgressBar(-0.5, { segments: 8, theme: 'purple' });
        const barFull = renderProgressBar(1.5, { segments: 8, theme: 'ice' });
        assert.ok(typeof bar0 === 'string' && bar0.length > 0);
        assert.ok(typeof barFull === 'string' && barFull.length > 0);
    });

    await t.test('5. EMOJILER Proxy geriye dönük uyumluluğu korunmalı', () => {
        assert.equal(EMOJILER.olmayan_rastgele_bir_emoji_12345, '', 'Tanımsız emoji undefined dönmemeli');
        assert.ok(EMOJILER.onay, 'EMOJILER.onay tanımlı olmalı');
        assert.ok(EMOJILER.ret, 'EMOJILER.ret tanımlı olmalı');
        assert.ok(EMOJILER.kalkan, 'EMOJILER.kalkan tanımlı olmalı');
        assert.equal(typeof EMOJILER.bar(0.5, 10), 'string');
    });

    await t.test('6. Emoji Health Check geçerli yapı döndürmeli', async () => {
        const report = await runHealthCheck({ verifyLiveApi: false, probeCdnSample: false, force: true });
        assert.ok(report && typeof report.capacity === 'object');
        assert.equal(report.capacity.maxCapacity, 2000);
        assert.ok(report.validation);
    });
});
