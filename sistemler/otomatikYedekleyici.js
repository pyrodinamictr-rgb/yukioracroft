'use strict';

const db = require('./veritabani.js');
const YedekMotoru = require('./yedekMotoru.js');
const { yedekOlustur } = require('./ayar_motorlari/antiNukeMotoru.js');

const YEDEK_ARALIGI = 6 * 60 * 60 * 1000; // 6 saatte bir tam otomatik koruma yedeği

async function tumSunuculariYedekle(client, zorla = false) {
    // 1. Önce tüm MySQL tablolarının yerel disk snapshot'ını al (VDS/DB çökme koruması)
    try {
        const dbSnapshot = await YedekMotoru.tamVeritabaniYedegiAl('Otomatik Periyodik Koruma');
        console.log(`🛡️ [Otomatik Yedek] Tam veritabanı disk yedeği alındı: ${dbSnapshot.dosyaAdi} (${dbSnapshot.toplamKayit} kayıt)`);
    } catch (err) {
        console.warn('[Otomatik Yedek] Veritabanı disk snapshot hatası:', err.message);
    }

    if (!client?.guilds?.cache) return;

    for (const [guildId, guild] of client.guilds.cache) {
        try {
            // Son 6 saat içinde zaten otomatik yedek alındıysa ve zorla=false ise atla
            if (!zorla) {
                const [sonYedekler] = await db.pool.query(
                    'SELECT olusturma_tarihi FROM sunucu_yedekler WHERE guild_id = ? ORDER BY olusturma_tarihi DESC LIMIT 1',
                    [guildId]
                );
                if (sonYedekler?.length > 0) {
                    const gecenSure = Date.now() - new Date(sonYedekler[0].olusturma_tarihi).getTime();
                    if (gecenSure < YEDEK_ARALIGI - 60000) continue;
                }
            }

            // Modern YedekMotoru ile tam sunucu + bot ayarları yedeği
            const sonuc = await YedekMotoru.yedekAl(guild, client.user?.id || 'AUTO', 'Otomatik Koruma Yedeği');
            console.log(`🛡️ [Otomatik Yedek] ${guild.name} (${guildId}) tam sunucu yedeği alındı: ${sonuc.kod}`);

            // Anti-Nuke tablosu için de senkron tut
            const ayarlar = await db.veriyiGetir(guildId);
            if (ayarlar?.antiNuke?.aktif) {
                await yedekOlustur(guild, client.user?.id || 'AUTO', 'AUTO').catch(() => null);
            }

            // Sunucu başına otomatik yedeklerde son 10 yedeği koru, eskileri temizle
            const [tumYedekler] = await db.pool.query(
                'SELECT yedek_kodu FROM sunucu_yedekler WHERE guild_id = ? ORDER BY olusturma_tarihi DESC',
                [guildId]
            );
            if (tumYedekler.length > 10) {
                for (const eski of tumYedekler.slice(10)) {
                    await YedekMotoru.yedekSil(eski.yedek_kodu, guildId).catch(() => null);
                }
            }
        } catch (error) {
            console.warn(`[Otomatik Yedek] ${guildId} sunucusunda yedek alınamadı:`, error.message);
        }
    }
}

async function acilDurumYedegiAl(sebep = 'Acil Durum / Kapanış Öncesi') {
    try {
        const sonuc = await YedekMotoru.tamVeritabaniYedegiAl(sebep);
        console.log(`🚨 [Acil Yedek] Çökme/Kapanış öncesi veritabanı koruma yedeği mühürlendi: ${sonuc.dosyaAdi}`);
        return sonuc;
    } catch (err) {
        console.warn('[Acil Yedek] Yedek alınamadı:', err.message);
        return null;
    }
}

function otomatikYedeklemeyiBaslat(client) {
    // Bot açıldıktan 60 saniye sonra ilk yedek kontrolünü yap
    setTimeout(() => {
        tumSunuculariYedekle(client, false).catch(() => null);
    }, 60 * 1000).unref();

    // Ardından her 6 saatte bir tekrarla
    setInterval(() => {
        tumSunuculariYedekle(client, true).catch(() => null);
    }, YEDEK_ARALIGI).unref();
}

module.exports = {
    otomatikYedeklemeyiBaslat,
    tumSunuculariYedekle,
    acilDurumYedegiAl
};
