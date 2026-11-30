const { ChannelType, EmbedBuilder } = require('discord.js');

let botClient = null;
const kanalSozleri = new Map();
const RAPORLANDI = Symbol('elysiaHataRaporlandi');

function yapilandir(client) {
    botClient = client;
}

function hataMetni(error) {
    if (error instanceof Error) return error.stack || error.message;
    if (typeof error === 'string') return error;
    try {
        return JSON.stringify(error, null, 2);
    } catch {
        return String(error);
    }
}

function kanalAdi(guildId) {
    const temizId = String(guildId || 'genel').replace(/[^0-9a-z-]/gi, '').slice(0, 80) || 'genel';
    return `hata-${temizId}`;
}

async function hataKanaliniGetir(sunucu, guildId) {
    const ad = kanalAdi(guildId);
    const mevcut = sunucu.channels?.cache?.find(
        kanal => kanal.type === ChannelType.GuildText && kanal.name === ad
    );
    if (mevcut) return mevcut;

    const anahtar = `${sunucu.id}:${ad}`;
    if (!kanalSozleri.has(anahtar)) {
        kanalSozleri.set(anahtar, sunucu.channels.create({
            name: ad,
            type: ChannelType.GuildText,
            reason: `Yukiora hata kayıt kanalı (${guildId || 'genel'})`
        }).finally(() => kanalSozleri.delete(anahtar)));
    }
    return kanalSozleri.get(anahtar);
}

async function raporla(error, baglam = {}) {
    const code = Number(error?.code || error?.rawError?.code);
    if (code === 10062 || code === 40060) {
        return false;
    }
    if (error && typeof error === 'object') {
        if (error[RAPORLANDI]) return false;
        try {
            Object.defineProperty(error, RAPORLANDI, { value: true });
        } catch {}
    }
    const metin = hataMetni(error);
    const olayAdi = String(baglam.komutEvent || baglam.ad || 'Bilinmeyen işlem').slice(0, 256);
    const guildId = baglam.guildId ? String(baglam.guildId) : 'Bilinmiyor';
    const userId = baglam.userId ? String(baglam.userId) : 'Bilinmiyor';
    console.error(`[Hata] ${olayAdi} | Sunucu: ${guildId} | Kullanıcı: ${userId}`, error);

    try {
        const client = baglam.client || botClient;
        if (!client?.isReady?.()) return false;

        let kanal = null;
        const logKanalId = process.env.HATA_LOG_KANAL_ID?.trim();
        if (logKanalId) {
            kanal = client.channels?.cache?.get(logKanalId)
                || await client.channels?.fetch?.(logKanalId).catch(() => null);
        }

        if (!kanal) {
            const supportServerId = process.env.SUPPORT_SERVER_ID?.trim();
            if (supportServerId) {
                const destekSunucusu = client.guilds?.cache?.get(supportServerId)
                    || await client.guilds?.fetch?.(supportServerId).catch(() => null);
                if (destekSunucusu) {
                    kanal = await hataKanaliniGetir(destekSunucusu, guildId === 'Bilinmiyor' ? null : guildId).catch(() => null);
                }
            }
        }

        if (!kanal || typeof kanal.send !== 'function') return false;
        const embed = new EmbedBuilder()
            .setColor('#ed4245')
            .setTitle('Yukiora Hata Raporu')
            .addFields(
                { name: 'Hata Zamanı', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false },
                { name: 'Sunucu ID', value: `\`${guildId}\``, inline: true },
                { name: 'Tetikleyen Kullanıcı ID', value: `\`${userId}\``, inline: true },
                { name: 'Komut / Event', value: `\`${olayAdi}\``, inline: false }
            )
            .setDescription(`\`\`\`js\n${metin.slice(0, 3900)}\n\`\`\``)
            .setTimestamp();
        await kanal.send({ embeds: [embed] });
        return true;
    } catch (raporHatasi) {
        console.error('[Hata Yöneticisi] Destek sunucusuna rapor gönderilemedi:', raporHatasi);
        return false;
    }
}

module.exports = { yapilandir, raporla };
