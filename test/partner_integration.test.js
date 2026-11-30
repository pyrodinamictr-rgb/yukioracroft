'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

test('Yukiora Partner Sistemi Entegrasyon Testleri', async (t) => {
    const { getPartnerContext } = require('../sistemler/partner');
    const partnerModule = require('../sistemler/moduller/partner.module.js');
    const bridge = require('../sistemler/partnerBridge.js');

    await t.test('1. Partner modülü ve veritabanı başarıyla yüklenmeli', async () => {
        const fakeClient = {
            guilds: { cache: new Map() },
            users: { cache: new Map() }
        };

        const core = {
            client: fakeClient
        };

        await partnerModule.onInit(core);
        const ctx = partnerModule.getContext();
        assert.ok(ctx, 'Partner context oluşmalı');
        assert.ok(ctx.db, 'SQLite veritabanı aktif olmalı');
        assert.ok(ctx.partnerRepo, 'Partner repository hazır olmalı');
        assert.ok(ctx.partnerService, 'Partner service hazır olmalı');
        assert.ok(ctx.partnerDeskService, 'Partner desk service hazır olmalı');
    });

    await t.test('2. Partner Karşılama Masası (.partnerkur) mesajı üretilebilmeli', async () => {
        const ctx = partnerModule.getContext();
        const payload = ctx.partnerDeskService.buildDeskMessage('test_guild_123');
        assert.ok(payload.embeds?.length > 0, 'Embed oluşturulmalı');
        assert.ok(payload.components?.length > 0, 'Yetkili Çağır ve Metin İlet butonları bulunmalı');
        const customIds = payload.components[0].components.map(c => c.data.custom_id);
        assert.ok(customIds.includes('desk_call_staff'), 'desk_call_staff butonu olmalı');
        assert.ok(customIds.includes('desk_submit_modal'), 'desk_submit_modal butonu olmalı');
    });

    await t.test('3. Partner Ayar Paneli (.partnerayar) oluşturulabilmeli', async () => {
        const ctx = partnerModule.getContext();
        const panel = ctx.panelService.buildMainPanel('test_guild_123');
        assert.ok(panel.embeds?.length > 0, 'Ayar embedi oluşmalı');
        assert.ok(panel.components?.length > 0, 'Ayar butonları oluşmalı');
    });

    await t.test('4. Partner mesaj filtresi (Partner olmayan kanallara dokunmama) doğrulanmalı', async () => {
        const ctx = partnerModule.getContext();
        // Ayarlanmamış sunucuda genel sohbete mesaj atılıyor
        const fakeMessage = {
            id: 'msg_999',
            guild: { id: 'test_guild_123' },
            channel: { id: 'genel_sohbet_kanali' },
            author: { id: 'user_1', bot: false },
            content: 'Selamlar herkese!',
            client: { fetchInvite: async () => null }
        };

        const result = await ctx.partnerService.processMessage(fakeMessage);
        assert.equal(result.handled, false, 'Partner kanalı olmayan kanaldaki mesaj işlenmemeli');
    });

    await t.test('5. Web Dashboard Partner Bridge verilerini eksiksiz getirmeli', async () => {
        const data = bridge.getPartnerData('test_guild_isolated_suite');
        assert.ok(data.settings, 'Ayarlar nesnesi bulunmalı');
        assert.ok(data.stats, 'İstatistikler nesnesi bulunmalı');
        assert.ok(Array.isArray(data.recentServers), 'Son sunucular dizisi olmalı');
        assert.ok(Array.isArray(data.pendingPartners), 'Bekleyen başvurular dizisi olmalı');
    });

    await t.test('6. Partner Metnini İlet butonu (desk_submit_modal) başarıyla Modal açmalı', async () => {
        const ctx = partnerModule.getContext();
        let modalOpened = null;
        const fakeInteraction = {
            customId: 'desk_submit_modal',
            guild: { id: 'test_guild_123' },
            showModal: async (m) => { modalOpened = m; return m; }
        };

        await ctx.partnerDeskService.handleOpenSubmitModal(fakeInteraction);
        assert.ok(modalOpened, 'Modal açılmış olmalı');
        assert.equal(modalOpened.data.custom_id, 'desk_modal_partner_text', 'Modal custom_id desk_modal_partner_text olmalı');
        assert.equal(modalOpened.components.length, 1, 'Tek panel (tek satır) olmalı, davet alanı ayrık olmamalı');
        const textInputData = modalOpened.components[0].components[0].data;
        assert.equal(textInputData.custom_id, 'desk_input_content', 'Tanıtım metni alanı olmalı');
        assert.equal(textInputData.max_length, 4000, 'Maksimum 4000 karakter sınırı tanımlanmış olmalı');
    });

    await t.test('7. Yetkili Çağır butonu (desk_call_staff) deferred durumunda ve staff rolüyle hatasız çalışmalı', async () => {
        const ctx = partnerModule.getContext();
        ctx.settingsRepo.set('test_guild_123', 'staff_role_id', '998877665544332211');
        let replyPayload = null;
        let sentChannelMessage = null;
        const fakeInteraction = {
            customId: 'desk_call_staff',
            guild: {
                id: 'test_guild_123',
                channels: { cache: new Map(), fetch: async () => null }
            },
            user: { id: 'user_test_call', tag: 'TestUser#0001' },
            channelId: 'test_channel_id',
            channel: {
                send: async (p) => { sentChannelMessage = p; return { delete: async () => {} }; }
            },
            deferred: true,
            editReply: async (p) => { replyPayload = p; return p; },
            reply: async (p) => { replyPayload = p; return p; }
        };

        await ctx.partnerDeskService.handleCallStaff(fakeInteraction);
        assert.ok(replyPayload, 'Kullanıcıya bildirim yanıtı dönmeli');
        assert.ok(replyPayload.content.includes('bilgilendirildi'), 'Yetkililerin bilgilendirildiğini teyit etmeli');
        assert.ok(sentChannelMessage.content.includes('998877665544332211'), 'Partner yetkilisi rolünü etiketlemeli');
    });

    await t.test('8. Modal gönderildiğinde kullanıcı DM\'ine bizim sunucumuzun metni gitmeli ve onayda partner sayacı artmalı', async () => {
        const ctx = partnerModule.getContext();
        const testGuildId = 'test_guild_isolated_suite';
        ctx.settingsRepo.set(testGuildId, 'partner_channel_id', '1530663145977155776');
        const applicantId = 'test_applicant_888';
        const randomCode = 'testanime_' + Date.now();

        let dmPayload = null;
        let replyPayload = null;
        let sentReviewMsg = null;
        const testReviewChannel = {
            id: '1563965138581725334',
            isTextBased: () => true,
            send: async (p) => { sentReviewMsg = p; return { id: 'rev_msg_1' }; }
        };

        const fakeModalInteraction = {
            customId: 'desk_modal_partner_text',
            guild: {
                id: testGuildId,
                name: 'Yukiora Test',
                channels: {
                    cache: new Map([['1563965138581725334', testReviewChannel]]),
                    fetch: async () => testReviewChannel
                }
            },
            user: {
                id: applicantId,
                tag: 'Applicant#0001',
                send: async (p) => { dmPayload = p; return p; }
            },
            channelId: 'test_desk_ch',
            fields: {
                getTextInputValue: () => `Harika anime sunucumuz https://discord.gg/${randomCode} buyrun gelin!`
            },
            deferred: false,
            replied: false,
            reply: async (p) => { replyPayload = p; return p; },
            client: {
                fetchInvite: async () => ({ guild: { name: 'Test Anime' } })
            }
        };

        await ctx.partnerDeskService.handleModalSubmit(fakeModalInteraction);
        assert.ok(dmPayload, 'Başvuran kullanıcının DM\'ine mesaj gitmeli');
        assert.ok(dmPayload.content.includes('Y U K I O R A'), 'DM mesajında Yukiora partner tanıtım metni bulunmalı');
        assert.ok(replyPayload.content.includes('özel mesajınıza (DM) gönderildi'), 'DM gönderildiğini teyit etmeli');
        assert.ok(sentReviewMsg, 'Yetkili kanalına inceleme mesajı iletilmeli');
        assert.ok(sentReviewMsg.content.includes('1529227615590678568'), 'İnceleme mesajında partner yetkilisi rolü etiketlenmeli');

        // Onaylama işlemi testi (Başvuran ve yetkili sayacı)
        const recentList = ctx.pendingPartnerRepo.findRecentByApplicant(testGuildId, applicantId, 1);
        const pending = recentList[0];
        assert.ok(pending, 'Bekleyen başvuru veritabanına eklenmiş olmalı');

        let postedPartnerMessage = null;
        let reviewMessageDeleted = false;
        let sentLogMessage = null;
        const testLogChannel = {
            id: 'test_log_ch_999',
            isTextBased: () => true,
            send: async (p) => { sentLogMessage = p; return p; }
        };
        ctx.settingsRepo.set(testGuildId, 'log_channel_id', 'test_log_ch_999');

        const fakeReviewInteraction = {
            guild: {
                id: testGuildId,
                name: 'Yukiora Test',
                channels: {
                    cache: new Map([
                        ['1530663145977155776', {
                            id: '1530663145977155776',
                            isTextBased: () => true,
                            send: async (p) => {
                                postedPartnerMessage = { id: 'msg_posted_' + Date.now(), react: async () => {} };
                                return postedPartnerMessage;
                            }
                        }],
                        ['test_log_ch_999', testLogChannel]
                    ]),
                    fetch: async (cid) => cid === 'test_log_ch_999' ? testLogChannel : null
                }
            },
            member: {
                id: 'reviewer_staff_999',
                permissions: { has: () => true },
                roles: { cache: new Map([['1529227615590678568', true]]) }
            },
            user: { id: 'reviewer_staff_999', tag: 'StaffReviewer#0001', username: 'StaffReviewer' },
            message: {
                embeds: [{ data: { title: 'Test' } }],
                delete: async () => { reviewMessageDeleted = true; }
            },
            deferUpdate: async () => {},
            editReply: async () => {},
            followUp: async () => {},
            reply: async (p) => p,
            client: {
                users: { fetch: async () => ({ send: async () => {} }) }
            }
        };

        await ctx.partnerDeskService.handleReviewApproval(fakeReviewInteraction, pending.id);

        assert.equal(reviewMessageDeleted, true, 'Onay kanalındaki başvuru mesajı silinmeli');
        assert.ok(sentLogMessage, 'Partner log kanalına log mesajı gönderilmeli');
        assert.ok(sentLogMessage.content.includes('reviewer_staff_999'), 'Log mesajında onaylayan yetkili etiketlenmeli');

        const applicantStats = ctx.statisticsService.getUserStats(testGuildId, applicantId);
        assert.equal(applicantStats.total >= 1, true, 'Onaylanan partner metnini gönderen kullanıcının sayacı artmalı');

        const reviewerStats = ctx.statisticsService.getUserStats(testGuildId, 'reviewer_staff_999');
        assert.equal(reviewerStats.total >= 1, true, 'Onaylayan yetkilinin partner sayacı artmalı');

        const { closeDatabase } = require('../sistemler/partner');
        closeDatabase();
    });
}).then(() => {
    setTimeout(() => process.exit(0), 100);
});
