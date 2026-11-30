'use strict';

const motor = require('../sistemler/ozelOdaHafizaMotoru.js');
const { PermissionFlagsBits } = require('discord.js');

async function testHafiza() {
    console.log('--- 1. Tablo Doğrulama ---');
    await motor.tabloyuHazirla();
    console.log('✅ Tablo hazır.');

    const testGuildId = '1524712653606490223';
    const testUserId = '111222333444555666';
    const botId = '555555555555666777';

    console.log('--- 2. Hafızaya Kaydetme & Okuma ---');
    await motor.hafizayaKaydet(testGuildId, testUserId, {
        oda_adi: '🎮 Croft Özel Dinlenme Odası',
        kisi_limiti: 6,
        kilitli: true,
        gizli: true,
        izinli_uyeler: ['222333444555666777', '333444555666777888'],
        engelli_uyeler: ['999000111222333444']
    });

    const getirilen = await motor.hafizadanGetir(testGuildId, testUserId);
    console.log('Getirilen veri:', getirilen);

    if (
        getirilen.oda_adi === '🎮 Croft Özel Dinlenme Odası' &&
        getirilen.kisi_limiti === 6 &&
        getirilen.kilitli === true &&
        getirilen.gizli === true &&
        getirilen.izinli_uyeler.length === 2 &&
        getirilen.engelli_uyeler.length === 1
    ) {
        console.log('✅ Hafıza kaydetme ve okuma testi başarılı!');
    } else {
        throw new Error('Hafıza verisi uyuşmuyor!');
    }

    console.log('--- 3. Oda Yapılandırmasını Derleme Testi ---');
    const sahteGuild = { id: testGuildId };
    const sahteMember = { id: testUserId, displayName: 'Croft' };
    const sahteBotMember = { id: botId };

    const yapilandirma = motor.odaYapilandirmasiniDerle(
        sahteGuild,
        sahteMember,
        sahteBotMember,
        getirilen,
        'Varsayilan Oda',
        0
    );

    console.log('Derlenen yapılandırma:');
    console.log('- Kanal Adı:', yapilandirma.kanalAdi);
    console.log('- User Limit:', yapilandirma.userLimit);
    console.log('- Overwrites Sayısı:', yapilandirma.permissionOverwrites.length);

    // Kontroller
    if (yapilandirma.kanalAdi !== '🎮 Croft Özel Dinlenme Odası') throw new Error('Kanal adı derlenemedi');
    if (yapilandirma.userLimit !== 6) throw new Error('Limit derlenemedi');

    // @everyone kilit ve gizlilik kontrolü
    const everyoneOw = yapilandirma.permissionOverwrites.find(o => o.id === testGuildId);
    if (!everyoneOw) throw new Error('@everyone overwrite bulunamadı');
    if (!everyoneOw.deny.includes(PermissionFlagsBits.Connect)) throw new Error('Kilit deny içinde değil');
    if (!everyoneOw.deny.includes(PermissionFlagsBits.ViewChannel)) throw new Error('Gizlilik deny içinde değil');

    // İzinli üye kontrolü
    const izinli1 = yapilandirma.permissionOverwrites.find(o => o.id === '222333444555666777');
    if (!izinli1 || !izinli1.allow.includes(PermissionFlagsBits.Connect)) throw new Error('İzinli üye overwrite bulunamadı veya Connect yok');

    // Engelli üye kontrolü
    const engelli1 = yapilandirma.permissionOverwrites.find(o => o.id === '999000111222333444');
    if (!engelli1 || !engelli1.deny.includes(PermissionFlagsBits.Connect)) throw new Error('Engelli üye overwrite bulunamadı veya Connect deny yok');

    console.log('✅ Overwrite derleme doğrulaması tam not aldı!');

    console.log('--- 4. Hafızayı Sıfırlama Testi ---');
    await motor.hafizayiSifirla(testGuildId, testUserId);
    const sifirlanan = await motor.hafizadanGetir(testGuildId, testUserId);
    if (sifirlanan === null) {
        console.log('✅ Sıfırlama testi başarılı (veri null döndü).');
    } else {
        throw new Error('Sıfırlama sonrası veri null dönmedi!');
    }

    console.log('\n🎉 TÜM ÖZEL ODA MEMORY DATA TESTLERİ BAŞARIYLA GEÇTİ!');
    process.exit(0);
}

testHafiza().catch(err => {
    console.error('❌ Test Hatası:', err);
    process.exit(1);
});
