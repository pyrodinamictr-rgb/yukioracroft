'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { SlashCommandBuilder, AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

const bekle = ms => new Promise(res => setTimeout(res, ms));

// Görseli bellekte (buffer) hazır tutarak disk I/O ve stream kilitlenmelerini engelliyoruz
let gifBuffer = null;
try {
    const gifYolu = path.resolve(__dirname, '../../assets/rickroll.gif');
    if (fs.existsSync(gifYolu)) {
        gifBuffer = fs.readFileSync(gifYolu);
    }
} catch (e) {
    console.warn('[patlat] Rickroll gif önbelleğe alınamadı:', e.message);
}

const FALLBACK_RICKROLL_URL = 'https://media.tenor.com/x8v1oNUOmg4AAAAd/rickroll-roll.gif';

// .patlat komutunu yalnızca bu kullanıcı kimlikleri kullanabilir
const PATLAT_YETKILI_IDLER = new Set([
    '852586151100678164',
    '1221156171038330978',
    '1210571711255412787',
    '495405727758942209'
]);

module.exports = {
    data: new SlashCommandBuilder()
        .setName('patlat')
        .setDescription('Sunucuyu patlatma / nuke simülasyonu başlatır (Troll).')
        .setDMPermission(false),

    async execute(interaction) {
        const yukleniyor = EMOJILER.yukleniyor || EMOJILER.kum_saati;
        const alarm = EMOJILER.alarm || EMOJILER.uyari;
        const bomba = EMOJILER.bomba || EMOJILER.ates;
        const dans = EMOJILER.dans || EMOJILER.parti || EMOJILER.ates;

        // 0. YETKİ KONTROLÜ: Yalnızca tanımlı kullanıcılar kullanabilir
        const kullaniciId = String(interaction.user?.id || interaction.author?.id || interaction.member?.id || '');
        if (!PATLAT_YETKILI_IDLER.has(kullaniciId)) {
            const redMesaji = `${EMOJILER.ret} Bu komutu kullanma yetkin yok!`;
            try {
                if (typeof interaction.reply === 'function') {
                    await interaction.reply({ content: redMesaji, ephemeral: true });
                } else if (interaction.channel?.send) {
                    await interaction.channel.send(redMesaji);
                }
            } catch (e) {
                console.error('[patlat] Yetki red mesajı gönderilemedi:', e.message);
            }
            return;
        }

        // 1. "Sunucu nuke işlemi başlıyor..." (5 saniyeden geriye sayım)
        const canliSunucu = Boolean(interaction.guild);
        const adimSuresi = canliSunucu ? 1000 : 250;
        const baslik = `> ${alarm} **Sunucu nuke işlemi başlıyor...**`;
        let countdownMsg = null;
        try {
            if (typeof interaction.reply === 'function') {
                countdownMsg = await interaction.reply({
                    content: `${baslik} ${yukleniyor}\n> ${bomba} **5...**`,
                    fetchReply: true
                });
            } else if (interaction.channel?.send) {
                countdownMsg = await interaction.channel.send(`${baslik} ${yukleniyor}\n> ${bomba} **5...**`);
            }
        } catch (e) {
            console.error('[patlat] Countdown send error:', e.message);
        }

        // 2. 4... 3... 2... 1... (her saniye mesaj düzenlenir)
        for (const sayi of [4, 3, 2, 1]) {
            await bekle(adimSuresi);
            try {
                const metin = `${baslik}\n> ${bomba} **${sayi}...**`;
                if (countdownMsg && typeof countdownMsg.edit === 'function') {
                    await countdownMsg.edit(metin).catch(() => null);
                } else if (typeof interaction.editReply === 'function') {
                    await interaction.editReply(metin).catch(() => null);
                }
            } catch (e) {
                console.error(`[patlat] Edit ${sayi} error:`, e.message);
            }
        }

        // 3. Rickroll GIF ile BOOOOOOM!
        await bekle(adimSuresi);

        const embed = new EmbedBuilder()
            .setColor('#FF007F')
            .setTitle(`${dans} NEVER GONNA GIVE YOU UP!`)
            .setDescription(
                `### ${dans} TEBRİKLER, FENA RICKROLL'ANDINIZ!\n\n` +
                `Sunucuya hiçbir şey olmadı! Ne kanallar silindi, ne roller patlatıldı...\n` +
                `Ama kabul et, o birkaç saniye boyunca kalbin küt küt attı değil mi?\n\n` +
                `*Never gonna give you up,*\n` +
                `*Never gonna let you down,*\n` +
                `*Never gonna run around and desert you!*`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const gonderi = { content: `${bomba} **BOOOOOOM!**`, embeds: [embed] };
        // Canlı VDS ortamında 435 KB multipart GIF yüklemesi Cloudflare soket kopmasına (UND_ERR_SOCKET)
        // ve 3-5 sn gecikmeye yol açtığı için doğrudan CDN URL kullanılır; birim testlerinde buffer korunur.
        if (!canliSunucu && gifBuffer) {
            embed.setImage('attachment://rickroll.gif');
            gonderi.files = [new AttachmentBuilder(gifBuffer, { name: 'rickroll.gif' })];
        } else {
            embed.setImage(FALLBACK_RICKROLL_URL);
        }

        try {
            if (interaction.channel?.send) {
                await interaction.channel.send(gonderi);
            } else if (typeof interaction.followUp === 'function') {
                await interaction.followUp(gonderi);
            }
        } catch (err) {
            console.error('[patlat] Boom send error, trying fallback:', err.message);
            embed.setImage(FALLBACK_RICKROLL_URL);
            delete gonderi.files;
            if (interaction.channel?.send) {
                await interaction.channel.send(gonderi).catch(() => null);
            } else if (typeof interaction.followUp === 'function') {
                await interaction.followUp(gonderi).catch(() => null);
            }
        }

        // Geri sayım mesajını temizle (Artık asıl rickroll mesajı ekranda)
        const hedefMesaj = countdownMsg || interaction.yanitMesaji;
        if (hedefMesaj && typeof hedefMesaj.delete === 'function') {
            if (canliSunucu) {
                void hedefMesaj.delete().catch(() => null);
            } else {
                await hedefMesaj.delete().catch(() => null);
            }
        }
    }
};
