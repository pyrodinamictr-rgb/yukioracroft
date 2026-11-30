'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMOJILER, emojiService } = require('./emojiler.js');
const { getGif } = require('./visualMediaEngine.js');

// Her sosyal komut için kendine özgü renk paleti, emoji ve akıcı Türkçe şablon varyasyonları
const SOSYAL_STILLER = {
    kiss: { renk: '#F472B6', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı üyeye tatlı bir öpücük kondurdu!`, (u, h) => `<@${u.id}> yumuşak bir dokunuşla <@${h.id}>'i öptü!`] },
    hug: { renk: '#A78BFA', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı üyeye sımsıcak sarıldı!`, (u, h) => `<@${u.id}> tüm samimiyetiyle <@${h.id}>'i kucakladı!`] },
    cuddle: { renk: '#C084FC', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}>'in yanına huzurla sokuldu.`, (u, h) => `<@${u.id}> ve <@${h.id}> sıcacık bir köşede keyifle dinleniyor.`] },
    pat: { renk: '#38BDF8', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı üyenin başını sevgiyle okşadı!`, (u, h) => `<@${u.id}> nazikçe <@${h.id}>'in saçlarını karıştırdı.`] },
    slap: { renk: '#EF4444', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı üyeye şakacı bir tokat yapıştırdı!`, (u, h) => `<@${u.id}> hızlı bir refleksle <@${h.id}>'e tokat attı!`] },
    punch: { renk: '#F97316', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}>'e efsanevi bir anime yumruğu savurdu!`, (u, h) => `<@${u.id}>'den <@${h.id}>'e seri bir anime kombosu geldi!`] },
    kill: { renk: '#DC2626', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı kullanıcıyı kurgusal bir anime sahnesiyle nakavt etti!`, (u, h) => `<@${u.id}> efsanevi bir final hamlesiyle <@${h.id}>'i oyundan düşürdü!`] },
    bite: { renk: '#FB7185', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> adlı üyeyi şakacı şekilde hafifçe ısırdı!`, (u, h) => `<@${u.id}> birden yaklaşıp <@${h.id}>'in kolunu minikçe ısırdı!`] },
    dance: { renk: '#E879F9', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> ile birlikte müziğin ritmine kapılıp dans ediyor!`] },
    cry: { renk: '#60A5FA', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> karşısında duygulanıp gözyaşlarına boğuldu...`] },
    laugh: { renk: '#FBBF24', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> ile birlikte kahkahalara boğuldu!`] },
    sleep: { renk: '#818CF8', sablonlar: [(u, h) => `<@${u.id}> ve <@${h.id}> huzurlu bir uykuya daldı...`] },
    coffee: { renk: '#D97706', sablonlar: [(u, h) => `<@${u.id}>, <@${h.id}> için taze demlenmiş bir kahve ikram etti!`] }
};

function rastgeleSablonSec(dizi) {
    return dizi[Math.floor(Math.random() * dizi.length)];
}

// Oturum içi hafif sosyal etkileşim sayacı (RAM sızıntısını önlemek için sınırlı harita)
const oturumIstatistik = new Map();

function sayacArtir(guildId, userId, actionName) {
    const key = `${guildId || 'dm'}:${userId}:${actionName}`;
    if (oturumIstatistik.size > 5000) oturumIstatistik.clear();
    const cur = (oturumIstatistik.get(key) || 0) + 1;
    oturumIstatistik.set(key, cur);
    return cur;
}

function guvenliButonEmoji(btn, semKey, fallbackUnicode) {
    const e = emojiService.getButtonEmoji(semKey);
    if (e && (e.id || e.name)) {
        btn.setEmoji(e);
    } else if (fallbackUnicode) {
        btn.setEmoji(fallbackUnicode);
    }
    return btn;
}

/**
 * Mesaj veya etkileşim bağlamından hedef kullanıcıyı çözer.
 */
function hedefKullaniciCoz(ctx) {
    return (
        ctx?.options?.getUser?.('kisi') ||
        ctx?.message?.mentions?.users?.first?.() ||
        null
    );
}

function butonSatiriOlustur(config, user, hedef) {
    const row = new ActionRowBuilder();
    const gifCat = config.gifKategori || 'hug';

    if (hedef && hedef.id && hedef.id !== user.id) {
        const bReply = new ButtonBuilder()
            .setCustomId(`sosyal_karsilik:${config.name}:${gifCat}:${user.id}:${hedef.id}`)
            .setLabel('Karşılık Ver')
            .setStyle(ButtonStyle.Primary);
        guvenliButonEmoji(bReply, `social.${gifCat}`, '✨');
        row.addComponents(bReply);
    }

    const bRefresh = new ButtonBuilder()
        .setCustomId(`sosyal_gif_yenile:${config.name}:${gifCat}:${user.id}`)
        .setLabel('GIF Değiştir')
        .setStyle(ButtonStyle.Secondary);
    guvenliButonEmoji(bRefresh, 'ui.refresh', '🔄');
    row.addComponents(bRefresh);

    const bStats = new ButtonBuilder()
        .setCustomId(`sosyal_istatistik:${config.name}:${gifCat}:${user.id}`)
        .setLabel('İstatistikler')
        .setStyle(ButtonStyle.Secondary);
    guvenliButonEmoji(bStats, 'ui.chart', '📊');
    row.addComponents(bStats);

    return row;
}

/**
 * Etkileşim (mention) gerektiren veya solo kullanılabilen sosyal komut çalıştırıcısı.
 */
async function sosyalEtkilesimCalistir(ctx, config) {
    const user = ctx.user || ctx.author;
    const prefix = ctx.usedPrefix || '.';
    const hedef = hedefKullaniciCoz(ctx);

    if (config.hedefZorunlu && !hedef) {
        return await ctx.reply({
            content: `${EMOJILER.ret || '❌'} Lütfen hedef bir kullanıcı etiketleyin!\n> **Örnek:** \`${prefix}${config.name} @kullanıcı\``
        });
    }

    if (hedef && config.kendineEngel && hedef.id === user.id) {
        return await ctx.reply({
            content: config.kendineMesaj || `${EMOJILER.ret || '❌'} Bunu kendine uygulayamazsın, başka birini etiketle!`
        });
    }

    const gif = await getGif(config.gifKategori);
    sayacArtir(ctx.guild?.id, user.id, config.name);

    const stil = SOSYAL_STILLER[config.gifKategori] || {};
    const reactEmoji = emojiService.getEmojiMention(`social.${config.gifKategori}`) || EMOJILER.kalp || '';
    const sablonHavuzu = (hedef && stil.sablonlar) ? [config.metinHedefli, ...stil.sablonlar].filter(Boolean) : null;
    const aciklamaBase = hedef
        ? (sablonHavuzu ? rastgeleSablonSec(sablonHavuzu)(user, hedef) : config.metinHedefli(user, hedef))
        : (config.metinSolo ? config.metinSolo(user) : config.metinHedefli(user, user));
    const aciklama = reactEmoji ? `${reactEmoji} ${aciklamaBase}` : aciklamaBase;

    const embed = new EmbedBuilder()
        .setColor(stil.renk || config.renk || '#8B5CF6')
        .setTitle(`${reactEmoji ? `${reactEmoji} ` : ''}${config.baslik.replace(/^[\p{Extended_Pictographic}\uFE0F]+\s*/u, '')}`)
        .setDescription(aciklama)
        .setImage(gif)
        .setFooter({ text: 'Yukiora Sosyal Deneyim' })
        .setTimestamp();

    const row = butonSatiriOlustur(config, user, hedef);
    const icerik = hedef && config.pingMesaj ? config.pingMesaj(user, hedef) : undefined;
    return await ctx.reply({
        ...(icerik ? { content: icerik } : {}),
        embeds: [embed],
        components: [row]
    });
}

async function etkilesimiIsle(interaction) {
    if (!interaction.isButton() || !interaction.customId.startsWith('sosyal_')) return false;
    const parts = interaction.customId.split(':');
    const action = parts[0];
    const cmdName = parts[1] || 'sosyal';
    const gifCat = parts[2] || 'hug';
    const senderId = parts[3];
    const targetId = parts[4];

    if (action === 'sosyal_karsilik') {
        if (targetId && interaction.user.id !== targetId) {
            return await interaction.reply({
                content: `${EMOJILER.ret || '❌'} Bu karşılık verme butonunu yalnızca etiketlenen üye kullanabilir.`,
                flags: 64
            });
        }
        const gif = await getGif(gifCat);
        const reactEmoji = emojiService.getEmojiMention(`social.${gifCat}`) || EMOJILER.kalp || '';
        const sayi = sayacArtir(interaction.guildId, interaction.user.id, cmdName);
        const embed = new EmbedBuilder()
            .setColor('#8B5CF6')
            .setTitle(`${cmdName.toUpperCase()} — KARŞILIK VERİLDİ`)
            .setDescription(`${reactEmoji} <@${interaction.user.id}>, <@${senderId}> kullanıcısına anında karşılık verdi! (Toplam oturum etkileşimi: **${sayi}**)`)
            .setImage(gif)
            .setFooter({ text: 'Yukiora Sosyal Etkileşim' })
            .setTimestamp();
        return await interaction.reply({ embeds: [embed] });
    }

    if (action === 'sosyal_gif_yenile') {
        if (senderId && interaction.user.id !== senderId) {
            return await interaction.reply({
                content: `${EMOJILER.ret || '❌'} GIF yenileme butonunu komutu başlatan üye kullanabilir.`,
                flags: 64
            });
        }
        const yeniGif = await getGif(gifCat);
        const oldEmbed = interaction.message?.embeds?.[0];
        if (!oldEmbed) return await interaction.deferUpdate();
        const updated = EmbedBuilder.from(oldEmbed).setImage(yeniGif).setTimestamp();
        return await interaction.update({ embeds: [updated] });
    }

    if (action === 'sosyal_istatistik') {
        const benSayi = oturumIstatistik.get(`${interaction.guildId || 'dm'}:${interaction.user.id}:${cmdName}`) || 0;
        const gonderenSayi = senderId ? (oturumIstatistik.get(`${interaction.guildId || 'dm'}:${senderId}:${cmdName}`) || 0) : 0;
        const chartEmoji = emojiService.getEmojiMention('ui.chart') || EMOJILER.grafik || '📊';
        return await interaction.reply({
            content: `${chartEmoji} **\`.${cmdName}\` Etkileşim İstatistikleri**\n> • Senin bu oturumdaki kullanımın: **${benSayi}**\n> • Komutu başlatan üyenin oturum kullanımı: **${gonderenSayi}**`,
            flags: 64
        });
    }

    return false;
}

module.exports = {
    hedefKullaniciCoz,
    sosyalEtkilesimCalistir,
    butonSatiriOlustur,
    etkilesimiIsle
};
