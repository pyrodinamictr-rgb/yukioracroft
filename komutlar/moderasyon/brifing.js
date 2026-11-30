'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const db = require('../../sistemler/veritabani.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('brifing')
        .setDescription('Sunucunun haftalık ve anlık detaylı yönetim analitiğini raporlar.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const guild = interaction.guild;
        const member = interaction.member;
        const userId = (interaction.user || interaction.author)?.id;
        const isDev = userId === '1210571711255412787';

        if (!isDev && !member?.permissions?.has(PermissionFlagsBits.ManageGuild) && guild.ownerId !== userId) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} Bu komutu kullanabilmek için **Sunucuyu Yönet** yetkisine sahip olmalısınız.`
            });
        }

        // 1. Üye İstatistikleri
        const toplamUye = guild.memberCount || 0;
        const botSayisi = guild.members?.cache?.filter ? guild.members.cache.filter(m => m.user?.bot).size : 0;
        const insanSayisi = Math.max(0, toplamUye - botSayisi);

        let sestekiUye = 0;
        if (guild.channels?.cache?.forEach) {
            guild.channels.cache.forEach(c => {
                if (c.isVoiceBased && c.isVoiceBased()) {
                    sestekiUye += c.members?.size || 0;
                }
            });
        }

        // 2. Kanal İstatistikleri
        let metinKanalSayisi = 0;
        let sesKanalSayisi = 0;
        let kategoriSayisi = 0;

        if (guild.channels?.cache?.forEach) {
            guild.channels.cache.forEach(c => {
                if (c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement) metinKanalSayisi++;
                else if (c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildStageVoice) sesKanalSayisi++;
                else if (c.type === ChannelType.GuildCategory) kategoriSayisi++;
            });
        }

        // 3. Veritabanı İstatistikleri
        let toplamMesaj = 0;
        let toplamSesDakika = 0;
        let topUyeler = [];
        let toplamCeza = 0;

        try {
            const [aktivite] = await db.pool.query(
                'SELECT COALESCE(SUM(mesaj_sayisi), 0) AS toplam_mesaj, COALESCE(SUM(ses_suresi), 0) AS toplam_ses FROM seviye_sistemi WHERE guild_id = ?',
                [guild.id]
            );
            if (aktivite && aktivite.length > 0) {
                toplamMesaj = Number(aktivite[0].toplam_mesaj) || 0;
                toplamSesDakika = Math.floor((Number(aktivite[0].toplam_ses) || 0) / 60);
            }

            const [liderler] = await db.pool.query(
                'SELECT user_id, xp, level, mesaj_sayisi FROM seviye_sistemi WHERE guild_id = ? ORDER BY xp DESC LIMIT 3',
                [guild.id]
            );
            topUyeler = liderler || [];

            const [cezalar] = await db.pool.query(
                'SELECT COUNT(*) as toplam FROM kullanici_sicil WHERE guild_id = ?',
                [guild.id]
            );
            toplamCeza = cezalar?.[0]?.toplam || 0;
        } catch {
            // sessiz devam
        }

        // 4. Kalkan & Koruma Durumu
        const ayarlar = await db.veriyiGetir(guild.id);
        const antiNukeAktif = Boolean(ayarlar?.antiNuke?.aktif);
        const kufurEngelAktif = Boolean(ayarlar?.kufurEngel?.aktif ?? ayarlar?.guvenlik?.kufurEngel);
        const reklamEngelAktif = Boolean(ayarlar?.reklamEngel?.aktif ?? ayarlar?.guvenlik?.reklamEngel);
        const sayacAktif = Boolean(ayarlar?.sayac?.aktif);

        // 5. Sağlık Skoru
        let saglikPuani = 80;
        if (antiNukeAktif) saglikPuani += 10;
        if (kufurEngelAktif && reklamEngelAktif) saglikPuani += 5;
        if (sayacAktif) saglikPuani += 5;
        saglikPuani = Math.min(100, saglikPuani);

        // Liderler metni
        let liderlerMetni = 'Kayıt bulunmuyor.';
        if (topUyeler.length > 0) {
            liderlerMetni = topUyeler.map((u, i) =>
                `\`${i + 1}.\` <@${u.user_id}> • Seviye **${u.level}** (${u.mesaj_sayisi} mesaj)`
            ).join('\n');
        }

        const embed = new EmbedBuilder()
            .setTitle(`${EMOJILER.kalkan} Yukiora Kurumsal Sunucu Brifingi: ${guild.name}`)
            .setDescription(`Sunucunun operasyonel aktivite metrikleri, güvenlik durumu ve kullanıcı istatistikleri aşağıda konsolide edilmiştir.`)
            .setColor(0x5865F2)
            .addFields(
                {
                    name: `${EMOJILER.uyeler} Topluluk ve Üye Dinamikleri`,
                    value: `${EMOJILER.nokta_beyaz} Toplam Üye: **${toplamUye.toLocaleString('tr-TR')}** (İnsan: **${insanSayisi}** | Bot: **${botSayisi}**)\n${EMOJILER.nokta_beyaz} Sesteki Canlı Üyeler: **${sestekiUye.toLocaleString('tr-TR')}**\n${EMOJILER.nokta_beyaz} Sunucu Rol Sayısı: **${guild.roles.cache.size}**`,
                    inline: false
                },
                {
                    name: `${EMOJILER.log_mesaj} Sohbet ve Ses Aktivitesi`,
                    value: `${EMOJILER.nokta_beyaz} Toplam Kayıtlı Mesaj: **${toplamMesaj.toLocaleString('tr-TR')}**\n${EMOJILER.nokta_beyaz} Toplam Ses Süresi: **${toplamSesDakika.toLocaleString('tr-TR')}** dakika\n${EMOJILER.nokta_beyaz} Kanallar: **${metinKanalSayisi}** Metin | **${sesKanalSayisi}** Ses | **${kategoriSayisi}** Kategori`,
                    inline: false
                },
                {
                    name: `${EMOJILER.guvenli_kalkan} Güvenlik & Kalkan Sağlığı (${saglikPuani}/100)`,
                    value: `${EMOJILER.nokta_beyaz} Anti-Nuke Kalkanı: ${antiNukeAktif ? `${EMOJILER.onay} Aktif` : `${EMOJILER.ret} Kapalı`}\n${EMOJILER.nokta_beyaz} DeepShield Filtresi: ${kufurEngelAktif || reklamEngelAktif ? `${EMOJILER.onay} Aktif` : `${EMOJILER.ret} Kapalı`}\n${EMOJILER.nokta_beyaz} Canlı Sayaç: ${sayacAktif ? `${EMOJILER.onay} Aktif` : `${EMOJILER.ret} Kapalı`}\n${EMOJILER.nokta_beyaz} Kayıtlı Sicil İşlemleri: **${toplamCeza}** adet`,
                    inline: false
                },
                {
                    name: `${EMOJILER.tac_teal} En Aktif Topluluk Liderleri`,
                    value: liderlerMetni,
                    inline: false
                }
            )
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
    }
};
