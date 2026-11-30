'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PermissionFlagsBits } = require('discord.js');

const ozelOdaHafiza = require('../sistemler/ozelOdaHafizaMotoru.js');
const jtcModul = require('../sistemler/moduller/jtc.module.js');
const db = require('../sistemler/veritabani.js');

test('1. odaYapilandirmasiniDerle deduplicates IDs and honors exemptions over engelli_uyeler', () => {
    const mockGuild = {
        id: '100000000000000001',
        roles: {
            cache: new Map([
                ['1568960381538406543', { id: '1568960381538406543' }],
                ['200000000000000002', { id: '200000000000000002' }]
            ])
        }
    };
    const owner = { id: '300000000000000003' };
    const bot = { id: '400000000000000004' };
    const exemptUserId = '500000000000000005';
    const exemptRoleId = '200000000000000002';
    const allowedUserId = '600000000000000006';
    const blockedUserId = '700000000000000007';

    const compiled = ozelOdaHafiza.odaYapilandirmasiniDerle(
        mockGuild,
        owner,
        bot,
        {
            oda_adi: 'Test Odası',
            kisi_limiti: 5,
            kilitli: true,
            gizli: false,
            izinli_uyeler: [allowedUserId, '1568960381538406543'],
            engelli_uyeler: [allowedUserId, exemptUserId, blockedUserId, '1568960381538406543']
        },
        'Varsayılan',
        0,
        { roles: [exemptRoleId], users: [exemptUserId] }
    );

    const ids = compiled.permissionOverwrites.map(o => String(o.id));
    assert.equal(new Set(ids).size, ids.length, 'permissionOverwrites must contain strictly unique IDs');

    const exemptOw = compiled.permissionOverwrites.find(o => o.id === exemptUserId);
    assert.ok(exemptOw && Array.isArray(exemptOw.allow) && exemptOw.allow.includes(PermissionFlagsBits.Connect));
    assert.ok(!exemptOw.deny, 'Exempt user must never receive deny overwrite');

    const roleOw = compiled.permissionOverwrites.find(o => o.id === exemptRoleId);
    assert.ok(roleOw && Array.isArray(roleOw.allow) && roleOw.allow.includes(PermissionFlagsBits.Connect));

    const blockedOw = compiled.permissionOverwrites.find(o => o.id === blockedUserId);
    assert.ok(blockedOw && Array.isArray(blockedOw.deny) && blockedOw.deny.includes(PermissionFlagsBits.Connect));
});

test('2. uyeOzelOdaMuafMi matches configured role and user ID exemptions', async () => {
    const origGet = db.veriyiGetir;
    db.veriyiGetir = async () => ({
        jtc: {
            muafRoller: ['900000000000000001'],
            muafKullanicilar: ['900000000000000099']
        }
    });

    try {
        const guild = { id: '1' };
        const roleExempt = { id: '111', user: { bot: false }, roles: { cache: new Map([['900000000000000001', {}]]) } };
        const idExempt = { id: '900000000000000099', user: { bot: false }, roles: { cache: new Map() } };
        const normalUser = { id: '222', user: { bot: false }, roles: { cache: new Map([['888', {}]]) } };

        assert.equal(await jtcModul.uyeOzelOdaMuafMi(guild, roleExempt), true);
        assert.equal(await jtcModul.uyeOzelOdaMuafMi(guild, idExempt), true);
        assert.equal(await jtcModul.uyeOzelOdaMuafMi(guild, normalUser), false);
    } finally {
        db.veriyiGetir = origGet;
    }
});

test('3. kanaldanHafizayaKaydet never saves Role overwrites or muaf IDs into izinli_uyeler/engelli_uyeler', async () => {
    const guildId = '100000000000000009';
    const ownerId = '300000000000000009';
    const botId = '400000000000000009';
    const muafRoleId = '200000000000000009';
    const muafUserId = '500000000000000009';
    const allowedUser = '600000000000000009';
    const blockedUser = '700000000000000009';

    try {
        const { Collection, OverwriteType } = require('discord.js');
        const ovs = new Collection();
        ovs.set(guildId, { type: OverwriteType.Role, deny: { has: (p) => p === PermissionFlagsBits.Connect } });
        ovs.set(muafRoleId, { type: OverwriteType.Role, allow: { has: (p) => p === PermissionFlagsBits.Connect } });
        ovs.set(muafUserId, { type: OverwriteType.Member, allow: { has: (p) => p === PermissionFlagsBits.Connect } });
        ovs.set('1563924211872043159', { type: OverwriteType.Role, deny: { has: (p) => p === PermissionFlagsBits.Connect } });
        ovs.set(allowedUser, { type: OverwriteType.Member, allow: { has: (p) => p === PermissionFlagsBits.Connect } });
        ovs.set(blockedUser, { type: OverwriteType.Member, deny: { has: (p) => p === PermissionFlagsBits.Connect } });

        const mockChannel = {
            name: 'Kilitli Oda',
            userLimit: 3,
            client: { user: { id: botId } },
            guild: {
                id: guildId,
                roles: { cache: new Map([[muafRoleId, {}], ['1563924211872043159', {}]]) }
            },
            permissionOverwrites: { cache: ovs }
        };

        await ozelOdaHafiza.kanaldanHafizayaKaydet(mockChannel, ownerId, {
            roles: [muafRoleId],
            users: [muafUserId]
        });

        const cached = ozelOdaHafiza.memoryCache.get(`${guildId}:${ownerId}`);
        assert.ok(cached, 'Memory cache must be populated');
        assert.deepEqual(cached.izinli_uyeler, [allowedUser]);
        assert.deepEqual(cached.engelli_uyeler, [blockedUser]);
    } finally {
        await ozelOdaHafiza.hafizayiSifirla(guildId, ownerId);
    }
});

test.after(async () => {
    await db.pool.end().catch(() => null);
});

test('4. ozelOdaGuvenlikKontrolu blocks non-exempt users even with rogue role overwrite, allows muaf & explicit member', async () => {
    const guildId = '100000000000000010';
    const ownerId = '300000000000000010';
    const channelId = '800000000000000010';
    const muafRoleId = '900000000000000010';
    const rogueRoleId = '900000000000000011';
    const allowedUserId = '600000000000000010';

    jtcModul.odaSahipleri.set(channelId, ownerId);
    ozelOdaHafiza.memoryCache.set(`${guildId}:${ownerId}`, {
        oda_adi: 'Test',
        kisi_limiti: 0,
        kilitli: true,
        gizli: false,
        izinli_uyeler: [allowedUserId],
        engelli_uyeler: []
    });

    const ayarlar = {
        jtc: { zilAktif: false, muafRoller: [muafRoleId], muafKullanicilar: [] }
    };

    const { Collection, OverwriteType } = require('discord.js');
    const ovs = new Collection();
    ovs.set(guildId, { type: OverwriteType.Role, deny: { has: (p) => p === PermissionFlagsBits.Connect } });
    ovs.set(rogueRoleId, { type: OverwriteType.Role, allow: { has: (p) => p === PermissionFlagsBits.Connect } });
    ovs.set(allowedUserId, { type: OverwriteType.Member, allow: { has: (p) => p === PermissionFlagsBits.Connect } });

    const channel = {
        id: channelId,
        userLimit: 0,
        members: new Collection(),
        permissionOverwrites: { cache: ovs }
    };
    const guild = { id: guildId };

    let rogueDisconnected = false;
    const rogueMember = {
        id: '777777777777777777',
        user: { bot: false, tag: 'Rogue#0001', displayAvatarURL: () => '' },
        roles: { cache: new Map([[rogueRoleId, {}]]) },
        voice: { disconnect: async () => { rogueDisconnected = true; } }
    };

    let exemptDisconnected = false;
    const exemptMember = {
        id: '777777777777777778',
        user: { bot: false },
        roles: { cache: new Map([[muafRoleId, {}]]) },
        voice: { disconnect: async () => { exemptDisconnected = true; } }
    };

    let allowedDisconnected = false;
    const allowedMember = {
        id: allowedUserId,
        user: { bot: false },
        roles: { cache: new Map([[rogueRoleId, {}]]) },
        voice: { disconnect: async () => { allowedDisconnected = true; } }
    };

    try {
        await jtcModul.ozelOdaGuvenlikKontrolu(channel, rogueMember, guild, ayarlar);
        await jtcModul.ozelOdaGuvenlikKontrolu(channel, exemptMember, guild, ayarlar);
        await jtcModul.ozelOdaGuvenlikKontrolu(channel, allowedMember, guild, ayarlar);

        assert.equal(rogueDisconnected, true, 'Non-exempt member with rogue role overwrite must be disconnected');
        assert.equal(exemptDisconnected, false, 'Exempt role member must be allowed');
        assert.equal(allowedDisconnected, false, 'Explicit member-allowed user must be allowed');
    } finally {
        jtcModul.odaSahipleri.delete(channelId);
        ozelOdaHafiza.memoryCache.delete(`${guildId}:${ownerId}`);
    }
});
