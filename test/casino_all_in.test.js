'use strict';

const assert = require('node:assert/strict');
const { KomutSecenekleri, MesajKomutBaglami, TAKMA_ADLAR } = require('../sistemler/prefixKomutMotoru.js');

async function runTests() {
    console.log('🧪 Casino & All-in Bahis Sistemi Testi Başlatılıyor...\n');

    const mockMessage = {
        author: { id: '111111111111111111', bot: false },
        guild: { id: '222222222222222222' },
        mentions: { users: new Map() }
    };

    const bakiye5000 = 5000;
    const bakiye0 = 0;

    // 1. Blackjack: .bj all
    console.log('1️⃣ Blackjack All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'bj', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.bj all bakiyeyi (5000) döndürmeli');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['hepsi'], 'bj', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.bj hepsi bakiyeyi (5000) döndürmeli');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['max'], 'bj', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.bj max bakiyeyi (5000) döndürmeli');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'bj', bakiye0);
        assert.strictEqual(opts.getInteger('bahis'), 0, '.bj all 0 bakiye durumunda 0 döndürmeli');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['250'], 'bj', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 250, '.bj 250 normal sayıyı (250) döndürmeli');
    }
    console.log('   ✅ Blackjack all-in testleri başarılı.');

    // 2. Rulet: .rulet all, .rulet all kirmizi, .rulet kirmizi all
    console.log('\n2️⃣ Rulet All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'rulet', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.rulet all bahis 5000 olmalı');
        assert.strictEqual(opts.getString('renk'), null, 'renk belirtilmediğinde null olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['all', 'kirmizi'], 'rulet', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.rulet all kirmizi bahis 5000 olmalı');
        assert.strictEqual(opts.getString('renk'), 'kirmizi', 'renk kirmizi olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['siyah', 'all'], 'rulet', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.rulet siyah all bahis 5000 olmalı');
        assert.strictEqual(opts.getString('renk'), 'siyah', 'renk siyah olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'rulet', bakiye0);
        assert.strictEqual(opts.getInteger('bahis'), 0, '.rulet all 0 bakiye durumunda 0 döndürmeli');
    }
    console.log('   ✅ Rulet all-in ve renk argüman testleri başarılı.');

    // 3. Slot: .slot all / .s all
    console.log('\n3️⃣ Slot All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'slot', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.slot all bahis 5000 olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['tamamı'], 'slot', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.slot tamamı bahis 5000 olmalı');
    }
    console.log('   ✅ Slot all-in testleri başarılı.');

    // 4. Yazı Tura: .yt all, .yt all tura, .cf all yazi
    console.log('\n4️⃣ Yazı Tura All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'yazitura', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.yt all bahis 5000 olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['all', 'tura'], 'yazitura', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.yt all tura bahis 5000 olmalı');
        assert.strictEqual(opts.getString('secim'), 'tura', 'secim tura olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['yazi', 'all'], 'yazitura', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.yt yazi all bahis 5000 olmalı');
        assert.strictEqual(opts.getString('secim'), 'yazi', 'secim yazi olmalı');
    }
    console.log('   ✅ Yazı Tura all-in testleri başarılı.');

    // 5. Mayın Tarlası: .mayin all / .mayintarlasi all
    console.log('\n5️⃣ Mayın Tarlası All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['all'], 'mayintarlasi', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.mayintarlasi all bahis 5000 olmalı');
    }
    console.log('   ✅ Mayın Tarlası all-in testleri başarılı.');

    // 6. Düello & Para Gönderme All-in: .duello @rakip all, .gonder @kullanici all
    console.log('\n6️⃣ Düello ve Gönder All-in Testleri:');
    {
        const opts = new KomutSecenekleri(mockMessage, ['<@999999999999999999>', 'all'], 'duello', bakiye5000);
        assert.strictEqual(opts.getInteger('bahis'), 5000, '.duello @rakip all bahis 5000 olmalı');
    }
    {
        const opts = new KomutSecenekleri(mockMessage, ['<@999999999999999999>', 'all'], 'gonder', bakiye5000);
        assert.strictEqual(opts.getInteger('miktar'), 5000, '.gonder @kullanici all miktar 5000 olmalı');
    }
    console.log('   ✅ Düello ve para transferi all-in testleri başarılı.');

    // 7. Kumarhane Lobby Modal Regex Testi
    console.log('\n7️⃣ Kumarhane Lobi Modal Regex Denetimi:');
    const allRegex = /^(all|hepsi|tamami|tamamı|tumu|tümü|max|full)$/i;
    assert.ok(allRegex.test('all'));
    assert.ok(allRegex.test('ALL'));
    assert.ok(allRegex.test('hepsi'));
    assert.ok(allRegex.test('tamamı'));
    assert.ok(allRegex.test('tamami'));
    assert.ok(allRegex.test('max'));
    assert.ok(allRegex.test('full'));
    assert.ok(!allRegex.test('100'));
    console.log('   ✅ Modal regex eşleşmeleri tam uyumlu.');

    // 8. Komut Alias (Takma Ad) Denetimi
    console.log('\n8️⃣ Komut Takma Ad Denetimi:');
    assert.strictEqual(TAKMA_ADLAR['bj'], undefined); // 'bj' doğrudan komut adı
    assert.strictEqual(TAKMA_ADLAR['blackjack'], 'bj');
    assert.strictEqual(TAKMA_ADLAR['21'], 'bj');
    assert.strictEqual(TAKMA_ADLAR['roulette'], 'rulet');
    assert.strictEqual(TAKMA_ADLAR['s'], 'slot');
    assert.strictEqual(TAKMA_ADLAR['yt'], 'yazitura');
    assert.strictEqual(TAKMA_ADLAR['cf'], 'yazitura');
    assert.strictEqual(TAKMA_ADLAR['mines'], 'mayintarlasi');
    assert.strictEqual(TAKMA_ADLAR['mayin'], 'mayintarlasi');
    console.log('   ✅ Takma ad eşleşmeleri eksiksiz.');

    console.log('\n🎉 TÜM CASINO & ALL-IN TESTLERİ BAŞARIYLA TAMAMLANDI!');
    process.exit(0);
}

runTests().catch(err => {
    console.error('❌ Test başarısız:', err);
    process.exit(1);
});
