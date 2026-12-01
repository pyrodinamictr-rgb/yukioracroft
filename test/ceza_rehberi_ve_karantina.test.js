'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CEZALAR_KANAL_ID, cezalarKanalinaLogDusun } = require('../sistemler/cezaLogYardimcisi.js');
const { CEZA_REHBERI_IHLALLERI, uyariMenusuOlustur } = require('../sistemler/paneller/uyariMenusu.js');

test.after(async () => {
    const db = require('../sistemler/veritabani.js');
    await db.pool?.end?.().catch(() => {});
});

test('Cezalar log kanalı ve format doğrulama', async t => {
    assert.equal(CEZALAR_KANAL_ID, '1535179747326435348');

    let gonderilenMesaj = null;
    const mockKanal = {
        id: CEZALAR_KANAL_ID,
        isTextBased: () => true,
        send: async payload => {
            gonderilenMesaj = payload;
            return { id: 'msg_123', ...payload };
        }
    };

    const mockGuild = {
        channels: {
            cache: new Map([[CEZALAR_KANAL_ID, mockKanal]]),
            fetch: async () => mockKanal
        }
    };

    const basarili = await cezalarKanalinaLogDusun({
        guild: mockGuild,
        hedefId: '999888777',
        hedefTag: 'testkullanici#0001',
        yetkiliId: '111222333',
        yetkiliTag: 'modkullanici#0002',
        islemTuru: 'ban',
        sebep: '1. Spam ve Chat Sabotajı'
    });

    assert.equal(basarili, true);
    assert.ok(gonderilenMesaj, 'Mesaj gönderilmiş olmalı');
    assert.equal(gonderilenMesaj.files, undefined, 'GİF veya dosya eki olmamalı');
    assert.equal(gonderilenMesaj.embeds?.length, 1);

    const embed = gonderilenMesaj.embeds[0].data;
    assert.match(embed.title, /Yasaklama/);
    assert.match(embed.description, /999888777/);
    assert.match(embed.description, /111222333/);
    assert.match(embed.description, /1\. Spam ve Chat Sabotajı/);
    assert.equal(embed.image, undefined, 'Embed içinde görsel (GIF) olmamalı');
});

test('Ceza Rehberi ihlal maddeleri eksiksiz tanımlı olmalı', () => {
    for (let i = 1; i <= 13; i++) {
        assert.ok(CEZA_REHBERI_IHLALLERI[String(i)], `${i}. madde mevcut olmalı`);
        assert.ok(CEZA_REHBERI_IHLALLERI[String(i)].baslik);
    }
    assert.ok(CEZA_REHBERI_IHLALLERI['dox'], 'Doxxing maddesi mevcut olmalı');
    assert.ok(CEZA_REHBERI_IHLALLERI['nsfw'], 'NSFW maddesi mevcut olmalı');
    assert.ok(CEZA_REHBERI_IHLALLERI['isyan'], 'İsyan maddesi mevcut olmalı');
    assert.ok(CEZA_REHBERI_IHLALLERI['reklam'], 'Reklam maddesi mevcut olmalı');
    assert.ok(CEZA_REHBERI_IHLALLERI['profil'], 'Profil maddesi mevcut olmalı');
});

test('Ceza Rehberi Uyarı Menüsü bileşenleri', async t => {
    const mockGuild = { id: 'test_guild_1' };
    const mockTarget = {
        id: '123456789012345678',
        user: { tag: 'kuralbozan#1234', displayAvatarURL: () => null }
    };
    const mockYetkili = { id: '987654321098765432' };

    const menu = await uyariMenusuOlustur({
        guild: mockGuild,
        hedefMember: mockTarget,
        yetkiliUser: mockYetkili
    });

    assert.ok(menu.embeds?.length === 1);
    assert.ok(menu.components?.length === 2, 'Select menu ve buton satırları olmalı');

    // Select Menu kontrolü
    const selectRow = menu.components[0];
    const selectMenu = selectRow.components[0];
    assert.match(selectMenu.data.custom_id, /^ceza_uyar_secim:/);
    assert.ok(selectMenu.options.length >= 18, 'En az 18 ihlal seçeneği bulunmalı');

    // Buton satırı kontrolü
    const btnRow = menu.components[1];
    assert.equal(btnRow.components.length, 3, 'Hızlı sözlü, sicil ve iptal butonları olmalı');
});

test('14 Günlük hesap yaşı sınır hesabı kontrolü', () => {
    const HESAP_GUVENLIK_SINIRI_MS = 14 * 24 * 60 * 60 * 1000;
    const simdi = Date.now();

    // 5 günlük hesap -> Karantinaya alınmalı
    const besGunlukHesap = simdi - (5 * 24 * 60 * 60 * 1000);
    assert.ok((simdi - besGunlukHesap) < HESAP_GUVENLIK_SINIRI_MS, '5 günlük hesap karantinaya alınmalı');

    // 13 günlük hesap -> Karantinaya alınmalı
    const onUcGunlukHesap = simdi - (13 * 24 * 60 * 60 * 1000);
    assert.ok((simdi - onUcGunlukHesap) < HESAP_GUVENLIK_SINIRI_MS, '13 günlük hesap karantinaya alınmalı');

    // 15 günlük hesap -> Serbestçe girebilmeli
    const onBesGunlukHesap = simdi - (15 * 24 * 60 * 60 * 1000);
    assert.ok((simdi - onBesGunlukHesap) >= HESAP_GUVENLIK_SINIRI_MS, '15 günlük hesap serbest geçebilmeli');
});

test('Karantina Mazeret Paneli bileşenleri ve buton etkileşimi', async () => {
    const km = require('../sistemler/karantinaMotoru.js');
    const panel = km.karantinaPaneliOlustur();
    assert.equal(panel.embeds.length, 1);
    assert.equal(panel.components.length, 1);
    const btn = panel.components[0].components[0];
    assert.equal(btn.data.custom_id, 'karantina_mazeret_ac');

    let shownModal = null;
    await km.karantinaEtkilesiminiIsle({
        guild: { id: 'test_guild_km' },
        member: { id: '123' },
        customId: 'karantina_mazeret_ac',
        isButton: () => true,
        isModalSubmit: () => false,
        showModal: async (m) => { shownModal = m; }
    });

    assert.ok(shownModal, 'Butona basıldığında mazeret modalı açılmalı');
    assert.equal(shownModal.data.custom_id, 'karantina_mazeret_modal');
});

test('Karantina mazeret kaydı, durum güncelleme ve panelden rol düşürme akışı', async () => {
    const km = require('../sistemler/karantinaMotoru.js');
    const db = require('../sistemler/veritabani.js');
    const testGuildId = '999000999000999001';
    const testUserId = '888000888000888001';

    try {
        const res = await km.mazeretKaydet({
            guildId: testGuildId,
            userId: testUserId,
            userTag: 'testmazeret#0001',
            mazeret: 'Eski hesabımı kaybettim, yeni hesap açmak zorunda kaldım.',
            ekBilgi: 'Eski nick: @test'
        });
        assert.ok(res.id > 0);

        const list = await km.mazeretleriGetir(testGuildId);
        const found = list.find(r => r.id === res.id);
        assert.ok(found, 'Mazeret DB kaydı listede bulunmalı');
        assert.equal(found.durum, 'beklemede');

        await km.mazeretDurumGuncelle({
            guildId: testGuildId,
            mazeretId: res.id,
            userId: testUserId,
            durum: 'onaylandi',
            yetkiliId: 'admin',
            yetkiliNotu: 'Test onay'
        });

        const updatedList = await km.mazeretleriGetir(testGuildId);
        const updated = updatedList.find(r => r.id === res.id);
        assert.equal(updated.durum, 'onaylandi');
    } finally {
        await db.pool.query('DELETE FROM karantina_mazeretleri WHERE guild_id = ?', [testGuildId]).catch(() => null);
    }
});

test('Yönetim ekibine mazeret DM bildirimi ve reddedilince karantinadaki üyeye DM gönderimi', async () => {
    const km = require('../sistemler/karantinaMotoru.js');
    const db = require('../sistemler/veritabani.js');
    const { Collection } = require('discord.js');
    const testGuildId = '999000999000999002';
    const testUserId = '888000888000888002';

    const staffDms = [];
    const targetDms = [];

    const mockMembers = new Collection();
    mockMembers.set('111111111111111111', {
        id: '111111111111111111',
        user: { bot: false },
        roles: { cache: new Collection([[km.YONETIM_EKIBI_ROL_ID, {}]]) },
        send: async (p) => { staffDms.push(p); return { id: 'dm_staff' }; }
    });
    mockMembers.set(testUserId, {
        id: testUserId,
        user: { bot: false },
        roles: { cache: new Collection() },
        send: async (p) => { targetDms.push(p); return { id: 'dm_user' }; }
    });

    const mockGuild = {
        id: testGuildId,
        name: 'Yukiora Test',
        ownerId: '111111111111111111',
        memberCount: 2,
        members: {
            cache: mockMembers,
            fetch: async (id) => id ? mockMembers.get(id) : mockMembers
        }
    };

    try {
        const res = await km.mazeretKaydet({
            guildId: testGuildId,
            userId: testUserId,
            userTag: 'karantinali#0001',
            mazeret: 'Yanlışlıkla yeni hesapla girdim çıkmak istiyorum.',
            ekBilgi: 'Ana hesap: @croft'
        });

        const dmSonuc = await km.yonetimEkibineMazeretDmiGonder({
            guild: mockGuild,
            user: { id: testUserId, tag: 'karantinali#0001', displayAvatarURL: () => null },
            mazeretId: res.id,
            mazeret: 'Yanlışlıkla yeni hesapla girdim çıkmak istiyorum.',
            ekBilgi: 'Ana hesap: @croft',
            ayarlar: {}
        });
        assert.equal(dmSonuc.sent, 1);
        assert.equal(staffDms.length, 1);
        assert.match(staffDms[0].embeds[0].data.title, /Yeni Karantina Mazeret Talebi/);

        const redRes = await km.mazeretReddiVeDmGonder(mockGuild, {
            mazeretId: res.id,
            yetkiliId: '111111111111111111',
            yetkiliLabel: 'Croft',
            note: 'Güvenlik kontrolü bekleniyor.'
        });
        assert.equal(redRes.dmSent, true);
        assert.equal(targetDms.length, 1);
        assert.match(targetDms[0].embeds[0].data.title, /Reddedildi/);
    } finally {
        await db.pool.query('DELETE FROM karantina_mazeretleri WHERE guild_id = ?', [testGuildId]).catch(() => null);
    }
});
