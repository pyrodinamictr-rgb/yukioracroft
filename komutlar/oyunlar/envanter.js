'use strict';

const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../../sistemler/emojiler.js');
const { BALIK_HAVUZU, balikFiyatHesapla } = require('./balik.js');
const { MADEN_HAVUZU, madenFiyatHesapla } = require('./maden.js');
const marketEkipman = require('../../sistemler/marketEkipmanMotoru.js');
const sansMotoru = require('../../sistemler/sansMotoru.js');

function ilerlemeCubuguUret(mevcut, max, uzunluk = 10) {
    const oran = Math.min(1, Math.max(0, mevcut / (max || 1)));
    const dolu = Math.round(oran * uzunluk);
    const bos = uzunluk - dolu;
    return `[${'█'.repeat(dolu)}${'░'.repeat(bos)}] %${Math.round(oran * 100)}`;
}

module.exports = {
    aliases: ['inventory', 'inv', 'canta', 'çanta', 'depo', 'bag'],
    category: 'ekonomi',
    usage: 'envanter [@üye]',
    data: new SlashCommandBuilder()
        .setName('envanter')
        .setDescription('Çantanızdaki madenleri, balıkları ve eşyaları görüntüler.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Envanterine bakılacak kullanıcı (Varsayılan: Siz)')
                .setRequired(false)
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const hedef = interaction.options?.getUser?.('kullanici')
            || (interaction.options?.getUser ? interaction.options.getUser('kisi') : null)
            || interaction.user;

        const guildId = interaction.guild.id;
        const userId = hedef.id;

        const [
            [ekonomiSatirlar],
            [envanterSatirlar],
            kullaniciSansi
        ] = await Promise.all([
            db.pool.query('SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, userId]),
            db.pool.query('SELECT * FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND miktar > 0 ORDER BY id DESC', [guildId, userId]),
            sansMotoru.kullaniciSansiGetir(guildId, userId)
        ]);

        const ekonomi = ekonomiSatirlar?.[0] || { bakiye: 0, envanter_limiti: 15 };
        const kapasite = ekonomi.envanter_limiti || 15;
        const kayitlar = envanterSatirlar || [];

        let toplamAdet = 0;
        let tahminiToplamDeger = 0;

        const aletler = [];
        const madenler = [];
        const baliklar = [];
        const diger = [];

        for (const k of kayitlar) {
            const miktar = Number(k.miktar) || 1;
            toplamAdet += miktar;

            const esyaId = String(k.esya_id || '');
            const motorTipi = String(k.motor_tipi || '');
            let ayarlar = {};
            try {
                ayarlar = typeof k.ayarlar === 'string' ? JSON.parse(k.ayarlar || '{}') : (k.ayarlar || {});
            } catch {}

            if (['kazma', 'olta', 'soygun_araci'].includes(motorTipi)) {
                const tanim = marketEkipman.MARKET_KATALOGU[esyaId];
                const kullanim = Number(ayarlar.kullanim ?? tanim?.kullanim ?? 0);
                const maxKullanim = Number(ayarlar.maxKullanim ?? tanim?.kullanim ?? kullanim);
                aletler.push({
                    isim: k.isim || tanim?.isim || esyaId,
                    emoji: tanim?.emoji || (motorTipi === 'kazma' ? EMOJILER.kazma : motorTipi === 'olta' ? EMOJILER.olta : EMOJILER.kalkan),
                    miktar,
                    kullanim,
                    maxKullanim,
                    tanim
                });
            } else if (motorTipi === 'maden' || esyaId.startsWith('maden_')) {
                const havuz = MADEN_HAVUZU.find(m => m.id === esyaId);
                const isim = havuz?.isim || k.isim || 'Bilinmeyen Maden';
                const emoji = havuz?.emoji || EMOJILER.elmas;
                const nadirlik = havuz?.nadirlik || ayarlar.nadirlik || 'Yaygın';
                const birimFiyat = madenFiyatHesapla(esyaId, ayarlar);
                const toplamDeger = birimFiyat * miktar;
                tahminiToplamDeger += toplamDeger;

                madenler.push({
                    isim,
                    emoji,
                    nadirlik,
                    miktar,
                    birimFiyat,
                    toplamDeger
                });
            } else if (motorTipi === 'balik' || esyaId.startsWith('balik_')) {
                const havuz = BALIK_HAVUZU.find(b => b.id === esyaId);
                const isim = havuz?.isim || k.isim || 'Bilinmeyen Balık';
                const emoji = havuz?.emoji || EMOJILER.balik;
                const nadirlik = havuz?.nadirlik || ayarlar.nadirlik || 'Yaygın';
                const birimFiyat = balikFiyatHesapla(esyaId, ayarlar);
                const toplamDeger = birimFiyat * miktar;
                tahminiToplamDeger += toplamDeger;

                baliklar.push({
                    isim,
                    emoji,
                    nadirlik,
                    miktar,
                    birimFiyat,
                    toplamDeger
                });
            } else {
                diger.push({
                    isim: k.isim || esyaId,
                    miktar,
                    emoji: EMOJILER.paket_kutu || EMOJILER.kalkan
                });
            }
        }

        const bar = ilerlemeCubuguUret(toplamAdet, kapasite);

        const embed = new EmbedBuilder()
            .setColor(toplamAdet >= kapasite ? '#e74c3c' : '#3498db')
            .setAuthor({
                name: `${hedef.displayName || hedef.username} • Envanter & Çanta`,
                iconURL: hedef.displayAvatarURL({ dynamic: true })
            })
            .setDescription([
                `### ${EMOJILER.para_torbasi} Çanta Durumu ve Kapasite`,
                `> **Doluluk:** \`${toplamAdet} / ${kapasite}\` Eşya`,
                `> **İlerleme:** \`${bar}\``,
                `> **Tahmini Satış Değeri:** \`${tahminiToplamDeger.toLocaleString('tr-TR')} USDT\``,
                `> **Cüzdan Bakiyesi:** \`${(ekonomi.bakiye || 0).toLocaleString('tr-TR')} USDT\``,
                kullaniciSansi?.aktif ? `> ${sansMotoru.formatSansMetni(kullaniciSansi, EMOJILER)}` : '',
                toplamAdet >= kapasite ? `\n${EMOJILER.uyari} **Çantanız tamamen doldu!** Yeni maden veya balık toplamak için \`.sat maden\`, \`.sat balik\` veya \`.sat hepsi\` komutunu kullanın ya da \`.market\` üzerinden çantanızı genişletin!` : ''
            ].filter(Boolean).join('\n'))
            .setFooter({ text: 'Yukiora Tech • .envanter | .sat | .market' })
            .setTimestamp();

        if (aletler.length > 0) {
            const aletMetin = aletler.map(a =>
                `${a.emoji} **${a.isim}** ${a.miktar > 1 ? `x${a.miktar} ` : ''}\`[${a.kullanim}/${a.maxKullanim} Dayanıklılık]\` • *${a.tanim?.aciklama || 'Özel Ekipman'}*`
            ).join('\n');
            embed.addFields({
                name: `${EMOJILER.kalkan || EMOJILER.ayar_cark} Aktif Ekipmanlar & Teçhizatlar (${aletler.length})`,
                value: aletMetin.length > 1024 ? aletMetin.slice(0, 1020) + '...' : aletMetin,
                inline: false
            });
        }

        if (madenler.length > 0) {
            const madenMetin = madenler.map(m =>
                `${m.emoji} **${m.isim}** x${m.miktar} \`[${m.nadirlik}]\` → ~${m.toplamDeger.toLocaleString('tr-TR')} USDT`
            ).join('\n');
            embed.addFields({
                name: `${EMOJILER.maden || EMOJILER.kazma} Madenler & Değerli Taşlar (${madenler.reduce((acc, m) => acc + m.miktar, 0)} Adet)`,
                value: madenMetin.length > 1024 ? madenMetin.slice(0, 1020) + '...' : madenMetin,
                inline: false
            });
        }

        if (baliklar.length > 0) {
            const balikMetin = baliklar.map(b =>
                `${b.emoji} **${b.isim}** x${b.miktar} \`[${b.nadirlik}]\` → ~${b.toplamDeger.toLocaleString('tr-TR')} USDT`
            ).join('\n');
            embed.addFields({
                name: `${EMOJILER.balik} Balıklar & Deniz Canlıları (${baliklar.reduce((acc, b) => acc + b.miktar, 0)} Adet)`,
                value: balikMetin.length > 1024 ? balikMetin.slice(0, 1020) + '...' : balikMetin,
                inline: false
            });
        }

        if (diger.length > 0) {
            const digerMetin = diger.map(d => `${d.emoji} **${d.isim}** x${d.miktar}`).join('\n');
            embed.addFields({
                name: `${EMOJILER.paket_kutu || EMOJILER.canta} Özel & Market Eşyaları (${diger.length} Kalem)`,
                value: digerMetin.length > 1024 ? digerMetin.slice(0, 1020) + '...' : digerMetin,
                inline: false
            });
        }

        if (kayitlar.length === 0) {
            embed.addFields({
                name: `${EMOJILER.ret} Çantanız Bomboş`,
                value: 'Henüz hiç maden veya balık avlamadınız.\n• Kazma vurmak için: `.maden`\n• Olta atmak için: `.balik`\n• Kumarhane lobi rehberi için: `.eglence`',
                inline: false
            });
        } else {
            embed.addFields({
                name: `${EMOJILER.ampul || EMOJILER.parilti} Hızlı Satış İpucu`,
                value: '• Tüm balıkları satmak için: `.sat balik`\n• Tüm madenleri satmak için: `.sat maden`\n• Çantayı tamamen boşaltmak için: `.sat hepsi`',
                inline: false
            });
        }

        const btnRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('market_kat_canta')
                .setLabel('Çantayı Yükselt (+Depo)')
                .setEmoji(btnEmoji(EMOJILER.canta))
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('market_kat_hepsi')
                .setLabel('Ekipman Pazarı (.market)')
                .setEmoji(btnEmoji(EMOJILER.market))
                .setStyle(ButtonStyle.Primary)
        );

        return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [btnRow] });
    }
};
