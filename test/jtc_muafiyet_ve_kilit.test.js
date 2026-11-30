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
