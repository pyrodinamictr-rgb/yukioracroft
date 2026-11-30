'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MessageFlags } = require('discord.js');

const designSystem = require('../sistemler/tasarim/designSystem.js');
const messageFactory = require('../sistemler/tasarim/messageFactory.js');
const { emojiRegistry } = require('../sistemler/emoji/emojiRegistry.js');

test('1. Emoji Registry & Semantic Aliases Integrity (Zero Mutation Guarantee)', () => {
    const all = emojiRegistry.getAll();
    assert.ok(all.length >= 2000, `Expected >= 2000 emojis in registry, got ${all.length}`);

    const keys = [
        'status.success', 'status.error', 'status.warning', 'status.info', 'status.loading',
        'security.shield', 'security.alert', 'security.ban', 'security.nuke', 'security.lock',
        'moderation.warn', 'moderation.mute', 'moderation.kick', 'moderation.clear', 'moderation.jail',
        'registration.card', 'registration.staff', 'registration.success',
        'community.welcome', 'community.goodbye', 'community.invite', 'community.voice',
        'booster.premium', 'booster.sparkle', 'support.suggestion', 'support.upvote', 'support.downvote',
        'tech.uptime', 'tech.database', 'tech.logs', 'tech.stats',
        'ui.prev', 'ui.next', 'ui.confirm', 'ui.cancel', 'ui.refresh'
    ];
    for (const k of keys) {
        const tag = designSystem.getEmoji(k);
        assert.match(tag, /^<a?:[a-zA-Z0-9_]{2,32}:\d{17,20}>$/, `Missing custom emoji for semantic key: ${k}`);
        const btn = designSystem.getBtnEmoji(k);
        assert.ok(btn && /^\d{17,20}$/.test(String(btn.id)), `Missing button emoji object for key: ${k}`);
    }
});

test('2. Design System Components V2, Progress Bar & Safety Helpers', () => {
    const bar = designSystem.renderProgressBar(0.7, { segments: 10, theme: 'emerald' });
    assert.ok(bar.length > 0, 'Progress bar must return rendered custom bar tags');

    assert.equal(designSystem.truncateSafe('abcdef', 4), 'abc…');
    const ts = designSystem.formatDiscordTimestamp(Date.now(), 'R');
    assert.match(ts, /^<t:\d+:R>$/);

    const v2 = designSystem.buildV2Payload({
        accentColor: designSystem.COLORS.YUKIORA_PURPLE,
        headerMarkdown: '## Test Container',
        blocks: [{ text: 'Line 1' }, { separator: true }, { text: 'Line 2' }],
        footerMarkdown: '-Yukiora Test Footer'
    });
    assert.equal(v2.flags, MessageFlags.IsComponentsV2);
    assert.equal(v2.components.length, 1);
    const json = v2.components[0].toJSON();
    assert.equal(json.type, 17, 'Top component must be ContainerBuilder (type 17)');
    assert.ok(json.components.length >= 2, 'Container must hold TextDisplay/Separator children');
});

test('3. Message Factory — All 19 Standard Builders Output Valid Discord Payloads', () => {
    const builders = [
        () => messageFactory.createSuccessMessage({ title: 'OK', description: 'Done' }),
        () => messageFactory.createErrorMessage({ title: 'ERR', description: 'Fail' }),
        () => messageFactory.createWarningMessage({ title: 'WARN', description: 'Careful' }),
        () => messageFactory.createInfoMessage({ title: 'INFO', description: 'Note' }),
        () => messageFactory.createLoadingMessage({ title: 'Loading...' }),
        () => messageFactory.createSecurityAlert({ system: 'antinuke', threatLevel: 'KRİTİK', eventType: 'RAID', result: 'Engellendi' }),
        () => messageFactory.createModerationLog({ action: 'ban', target: '<@1>', moderator: '<@2>', reason: 'Test' }),
        () => messageFactory.createRegistrationMessage({ member: '<@1>', staff: '<@2>', assignedRoles: ['<@&3>'] }),
        () => messageFactory.createSocialMessage({ actionKey: 'hug', title: 'Sıcak Bir Sarılma', description: '<@1>, <@2> üyesine sarıldı!' }),
        () => messageFactory.createWelcomeMessage({ type: 'welcome', memberMention: '<@1>', guildName: 'Yukiora', memberCount: 100 }),
        () => messageFactory.createBoosterMessage({ memberMention: '<@1>', boostCount: 15, boostTier: 3 }),
        () => messageFactory.createStatisticsMessage({ title: 'Stats', rows: [{ label: 'XP', value: '100' }] }),
        () => messageFactory.createHelpMenu({ title: 'Yardım', headerDesc: 'Menü', bodyText: 'Komutlar', useV2: true }),
        () => messageFactory.createConfirmationMessage({ title: 'Emin misiniz?', description: 'Onaylayın', confirmId: 'yes', cancelId: 'no' }),
        () => messageFactory.createEmptyState({ title: 'Boş', description: 'Kayıt bulunamadı' }),
        () => messageFactory.createPermissionError({ missingPermission: 'Yönetici' }),
        () => messageFactory.createCooldownMessage({ remainingSeconds: 5, commandName: '.test' }),
        () => messageFactory.createSystemStatus({ botName: 'Yukiora', pingMs: 25, useV2: true }),
        () => ({ components: [messageFactory.createPaginationControls({ prefixId: 'test_pg', page: 1, totalPages: 5 })] })
    ];

    for (let i = 0; i < builders.length; i++) {
        const res = builders[i]();
        const hasPayload = Boolean(res && (typeof res.content === 'string' || res.embeds?.length > 0 || res.components?.length > 0));
        assert.ok(hasPayload, `Builder index ${i} returned empty payload`);
    }

    const statsV2 = messageFactory.createStatisticsMessage({ title: 'Telemetry', rows: [{ label: 'Latency', value: '12ms' }], useV2: true });
    assert.equal(statsV2.flags, MessageFlags.IsComponentsV2);

    const helpV2 = messageFactory.createHelpMenu({ title: 'Komutlar', bodyText: 'Özet', useV2: true });
    assert.equal(helpV2.flags, MessageFlags.IsComponentsV2);
});

test('4. Refactored Panels & Visual Engines Export & Render Cleanly', () => {
    const booster = require('../sistemler/boosterRenkMotoru.js');
    const panel = booster.panelMesajiOlustur();
    assert.ok(panel.embeds.length === 1 && panel.components.length === 1);
    const boosterDesc = panel.embeds[0].data.description || '';
    assert.ok(!boosterDesc.includes('🎨'), 'Booster panel should not contain 🎨');
    assert.ok(!(panel.embeds[0].data.title || '').includes('🔮'), 'Booster panel title should not contain 🔮');

    const oneri = require('../sistemler/oneriSistemi.js');
    const oneriPanel = oneri.olusturOneriPaneli('1');
    assert.ok(oneriPanel.embeds.length === 1 && oneriPanel.components.length === 2);
    assert.ok(!(oneriPanel.embeds[0].data.title || '').includes('𓂃'), 'Suggestion panel must be free of decorative noise');

    const oneriKart = oneri.oneriEmbediOlustur({
        id: 42,
        baslik: 'Test Öneri',
        icerik: 'Deneme içeriği',
        kullanici_adi: 'TestUser',
        user_id: '123',
        durum: 'beklemede',
        evet_oylar: 8,
        hayir_oylar: 2
    });
    assert.ok((oneriKart.data.description || '').includes('%80'), 'Suggestion card must include real vote ratio progress');

    const davet = require('../sistemler/paneller/davetPaneli.js');
    const dp = davet.davetPaneliEmbedi({ id: '1' });
    assert.ok(dp.data.title && !dp.data.title.includes('[+]'));

    const basvuru = require('../sistemler/yetkiliBasvuruSistemi.js');
    const bp = basvuru.olusturBasvuruPaneli('1');
    assert.ok(bp.embeds.length === 2 && bp.components.length === 1);

    const sikayet = require('../sistemler/sikayetSistemi.js');
    const sp = sikayet.olusturSikayetPaneli('1');
    assert.ok(sp.embeds.length === 1 && sp.components.length >= 1);

    const ozelOda = require('../sistemler/paneller/ozelOdaPaneli.js');
    const mockChannel = { id: '999', guild: { id: '1' }, userLimit: 5, permissionOverwrites: { cache: new Map() } };
    const oo = ozelOda.panelEmbediOlustur(mockChannel, { id: '888' });
    assert.ok(!(oo.data.description || '').includes('🛡️') && !(oo.data.description || '').includes('💾'));
});
