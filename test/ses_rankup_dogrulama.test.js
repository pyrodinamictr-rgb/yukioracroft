'use strict';

require('dotenv').config();
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { seviyeSonucunuYayinla, rolOdulleriniIsle } = require('../sistemler/seviyeMotoru.js');

describe('Ses ve Chat Rank Up Tasarımı & Bildirimi Testi', () => {
    const mockGuild = {
        id: '1524712653606490223',
        name: 'Yukiora Test Server',
        iconURL: () => 'https://cdn.discordapp.com/icons/test.png',
        channels: {
            cache: new Map([
                ['1557138719180460235', {
                    id: '1557138719180460235',
                    name: '〃🌿・sesㆍseviye˙⋆✮',
                    isTextBased: () => true,
                    permissionsFor: () => ({ has: () => true })
                }],
                ['1534946388448772096', {
                    id: '1534946388448772096',
                    name: '〃🌿・chatㆍseviye˙⋆✮',
                    isTextBased: () => true,
                    permissionsFor: () => ({ has: () => true })
                }],
                ['1529549661692629143', {
                    id: '1529549661692629143',
                    name: '〃🍀ㆍrol・bilgilendirme˙⋆✮',
                    isTextBased: () => true
                }]
            ]),
            fetch: async (id) => mockGuild.channels.cache.get(id) || null
        }
    };

    const mockUser = {
        id: '1061538269235523614',
        username: 'testuser',
        globalName: 'TestUser',
        displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/test.png'
    };

    const mockMember = {
        id: mockUser.id,
        user: mockUser,
        displayName: 'TestUser',
        guild: mockGuild
    };

    const mockAyarlar = {
        chatLogKanalId: '1534946388448772096',
        sesLogKanalId: '1557138719180460235',
        rolBilgiKanalId: '1529549661692629143',
        seviye: {
            aktif: true,
            chatLogKanalId: '1534946388448772096',
            sesLogKanalId: '1557138719180460235',
            rolBilgiKanalId: '1529549661692629143',
            oduller: [
                { seviye: 5, rolId: '1564381766800638035', tur: 'ses' },
                { seviye: 5, rolId: '1538815439424192562', tur: 'chat' },
                { seviye: 10, rolId: '1564381829652283484', tur: 'ses' }
            ]
        }
    };

    it('1. Ses Seviyesi 2 (rolsüz) rank up doğru kanala, sarı renkte ve AmariBot stilinde gitmeli', async () => {
        let gonderilenMesaj = null;
        let gonderilenKanalId = null;

        const targetChannel = mockGuild.channels.cache.get('1557138719180460235');
        targetChannel.send = async (payload) => {
            gonderilenMesaj = payload;
            gonderilenKanalId = targetChannel.id;
            return { id: 'msg-1' };
        };

        const sonuc = {
            tur: 'ses',
            eskiSesLevel: 1,
            yeniSesLevel: 2,
            sesLevelAtladi: true,
            eskiLevel: 1,
            yeniLevel: 2,
            verilenRoller: [],
            zatenVarOlanRoller: [],
            kaldirilanRoller: []
        };

        const res = await seviyeSonucunuYayinla(null, { emit: () => {} }, mockAyarlar, sonuc, mockMember, 'ses');
        assert.equal(res, true);
        assert.equal(gonderilenKanalId, '1557138719180460235');
        assert.equal(gonderilenMesaj.content, `<@${mockUser.id}>`);

        const embed = gonderilenMesaj.embeds[0];
        assert.equal(embed.data.title, 'TestUser leveled up!');
        assert.equal(embed.data.color, 16705372); // #FEE75C in decimal
        assert.equal(embed.data.thumbnail.url, 'https://cdn.discordapp.com/avatars/test.png');
        assert.equal(embed.data.footer.text, 'Yukiora Test Server');

        // Açıklama kontrolü
        const desc = embed.data.description;
        assert.ok(desc.includes('<a:pinkheartbounce:1561703762865688637>'));
        assert.ok(desc.includes('**Seviye 1**\'den **Seviye 2**\'ye yükseldin!'));
        assert.ok(desc.includes('<a:pinkmusicplayer:1561703755706007555>'));
        assert.ok(desc.includes('<a:kalp_cutepinkbunnygirl:1562191093150392390>'));
        assert.ok(desc.includes('Seviye yükseldikçe daha iyi ayrıcalıklara sahip olabilirsin! Böyle devam!'));
        assert.ok(desc.includes('<#1529549661692629143>'));
    });

    it('2. Ses Seviyesi 5 (rollü) rank up rol etiketini ve Seviye 4\'ten Seviye 5\'e yükselişini içermeli', async () => {
        let gonderilenMesaj = null;
        const targetChannel = mockGuild.channels.cache.get('1557138719180460235');
        targetChannel.send = async (payload) => {
            gonderilenMesaj = payload;
            return { id: 'msg-2' };
        };

        const sonuc = {
            tur: 'ses',
            eskiSesLevel: 4,
            yeniSesLevel: 5,
            sesLevelAtladi: true,
            eskiLevel: 4,
            yeniLevel: 5,
            verilenRoller: [{ id: '1564381766800638035', isim: 'Genin Voice', seviye: 5, tur: 'ses' }],
            zatenVarOlanRoller: [],
            kaldirilanRoller: []
        };

        const res = await seviyeSonucunuYayinla(null, { emit: () => {} }, mockAyarlar, sonuc, mockMember, 'ses');
        assert.equal(res, true);

        const desc = gonderilenMesaj.embeds[0].data.description;
        assert.ok(desc.includes('**Seviye 4**\'ten **Seviye 5**\'e yükseldin!'));
        assert.ok(desc.includes('<@&1564381766800638035>'));
        assert.ok(desc.includes('Kazanılan Rol:'));
        assert.ok(desc.includes('<a:pinkmusicplayer:1561703755706007555>'));
    });

    it('3. Chat Seviyesi 5 rank up chat kanalına ve çiçek emojisiyle gitmeli', async () => {
        let gonderilenMesaj = null;
        let gonderilenKanalId = null;

        const targetChannel = mockGuild.channels.cache.get('1534946388448772096');
        targetChannel.send = async (payload) => {
            gonderilenMesaj = payload;
            gonderilenKanalId = targetChannel.id;
            return { id: 'msg-3' };
        };

        const sonuc = {
            tur: 'chat',
            eskiChatLevel: 4,
            yeniChatLevel: 5,
            chatLevelAtladi: true,
            eskiLevel: 4,
            yeniLevel: 5,
            verilenRoller: [{ id: '1538815439424192562', isim: 'Genin Chat', seviye: 5, tur: 'chat' }],
            zatenVarOlanRoller: [],
            kaldirilanRoller: []
        };

        const res = await seviyeSonucunuYayinla(null, { emit: () => {} }, mockAyarlar, sonuc, mockMember, 'chat');
        assert.equal(res, true);
        assert.equal(gonderilenKanalId, '1534946388448772096');

        const desc = gonderilenMesaj.embeds[0].data.description;
        assert.ok(desc.includes('**Seviye 4**\'ten **Seviye 5**\'e yükseldin!'));
        assert.ok(desc.includes('<@&1538815439424192562>'));
        assert.ok(desc.includes('Kazanılan Rol:'));
        assert.ok(desc.includes('<a:pinkgirlyflower:1561703731815256154>'));
    });

    it('4. Seviye 5\'ten Seviye 6\'ya geçişte eski rol (Seviye 5) tekrarlanmamalı', async () => {
        let gonderilenMesaj = null;
        const targetChannel = mockGuild.channels.cache.get('1557138719180460235');
        targetChannel.send = async (payload) => {
            gonderilenMesaj = payload;
            return { id: 'msg-4' };
        };

        const sonuc = {
            tur: 'ses',
            eskiSesLevel: 5,
            yeniSesLevel: 6,
            sesLevelAtladi: true,
            eskiLevel: 5,
            yeniLevel: 6,
            verilenRoller: [],
            zatenVarOlanRoller: [],
            kaldirilanRoller: []
        };

        const res = await seviyeSonucunuYayinla(null, { emit: () => {} }, mockAyarlar, sonuc, mockMember, 'ses');
        assert.equal(res, true);

        const desc = gonderilenMesaj.embeds[0].data.description;
        assert.ok(desc.includes('**Seviye 5**\'ten **Seviye 6**\'ya yükseldin!'));
        // Seviye 5 rolü duyurulmamalı!
        assert.equal(desc.includes('1564381766800638035'), false);
        assert.equal(desc.includes('Kazanılan Rol:'), false);
    });

    it('5. rolOdulleriniIsle: Seviye 5\'ten 6\'ya geçildiğinde Seviye 5 rolü yeniden verilmemeli', async () => {
        let addedRoles = [];
        const mockMemberForRoles = {
            id: mockUser.id,
            roles: {
                cache: new Map([
                    ['1564381766800638035', { id: '1564381766800638035', name: 'Voice 5' }]
                ]),
                add: async (rolId) => {
                    addedRoles.push(rolId);
                    return mockMemberForRoles;
                },
                remove: async () => mockMemberForRoles
            }
        };

        const mockGuildWithRoles = {
            id: '1524712653606490223',
            members: {
                me: { roles: { highest: { position: 99 } } },
                fetch: async () => mockMemberForRoles
            },
            roles: {
                cache: new Map([
                    ['1564381766800638035', { id: '1564381766800638035', name: 'Voice 5', position: 10, managed: false }]
                ])
            }
        };

        const sonuc5to6 = {
            tur: 'ses',
            eskiSesLevel: 5,
            yeniSesLevel: 6,
            sesLevelAtladi: true,
            eskiLevel: 5,
            yeniLevel: 6,
            verilenRoller: [],
            zatenVarOlanRoller: [],
            kaldirilanRoller: []
        };

        await rolOdulleriniIsle(mockGuildWithRoles, mockUser.id, mockAyarlar, sonuc5to6);
        assert.equal(sonuc5to6.verilenRoller.length, 0, 'Seviye 6 geçişinde rol verilmemeli');
        assert.equal(addedRoles.length, 0, 'Hiçbir rol eklenmemeli');
    });
});
