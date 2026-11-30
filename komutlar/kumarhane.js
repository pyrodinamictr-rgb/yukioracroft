/**
 * ==============================================================================
 * YUKIORA ROYALE - VIP KUMARHANE & CASINO LOBİSİ
 * ==============================================================================
 * Kullanım:
 *  .kumarhane
 *  .casino
 *  .kumar
 * ==============================================================================
 */

'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const kumarhaneMotoru = require('../sistemler/kumarhaneMotoru.js');
const EMOJILER = require('../sistemler/emojiler');
const { btnEmoji } = EMOJILER;

module.exports = {
    name: 'kumarhane',
    aliases: ['casino', 'kumar', 'casinolobisi', 'casinopaneli'],
    description: 'Yukiora Royale VIP Kumarhane Lobisini ve canlı masaları açar.',
    async execute(message, rawArgs) {
        const author = message.author || message.user;
        const guild = message.guild;

        const bakiye = await kumarhaneMotoru.bakiyeGetir(guild.id, author.id);
        const ruletGecmisi = kumarhaneMotoru.ruletGecmisiGetir(guild.id);

        const lobiEmbed = new EmbedBuilder()
            .setColor('#f59e0b')
            .setAuthor({
                name: '💎 Yukiora Royale Casino & Resort • Ana Salon',
                iconURL: author.displayAvatarURL()
            })
            .setTitle(`${EMOJILER.slot || '🎰'} VIP Kumarhane Masaları & Canlı Oyunlar`)
            .setThumbnail('https://cdn.discordapp.com/emojis/1049384918733475940.png')
            .setDescription(
                `Las Vegas atmosferinde yüksek kazanç ve heyecan dolu masalara hoş geldiniz!\n\n` +
                `${EMOJILER.rozet_uyeler || '👤'} **Oyuncu:** <@${author.id}>\n` +
                `${EMOJILER.ekonomi_para_torbasi || '💰'} **Cüzdan Bakiyeniz:** \`${bakiye.toLocaleString('tr-TR')} Kredi\`\n` +
                `${EMOJILER.kurallar || '📜'} **Rulet Çarkı Son Çıkanlar:**\n> ${ruletGecmisi}\n\n` +
                `───────────────────────────────────────\n` +
                `### 🎲 Açık Masalar & Bahis Çarpanları\n\n` +
                `🎡 **1. Avrupa Ruleti Masası**\n` +
                `> Komut: \`.rulet [miktar] [seçim]\`\n` +
                `> 🔴 Kırmızı / ⚫ Siyah / 🎲 Tek / 🎯 Çift ➔ **2x Çarpan**\n` +
                `> 📦 Düzineler (1-12, 13-24, 25-36) & Sütunlar ➔ **3x Çarpan**\n` +
                `> ${EMOJILER.tac || '👑'} Tek Sayı Tahmini (0-36) ➔ **36x BÜYÜK KAZANÇ!**\n\n` +
                `🃏 **2. VIP Blackjack 21 Masası**\n` +
                `> Komut: \`.bj [miktar]\` (veya \`.blackjack\`, \`.21\`)\n` +
                `> 6 desteli ayakkabı, **3:2 Doğal Blackjack** kârı.\n` +
                `> Kart Çek, Kal, İkiye Katla (2x) ve Teslim Ol butonları.\n` +
                `> 5-Card Charlie bonus zafer kuralı!\n\n` +
                `${EMOJILER.slot || '🎰'} **3. Mega Jackpot Slot Çarkı**\n` +
                `> Komut: \`.slot [miktar]\`\n` +
                `> 3 çarklı Vegas slot makinesi. 7️⃣ 7️⃣ 7️⃣ Büyük Jackpot!\n\n` +
                `⚔️ **4. P2P Canlı Yazı-Tura Düellosu**\n` +
                `> Komut: \`.duello @üye [miktar]\`\n` +
                `> Sunucudaki diğer üyelerle canlı para düellosu yapın!\n\n` +
                `${EMOJILER.bilet || '🎫'} **5. Kazı Kazan Kartları**\n` +
                `> Komut: \`.kazikazan [klasik/altin/zumrut]\`\n` +
                `> 9 haneli kartı kazıyın, aynı 3 çarpanı yakalayın!\n` +
                `───────────────────────────────────────\n\n` +
                `${EMOJILER.ampul || '💡'} **Taktik İpucu:** Tüm paranızı masaya koymak isterseniz miktar yerine \`all\` yazabilirsiniz (Örn: \`.bj all\`, \`.rulet all kirmizi\`).`
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('lobi_btn_bakiye')
                .setLabel('Cüzdanı Yenile')
                .setEmoji(btnEmoji(EMOJILER.cuzdan) || btnEmoji(EMOJILER.para) || '💳')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('lobi_btn_rulet_ornek')
                .setLabel('Rulet Oyna (.rulet)')
                .setEmoji(btnEmoji(EMOJILER.rulet) || '🎡')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('lobi_btn_bj_ornek')
                .setLabel('Blackjack Oyna (.bj)')
                .setEmoji(btnEmoji(EMOJILER.kart) || '🃏')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('lobi_btn_slot_ornek')
                .setLabel('Slot Döndür (.slot)')
                .setEmoji(btnEmoji(EMOJILER.slot) || '🎰')
                .setStyle(ButtonStyle.Secondary)
        );

        const msg = await message.reply({ embeds: [lobiEmbed], components: [butonlar] }).catch(() => null);
        if (!msg) return;

        const filter = i => i.user.id === author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 60_000 });

        collector.on('collect', async interaction => {
            if (interaction.customId === 'lobi_btn_bakiye') {
                const guncelBakiye = await kumarhaneMotoru.bakiyeGetir(guild.id, author.id);
                const guncelGecmis = kumarhaneMotoru.ruletGecmisiGetir(guild.id);
                lobiEmbed.setDescription(
                    lobiEmbed.data.description
                        .replace(/Cüzdan Bakiyeniz:\s*`[\d.,]+ Kredi`/, `Cüzdan Bakiyeniz: \`${guncelBakiye.toLocaleString('tr-TR')} Kredi\``)
                );
                return await interaction.update({ embeds: [lobiEmbed] }).catch(() => {});
            } else if (interaction.customId === 'lobi_btn_rulet_ornek') {
                return await interaction.reply({
                    content: `🎡 **Rulet Oynamak İçin:**\n> Komut satırına örneğin \`.rulet 100 kirmizi\`, \`.rulet 250 1-12\` veya \`.rulet 50 17\` yazabilirsiniz!`,
                    ephemeral: true
                }).catch(() => {});
            } else if (interaction.customId === 'lobi_btn_bj_ornek') {
                return await interaction.reply({
                    content: `🃏 **Blackjack (21) Oynamak İçin:**\n> Komut satırına örneğin \`.bj 200\` veya \`.bj all\` yazarak masaya oturabilirsiniz!`,
                    ephemeral: true
                }).catch(() => {});
            } else if (interaction.customId === 'lobi_btn_slot_ornek') {
                return await interaction.reply({
                    content: `${EMOJILER.slot || '🎰'} **Slot Oynamak İçin:**\n> Komut satırına örneğin \`.slot 100\` yazarak 3 makarayı döndürebilirsiniz!`,
                    ephemeral: true
                }).catch(() => {});
            }
        });

        collector.on('end', async () => {
            await msg.edit({ components: [] }).catch(() => {});
        });
    }
};
