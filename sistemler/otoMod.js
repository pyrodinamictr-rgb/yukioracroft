const { AutoModerationRuleEventType, AutoModerationActionType, AutoModerationRuleTriggerType } = require('discord.js');
const db = require('./veritabani.js');
const { raporla } = require('./hataYoneticisi.js');

async function hataBildir(guild, error, islem) {
    await raporla(error, {
        client: guild.client,
        guildId: guild.id,
        komutEvent: `autoMod:${islem}`
    });
}

async function eskiKurallariSil(guild) {
    if (!guild?.members?.me?.permissions?.has('ManageGuild')) return;
    try {
        const kurallar = await guild.autoModerationRules.fetch().catch(() => null);
        if (!kurallar) return;
        const eskiKurallar = kurallar.filter(kural =>
            /^(?:\s*)(?:Elysia|Yukiora) Küfür Koruma/iu.test(kural.name));
        for (const kural of eskiKurallar.values()) {
            try {
                await kural.delete();
            } catch (error) {
                console.error(`[HATA - sistemler/otoMod.js:kural-sil:${kural.id}]`, error);
                await hataBildir(guild, error, `kural-sil:${kural.id}`);
            }
        }
    } catch (error) {
        console.warn('[UYARI - sistemler/otoMod.js:eskiKurallariSil]', error.message);
    }
}

async function kuralOlustur(guild, secenekler, islem) {
    try {
        await guild.autoModerationRules.create(secenekler);
    } catch (error) {
        console.error(`[HATA - sistemler/otoMod.js:${islem}]`, error);
        await hataBildir(guild, error, islem);
    }
}

async function autoModYonet(guild, aktif, kelimeler = [], muafKanallar = []) {
    if (!guild) return;

    try {
        await eskiKurallariSil(guild);
        if (!aktif || kelimeler.length === 0) return;

        const normalKelimeler = [];
        const regexKelimeler = [];
        for (const kelime of kelimeler) {
            if (kelime.startsWith('/') && kelime.endsWith('/')) {
                const regex = kelime.slice(1, -1);
                if (regex.length <= 260) regexKelimeler.push(regex);
            } else {
                normalKelimeler.push(kelime);
            }
        }

        for (let index = 0; index < Math.min(5, Math.ceil(normalKelimeler.length / 1000)); index++) {
            await kuralOlustur(guild, {
                name: ` Yukiora Küfür Koruma - Kelimeler P${index + 1}`,
                creatorId: guild.client.user.id,
                enabled: true,
                eventType: AutoModerationRuleEventType.MessageSend,
                triggerType: AutoModerationRuleTriggerType.Keyword,
                triggerMetadata: { keywordFilter: normalKelimeler.slice(index * 1000, (index + 1) * 1000) },
                exemptChannels: [...new Set(muafKanallar)].slice(0, 50),
                actions: [{
                    type: AutoModerationActionType.BlockMessage,
                    metadata: { customMessage: '[Engellendi] Bu mesaj sunucu kuralları gereği engellenmiştir.' }
                }]
            }, `kelime-kurali:${index + 1}`);
        }

        for (let index = 0; index < Math.min(5, Math.ceil(regexKelimeler.length / 10)); index++) {
            await kuralOlustur(guild, {
                name: `Yukiora Küfür Koruma - Regex P${index + 1}`,
                creatorId: guild.client.user.id,
                enabled: true,
                eventType: AutoModerationRuleEventType.MessageSend,
                triggerType: AutoModerationRuleTriggerType.Keyword,
                triggerMetadata: { regexPatterns: regexKelimeler.slice(index * 10, (index + 1) * 10) },
                exemptChannels: [...new Set(muafKanallar)].slice(0, 50),
                actions: [{
                    type: AutoModerationActionType.BlockMessage,
                    metadata: { customMessage: '[Engellendi] Bu mesaj sunucu kuralları gereği engellenmiştir.' }
                }]
            }, `regex-kurali:${index + 1}`);
        }
    } catch (error) {
        console.error('[HATA - sistemler/otoMod.js:yonetim]', error);
        await hataBildir(guild, error, 'yonetim');
    }
}

module.exports = { autoModYonet };
