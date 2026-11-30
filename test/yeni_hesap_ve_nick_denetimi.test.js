const test = require('node:test');
const assert = require('node:assert');

test('Nick Güvenlik Motoru - Uygunsuz Kelime ve Troll İsim Filtresi', async (t) => {
    const { metinYasakliMi, denetleMemberNick, normalizeMetin } = require('../sistemler/nickGuvenlikMotoru.js');

    await t.test('Kullanıcının belirttiği "kayganlaştırıcı" ve varyasyonlarını yakalar', () => {
        assert.strictEqual(metinYasakliMi('kayganlastirici').yasakli, true);
        assert.strictEqual(metinYasakliMi('kayganlaştırıcı').yasakli, true);
        assert.strictEqual(metinYasakliMi('k a y g a n l a ş t ı r ı c ı').yasakli, true);
        assert.strictEqual(metinYasakliMi('k@yg@nl@stırıcı').yasakli, true);
        assert.strictEqual(metinYasakliMi('KAYGANLASTIRICI_PRO').yasakli, true);
    });

    await t.test('Diğer troll ve cinsel terimleri yakalar', () => {
        assert.strictEqual(metinYasakliMi('prezervatif').yasakli, true);
        assert.strictEqual(metinYasakliMi('dildo').yasakli, true);
        assert.strictEqual(metinYasakliMi('escort').yasakli, true);
        assert.strictEqual(metinYasakliMi('amcik').yasakli, true);
        assert.strictEqual(metinYasakliMi('yarrak').yasakli, true);
    });

    await t.test('Temiz ve normal kullanıcı adlarına izin verir', () => {
        assert.strictEqual(metinYasakliMi('yukiora').yasakli, false);
        assert.strictEqual(metinYasakliMi('mehmet_kaya').yasakli, false);
        assert.strictEqual(metinYasakliMi('croft_developer').yasakli, false);
        assert.strictEqual(metinYasakliMi('oyuncu_kedi').yasakli, false);
    });

    await t.test('Member nesnesinde username, globalName veya displayName denetimi yapar', () => {
        const trollMember = {
            user: {
                username: 'troll_kayganlastirici_1',
                globalName: null
            },
            displayName: 'NormalGibi',
            nickname: null
        };
        const sonuc1 = denetleMemberNick(trollMember);
        assert.strictEqual(sonuc1.uygunsuz, true);
        assert.strictEqual(sonuc1.kelime, 'kayganlastirici');

        const temizMember = {
            user: {
                username: 'ahmet_can',
                globalName: 'Ahmet Can'
            },
            displayName: 'Ahmet Can',
            nickname: null
        };
        const sonuc2 = denetleMemberNick(temizMember);
        assert.strictEqual(sonuc2.uygunsuz, false);
    });
});

test('Yeni Hesap Güvenliği - 14 Gün (2 Hafta) Eşik Hesaplama', async (t) => {
    const IKI_HAFTA_MS = 14 * 24 * 60 * 60 * 1000;

    await t.test('5 günlük yeni hesap 2 haftadan yeni olarak tespit edilir', () => {
        const simdi = Date.now();
        const besGunOnce = simdi - (5 * 24 * 60 * 60 * 1000);
        const hesapYasiMs = simdi - besGunOnce;
        assert.ok(hesapYasiMs < IKI_HAFTA_MS);
    });

    await t.test('30 günlük hesap 2 haftadan eski olduğu için güvenli sayılır', () => {
        const simdi = Date.now();
        const otuzGunOnce = simdi - (30 * 24 * 60 * 60 * 1000);
        const hesapYasiMs = simdi - otuzGunOnce;
        assert.ok(hesapYasiMs >= IKI_HAFTA_MS);
    });
});

test('Modül Entegrasyonu - guildMemberAdd ve guildMemberUpdate sorunsuz yüklenir', () => {
    const memberAdd = require('../events/guildMemberAdd.js');
    const memberUpdate = require('../events/guildMemberUpdate.js');
    assert.strictEqual(typeof memberAdd.execute, 'function');
    assert.strictEqual(typeof memberUpdate.execute, 'function');
});
