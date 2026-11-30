'use strict';
const { EMOJILER } = require('../../sistemler/emojiler.js');

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const COOLDOWN_MS = 10 * 60 * 1000; // 10 dakika bekleme süresi
const danoneCooldownMap = new Map();

const DANONE_LISTESI = [
    {
        isim: '🍓 Danone Çilekli Yoğurt',
        aciklama: 'Kalsiyum ve D vitamini deposu, klasik efsane lezzet!',
        gorselUrl: 'https://i.imgur.com/tRTq79O.jpeg'
    },
    {
        isim: '✨ Danone Süprix (Stitch Oyuncak Hediyeli)',
        aciklama: 'Hem çilekli enfes tat hem de içinden çıkan sürpriz Stitch oyuncağı!',
        gorselUrl: 'https://i.imgur.com/W8eUILG.png'
    },
    {
        isim: '🦕 Danino Çilekli (Hüppppp!)',
        aciklama: "Kemikleri güçlendiren, büyüme çağına özel 6'lı lezzet paketi!",
        gorselUrl: 'https://i.imgur.com/lm900dU.jpeg'
    },
    {
        isim: '🕷️ Danone Mix (Spider-Man Çıtır Toplu)',
        aciklama: 'Kapağındaki çıtır çıtır çikolata toplarını dök ve karıştır!',
        gorselUrl: 'https://i.imgur.com/6wbekaJ.jpeg'
    },
    {
        isim: '🫐 Danone Orman Meyveli Yoğurt',
        aciklama: 'Trakya sütlerinden taptaze böğürtlen, çilek ve ahududu şöleni!',
        gorselUrl: 'https://i.imgur.com/mrNtSNh.jpeg'
    }
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('danonever')
        .setDescription('Bir arkadaşınıza lezzetli bir Danone ikram edin (10 dakika cooldown, 10 saniye sonra silinir).')
        .setDMPermission(false)
        .addUserOption(opt =>
            opt.setName('kisi')
                .setDescription('Danone vermek istediğiniz kişi')
                .setRequired(true)
        ),

    async execute(interaction) {
        const user = interaction.user;
        const kanal = interaction.message?.channel || interaction.channel;
        const simdi = Date.now();

        // 10 Dakikalık Cooldown Kontrolü
        const sonKullanim = danoneCooldownMap.get(user.id) || 0;
        if (simdi - sonKullanim < COOLDOWN_MS) {
            const kalanMs = COOLDOWN_MS - (simdi - sonKullanim);
            const kalanDakika = Math.floor(kalanMs / 60000);
            const kalanSaniye = Math.ceil((kalanMs % 60000) / 1000);
            const hedefTimestamp = Math.floor((sonKullanim + COOLDOWN_MS) / 1000);

            const uyariMetni = `${EMOJILER.yukleniyor || '⏳'} Daha yeni birine Danone ikram ettin! Tekrar Danone verebilmek için **${kalanDakika} dakika ${kalanSaniye} saniye** beklemelisin. (<t:${hedefTimestamp}:R>)`;
            let cdMsg = null;
            if (interaction.message && kanal?.send) {
                cdMsg = await kanal.send({ content: uyariMetni }).catch(() => null);
            } else {
                cdMsg = await interaction.reply({ content: uyariMetni, flags: 64 }).catch(() => null);
            }

            setTimeout(async () => {
                try {
                    if (cdMsg?.delete) await cdMsg.delete().catch(() => null);
                } catch {}
                try {
                    if (interaction.message?.delete) await interaction.message.delete().catch(() => null);
                } catch {}
            }, 5000).unref();
            return;
        }

        let hedef = interaction.options?.getUser?.('kisi');

        // Hedef kullanıcıyı belirle (Etiket, ID veya yanıtlanan mesaj)
        if (!hedef && interaction.message) {
            const firstMention = interaction.message.mentions?.users?.first();
            if (firstMention) {
                hedef = firstMention;
            } else if (interaction.args?.[0]) {
                const idMatch = interaction.args[0].match(/\d{17,20}/);
                if (idMatch) {
                    hedef = await interaction.client.users.fetch(idMatch[0]).catch(() => null);
                }
            } else if (interaction.message.reference?.messageId) {
                try {
                    const refMsg = await interaction.message.channel.messages.fetch(interaction.message.reference.messageId);
                    if (refMsg?.author) hedef = refMsg.author;
                } catch {}
            }
        }

        // Hedef belirtilmemişse uyarı mesajı ver ve sil
        if (!hedef) {
            const uyariMetni = `🥄 Kime Danone vermek istiyorsun? Lütfen birini etiketle!\n> **Örnek:** \`.danonever @kullanıcı\``;
            let uyariMsg = null;
            if (interaction.message && kanal?.send) {
                uyariMsg = await kanal.send({ content: uyariMetni }).catch(() => null);
            } else {
                uyariMsg = await interaction.reply({ content: uyariMetni, flags: 64 }).catch(() => null);
            }

            setTimeout(async () => {
                try {
                    if (uyariMsg?.delete) await uyariMsg.delete().catch(() => null);
                } catch {}
                try {
                    if (interaction.message?.delete) await interaction.message.delete().catch(() => null);
                } catch {}
            }, 5000).unref();
            return;
        }

        // Başarılı kullanımda cooldown'ı başlat
        danoneCooldownMap.set(user.id, simdi);

        // Rastgele 1 Danone seç
        const secilen = DANONE_LISTESI[Math.floor(Math.random() * DANONE_LISTESI.length)];

        const kendineMi = hedef.id === user.id;
        const aciklamaMetni = kendineMi
            ? `<@${user.id}> kendine kocaman bir Danone açtı ve kimseye vermeden afiyetle hüpletti! 🥄😋\n> *"${secilen.aciklama}"*`
            : `<@${user.id}>, <@${hedef.id}> kullanıcısına sürpriz bir Danone ikram etti! 🥄${EMOJILER.ozel || '✨'}\n> *"${secilen.aciklama}"*`;

        const embed = new EmbedBuilder()
            .setColor('#0099FF')
            .setTitle(secilen.isim)
            .setDescription(`${aciklamaMetni}\n\n*(${EMOJILER.sure || '⏱️'} Bu mesaj 10 saniye sonra otomatik olarak silinecektir)*`)
            .setImage(secilen.gorselUrl)
            .setFooter({ text: 'Yukiora Sosyal Eğlence • 10 Saniye Sonra Silinir • 10 Dk Bekleme' })
            .setTimestamp();

        const baslikContent = kendineMi
            ? `🥄 <@${user.id}> kendine Danone verdi!`
            : `🥄 <@${hedef.id}>, <@${user.id}> sana lezzetli bir Danone ikram etti!`;

        let sentMsg = null;

        // Komutun kullanıldığı kanala doğrudan gönder
        if (interaction.message && kanal?.send) {
            sentMsg = await kanal.send({
                content: baslikContent,
                embeds: [embed]
            }).catch(async (err) => {
                console.error('[Danonever kanal.send hatası]:', err?.message || err);
                return await interaction.reply({
                    content: baslikContent,
                    embeds: [embed]
                }).catch(() => null);
            });
        } else {
            sentMsg = await interaction.reply({
                content: baslikContent,
                embeds: [embed],
                fetchReply: true
            }).catch((err) => {
                console.error('[Danonever interaction.reply hatası]:', err?.message || err);
                return null;
            });
        }

        // Tam 10 saniye sonra hem bot mesajını hem kullanıcının komut mesajını sil
        setTimeout(async () => {
            try {
                if (sentMsg?.delete) {
                    await sentMsg.delete().catch(() => null);
                } else if (interaction.deleteReply) {
                    await interaction.deleteReply().catch(() => null);
                }
            } catch {}

            try {
                if (interaction.message?.delete) {
                    await interaction.message.delete().catch(() => null);
                }
            } catch {}
        }, 10000).unref();
    }
};
