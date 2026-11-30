process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '32';
const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');
if (process.env.ELYSIA_COMPILED !== '1') require('dotenv').config();
const { Client, GatewayIntentBits, Collection, Events, Options, Partials } = require('discord.js');
const fs = require('fs');
const path = require('path');
const embedGuvenligi = require('./sistemler/embedGuvenligi.js');
const hataYoneticisi = require('./sistemler/hataYoneticisi.js');
const tokenKasasi = require('./sistemler/guvenlik/TokenKasasi.js');
const db = require('./sistemler/veritabani.js');

// [GÜVENLİK] .env dosyasından EXPECTED_BOT_ID okunur; tanımlı değilse bot ID kilitlenmez.
const BEKLENEN_BOT_ID = process.env.EXPECTED_BOT_ID?.trim() || null;

const client = new Client({
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.AutoModerationConfiguration,
        GatewayIntentBits.AutoModerationExecution,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildMessageReactions
    ],
    sweepers: {
        messages: {
            interval: 180,
            lifetime: 300
        },
        threads: {
            interval: 1800,
            lifetime: 3600
        }
    },
    rest: {
        timeout: 30000,
        retries: 3
    },
    // [PERFORMANS & RAM OPTİMİZASYONU] Gereksiz önbellekleri sıfırlayarak RAM ve GC gecikmelerini minimize eder
    makeCache: Options.cacheWithLimits({
        MessageManager: 50,
        StageInstanceManager: 0,
        ThreadMemberManager: 0,
        PresenceManager: 0,
        ReactionManager: 0,
        ReactionUserManager: 0,
        GuildScheduledEventManager: 0,
        AutoModerationRuleManager: 0,
        ApplicationCommandManager: 0,
        GuildBanManager: 0,
        VoiceStateManager: 200,
        GuildMemberManager: 500,
        UserManager: 500
    })
});

embedGuvenligi.kur(client);
client.commands = new Collection();
client.cooldowns = new Collection();
client.mesajHafizasi = new Collection();
hataYoneticisi.yapilandir(client);
client.hataRaporla = (error, baglam = {}) => hataYoneticisi.raporla(error, { ...baglam, client });
client.emojiler = require('./sistemler/emojiler.js').EMOJILER;
require('./sistemler/sansMotoru.js').setClient(client);

const komutlarYolu = path.join(__dirname, 'komutlar');
// Kaynak ve derlenmiş dosyalar aynı klasörde bulunabilse bile yalnızca .js yüklenir.
// Böylece aynı komut/event'in .js + .jsc olarak iki kez kaydedilmesi engellenir.
const yuklenebilirModul = dosya => path.extname(dosya).toLowerCase() === '.js';

function komutlariYukle(dizin) {
    if (!fs.existsSync(dizin)) return;
    const dosyalar = fs.readdirSync(dizin);
    for (const dosya of dosyalar) {
        const tamYol = path.join(dizin, dosya);
        const stat = fs.statSync(tamYol);
        if (stat.isDirectory()) {
            komutlariYukle(tamYol);
        } else if (yuklenebilirModul(dosya)) {
            try {
                const komut = require(tamYol);
                komut.kategori = path.basename(dizin);
                const cmdName = komut.data?.name || komut.name;
                if (cmdName && 'execute' in komut) {
                    client.commands.set(cmdName, komut);
                    if (Array.isArray(komut.aliases)) {
                        for (const alias of komut.aliases) {
                            client.commands.set(alias, komut);
                        }
                    }
                }
            } catch (err) {
                console.error(`[Komut Yükleyici] ${tamYol} yüklenemedi:`, err);
            }
        }
    }
}
komutlariYukle(komutlarYolu);

const eventsPath = path.join(__dirname, 'events');
if (fs.existsSync(eventsPath)) {
    const eventFiles = fs.readdirSync(eventsPath).filter(yuklenebilirModul);
    for (const file of eventFiles) {
        try {
            const event = require(path.join(eventsPath, file));
            if (!event?.name || typeof event.execute !== 'function') {
                throw new Error('Geçerli bir event modülü değil.');
            }
            if (event.once) {
                client.once(event.name, (...args) => Promise.resolve(event.execute(...args, client)).catch(error =>
                    hataYoneticisi.raporla(error, {
                        client,
                        guildId: args[0]?.guild?.id || args[0]?.guildId,
                        userId: args[0]?.user?.id || args[0]?.author?.id,
                        komutEvent: `event:${event.name}`
                    })
                ));
            } else {
                client.on(event.name, (...args) => Promise.resolve(event.execute(...args, client)).catch(error =>
                    hataYoneticisi.raporla(error, {
                        client,
                        guildId: args[0]?.guild?.id || args[0]?.guildId,
                        userId: args[0]?.user?.id || args[0]?.author?.id,
                        komutEvent: `event:${event.name}`
                    })
                ));
            }
        } catch (error) {
            console.error(`[Event Yükleyici] ${file} yüklenemedi:`, error);
        }
    }
}

function guvenliKilitle(sebep) {
    const hata = new Error(`Güvenlik kilidi: ${sebep}`);
    console.error('[Güvenlik] Bot güvenli biçimde devre dışı bırakıldı:', hata.message);
    hataYoneticisi.raporla(hata, { client, komutEvent: 'guvenlik-kilidi' }).finally(() => {
        try {
            client.destroy();
        } catch {}
    });
}

// Bot hazır olduğunda kimlik kontrolü
client.once(Events.ClientReady, () => {
    // Kilitli UUID Kontrolü (Opsiyonel)
    if (BEKLENEN_BOT_ID && client.user.id !== BEKLENEN_BOT_ID) {
        guvenliKilitle(`Kimlik uyuşmazlığı. (Beklenen: ${BEKLENEN_BOT_ID}, Gelen: ${client.user.id})`);
        return;
    }

    console.log(`[Sistem] ${client.user.tag} başarıyla giriş yaptı.`);
});

const core = require('./sistemler/core/CoreManager.js');
const { acilDurumYedegiAl } = require('./sistemler/otomatikYedekleyici.js');

const GECICI_AG_HATALARI = new Set([
    'UND_ERR_SOCKET',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'ECONNRESET',
    'ETIMEDOUT',
    'EPIPE',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ECONNABORTED',
    'ECONNREFUSED',
    'EHOSTUNREACH',
    'ERR_SOCKET_CONNECTION_TIMEOUT',
    'WebSocketError',
    'AbortError'
]);

const GOZARDI_DISCORD_KODLARI = new Set([
    10062, // Unknown interaction
    40060, // Interaction already acknowledged
    50001, // Missing access
    50013, // Missing permissions
    50035  // Invalid Form Body
]);

let kapanisBasladi = false;
async function kapanisProtokolu(sebep) {
    if (kapanisBasladi) return;
    kapanisBasladi = true;
    console.log(`[Sistem] Kapanma sinyali alındı (${sebep}). Acil koruma yedeği alınıyor ve temiz kapanış yapılıyor...`);
    try {
        await acilDurumYedegiAl(`Kapanış Öncesi (${sebep})`);
    } catch {}
    try {
        client.destroy();
    } catch {}
    try {
        await core.shutdown();
    } catch {}
    process.exit(0);
}

process.on('SIGINT', () => kapanisProtokolu('SIGINT (Manuel Kapatma)'));
process.on('SIGTERM', () => kapanisProtokolu('SIGTERM (Sistem Sonlandırması)'));
process.on('SIGUSR2', () => kapanisProtokolu('SIGUSR2 (Yeniden Başlatma)'));

if (process.platform === 'win32') {
    // Windows'ta konsol kapanması ya da RDP ayrılmalarında sürecin sonlanmasını engelle
    process.on('SIGHUP', () => {
        console.warn('⚠️ [Anti-Crash] Windows SIGHUP sinyali alındı; arka plan oturumu korunuyor.');
    });
} else {
    process.on('SIGHUP', () => kapanisProtokolu('SIGHUP (Terminal Kapatıldı)'));
}

let sonAcilYedekZamani = 0;
async function hataRaporla(hataTuru, hataDetayi) {
    const hataKodu = String(hataDetayi?.code || hataDetayi?.cause?.code || '');
    const sayisalKod = Number(hataDetayi?.code || hataDetayi?.rawError?.code || 0);

    if (GECICI_AG_HATALARI.has(hataKodu)) {
        console.warn(`🛡️ [Anti-Crash Kalkanı] Geçici ağ dalgalanması (${hataKodu}) izole edildi, bot kesintisiz devam ediyor.`);
        return false;
    }

    if (GOZARDI_DISCORD_KODLARI.has(sayisalKod)) {
        return false;
    }

    // Beklenmeyen ciddi hatalarda 5 dakikada en fazla 1 kez acil durum veritabanı yedeği al
    const simdi = Date.now();
    if (hataTuru === 'Uncaught Exception' && simdi - sonAcilYedekZamani > 5 * 60 * 1000) {
        sonAcilYedekZamani = simdi;
        void acilDurumYedegiAl(`Anti-Crash Koruma (${hataDetayi?.message || hataTuru})`);
    }

    return hataYoneticisi.raporla(hataDetayi, {
        client,
        komutEvent: hataTuru
    }).catch(() => null);
}

process.on('unhandledRejection', reason => {
    hataRaporla('Unhandled Rejection', reason).catch(() => null);
});
process.on('uncaughtException', error => {
    console.error('🚨 [Anti-Crash Kalkanı] Kritik Hata Engellendi (Bot Canlı Tutuluyor):', error?.message || error);
    hataRaporla('Uncaught Exception', error).catch(() => null);
});
process.on('warning', warning => {
    if (warning?.name === 'MaxListenersExceededWarning') return;
    console.warn('⚠️ [Süreç Uyarısı]', warning?.message || warning);
});

// Otonom Öz-İyileştirme (Self-Healing) ve Bellek Bekçisi (Her 60 saniyede bir)
setInterval(async () => {
    try {
        const ramMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
        if (ramMB > 450) {
            console.warn(`🧹 [Öz-İyileştirme] Bellek kullanımı (${ramMB} MB) sınırına yaklaştı, önbellekler temizleniyor...`);
            client.mesajHafizasi?.clear();
            client.cooldowns?.clear();
            if (typeof global.gc === 'function') global.gc();
        }
        // Veritabanı bağlantı havuzu sağlık kontrolü
        await db.pool?.query?.('SELECT 1').catch(() => null);
    } catch {}
}, 60 * 1000).unref();

// Discord Gateway Bağlantı Güvenliği & Shard Olayları
client.on(Events.Error, (error) => {
    console.error('⚠️ [Discord Client Error]', error?.message || error);
});
client.on(Events.ShardError, (error, shardId) => {
    console.error(`⚠️ [Discord Shard #${shardId} Hatası]`, error?.message || error);
});
client.on(Events.ShardDisconnect, (event, shardId) => {
    console.warn(`🔌 [Discord Shard #${shardId} Bağlantısı Kesildi] Kod: ${event?.code}, Neden: ${event?.reason}`);
});
client.on(Events.ShardReconnecting, (shardId) => {
    console.log(`🔄 [Discord Shard #${shardId} Yeniden Bağlanıyor...]`);
});
client.on(Events.ShardResume, (shardId, replayedEvents) => {
    console.log(`✅ [Discord Shard #${shardId} Yeniden Devrede] (${replayedEvents} olay tekrarlandı)`);
});

async function botuBaslat() {
    try {
        await core.bootstrap(client);
        let basarili = false;
        let deneme = 0;
        const maxDeneme = 5;
        while (!basarili && deneme < maxDeneme) {
            deneme++;
            try {
                await tokenKasasi.botuGuvenleBaslat(client);
                basarili = true;
            } catch (err) {
                if (err.code === 'TokenInvalid') {
                    guvenliKilitle("Geçersiz veya değiştirilmiş bir token kullanıldı!");
                    return;
                }
                console.error(`[Bağlantı] Discord Gateway bağlantı denemesi ${deneme}/${maxDeneme} başarısız:`, err.message);
                if (deneme < maxDeneme) {
                    await new Promise(r => setTimeout(r, 2000));
                } else {
                    throw err;
                }
            }
        }
    } catch (error) {
        if (error.code === 'TokenInvalid') {
            guvenliKilitle("Geçersiz veya değiştirilmiş bir token kullanıldı!");
        } else {
            console.error('Bot başlangıç hatası (Süreç yeniden başlatılıyor):', error);
            process.exit(1);
        }
    }
}

// Token dosyada veya kasada hiç yoksa
if (!tokenKasasi.tokeniGetir()) {
    guvenliKilitle("DISCORD_TOKEN veya ELYSIA_MUHURLU_TOKEN bulunamadı!");
} else {
    botuBaslat();
}
