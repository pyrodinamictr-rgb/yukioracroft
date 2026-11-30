'use strict';

/**
 * ============================================================================
 * YUKİORA WEB DASHBOARD — BAĞIMSIZ (STANDALONE) YÜKSEK ERİŞİLEBİLİRLİK SUNUCUSU
 * ============================================================================
 * Bu servis ana bot sürecinden (index.js) tamamen izole bir PM2 süreci olarak
 * çalışır. Ana bot yeniden başlatılsa, bakıma alınsa veya çökse dahi Web
 * Dashboard 7/24 kesintisiz açık kalmaya devam eder!
 *
 * Özellikler:
 * 1. Bağımsız HTTP/Express & MySQL Havuzu: Veritabanı işlemleri doğrudan yürütülür.
 * 2. Hafif Salt-Okunur/Yönetim Discord İstemcisi: Kanal, rol ve sunucu listelerini
 *    ve panel kurulumlarını ana bottan bağımsız olarak yürütebilir; mesaj/ses
 *    olaylarını dinlemediği için ana botla asla çakışmaz (çift mesaj atmaz).
 * 3. DB Snapshot Fallback: Discord API'ye erişilemeyen anlarda bile sunucu, kanal
 *    ve rol bilgilerini veritabanı önbelleğinden sunar.
 * ============================================================================
 */

const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');

const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), override: true });

const { Client, GatewayIntentBits, Options, Events } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const tokenKasasi = require('../sistemler/guvenlik/TokenKasasi.js');
const { ensureMariaDBRunning } = require('../sistemler/core/DatabaseLauncher.js');
const { initDashboard, broadcastEvent } = require('./server.js');

// Beklenmedik hatalarda web sunucusunun asla kapanmaması için Anti-Crash kalkanı
process.on('unhandledRejection', (reason) => {
    console.warn('🛡️ [Standalone Web Anti-Crash] Unhandled Rejection izole edildi:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
    console.warn('🛡️ [Standalone Web Anti-Crash] Uncaught Exception izole edildi:', err?.message || err);
});

// Yalnızca sunucu, kanal, rol ve ses durumu 메타verilerini tutan hafif Discord istemcisi.
// DİKKAT: Hiçbir messageCreate / interactionCreate / guildMemberAdd olayı bağlanmaz!
// Böylece ana botla hiçbir zaman çakışmaz, iki kere mesaj göndermez.
const webDiscordClient = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ],
    rest: {
        timeout: 15000,
        retries: 2
    },
    makeCache: Options.cacheWithLimits({
        MessageManager: 0,
        StageInstanceManager: 0,
        ThreadMemberManager: 0,
        PresenceManager: 0,
        ReactionManager: 0,
        ReactionUserManager: 0,
        GuildScheduledEventManager: 0,
        AutoModerationRuleManager: 0,
        GuildBanManager: 0,
        VoiceStateManager: 200,
        GuildMemberManager: 250,
        UserManager: 250
    })
});

webDiscordClient.once(Events.ClientReady, () => {
    console.log(`🌐 [Standalone Web] Hafif Discord Köprüsü bağlandı: ${webDiscordClient.user.tag} (${webDiscordClient.guilds.cache.size} sunucu)`);
    broadcastEvent('bot_ready', {
        tag: webDiscordClient.user.tag,
        guildsCount: webDiscordClient.guilds.cache.size
    });
});

webDiscordClient.on('error', (err) => {
    console.warn('⚠️ [Standalone Web Discord Client Uyarısı]:', err.message);
});

async function baslatStandaloneWeb() {
    console.log('========================================================');
    console.log('🚀 YUKİORA BAĞIMSIZ (STANDALONE) WEB DASHBOARD BAŞLATILIYOR');
    console.log('========================================================');

    // 1. Veritabanı motorunu doğrula
    await ensureMariaDBRunning().catch(err => console.warn('[Standalone DB Uyarısı]', err.message));
    await db.hazir().catch(err => console.warn('[Standalone Şema Uyarısı]', err.message));

    // 2. Web sunucusunu ANINDA başlat (Discord bağlantısını beklemeden site hemen açılsın!)
    initDashboard(webDiscordClient);

    // 3. Arka planda Discord köprüsünü bağla
    const rawToken = tokenKasasi.tokeniGetir();
    if (rawToken) {
        tokenKasasi.aktifEtLogKorumasi(rawToken);
        webDiscordClient.login(rawToken).then(() => {
            tokenKasasi.bellegiTemizle();
        }).catch(err => {
            console.warn('⚠️ [Standalone Web] Discord köprüsü bağlanamadı, çevrimdışı veritabanı modunda çalışılıyor:', err.message);
        });
    } else {
        console.warn('⚠️ [Standalone Web] Token bulunamadı, yalnızca veritabanı modunda çalışılıyor.');
    }
}

baslatStandaloneWeb();
