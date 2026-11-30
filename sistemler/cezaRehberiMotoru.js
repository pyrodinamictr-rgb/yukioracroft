'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');
const db = require('./veritabani.js');

const CEZA_REHBERI_KANAL_ID = '1535179823432073306'; // 〃⚖️ㆍceza・rehberi˙⋆✮

function olusturCezaRehberiEmbedleri() {
    const embed1 = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`${EMOJILER.kalkan || ''} 𓂃 ࣪˖ YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ (BÖLÜM 1) 𓂃 ࣪˖`)
        .setDescription([
            `«Bu rehber, sunucu kurallarının adil uygulanması, ceza sürelerinin standartlaştırılması ve yetkili kadromuzun komut kullanımını hatasız yürütmesi amacıyla hazırlanmıştır.»\n`,
            `˚ ✦ **I. HAFİF İHLALLER (1 — 5)**\n`,
            `⟡ **[1] Spam / Flood / Capslock**`,
            `*Tekrarlayan mesajlar, chat kirletme veya aşırı büyük harf kullanımı.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\` *(İnteraktif panelden Spam seçilir)*`,
            `• 2. İhlal: \`.sustur [ID/@üye] 15m Metin Kirliliği\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 2h Israrlı Spam\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Chat Sabotajı\`\n`,
            `⟡ **[2] Yanlış Kanal Kullanımı**`,
            `*Kanalın amacına aykırı paylaşım veya komut kullanımı.*`,
            `• 1. İhlal: Kanalda sözlü yönlendirme yapılır.`,
            `• 2. İhlal: \`.uyar [ID/@üye]\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 1h Israrlı Kanal İhlali\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Kural İhlali / Troll\`\n`,
            `⟡ **[3] Gereksiz Etiketleme (Ping)**`,
            `*Gereksiz yere yetkili, @everyone, @here veya rol etiketleme.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 30m Israrlı Ping\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 2h Taciz Boyutunda Etiketleme\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Etiketleme / Taciz\`\n`,
            `⟡ **[4] Spoiler / Sürpriz Bozan İçerik**`,
            `*Spoiler filtresi kullanmadan içerik ve detay paylaşma.*`,
            `• 1. İhlal: Mesaj silinir + \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 1h Israrlı Spoiler\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 6h Kasıtlı Spoiler\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Kasıtlı Spoiler\`\n`,
            `⟡ **[5] Sesli Kanal Trolü**`,
            `*Ses değiştirici, soundboard, bass trollemesi veya sesli kanalda gürültü yapma.*`,
            `• 1. İhlal: Odaya girip sözlü uyarı + \`.uyar [ID/@üye]\``,
            `• 2. İhlal: Sesten atılır + \`.sustur [ID/@üye] 1h Ses Trolü / Soundboard\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 1d Israrlı Ses Trolü\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Sesli Kanal Sabotajı\``
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' });

    const embed2 = new EmbedBuilder()
        .setColor('#f39c12')
        .setTitle(`${EMOJILER.kalkan || ''} 𓂃 ࣪˖ YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ (BÖLÜM 2) 𓂃 ࣪˖`)
        .setDescription([
            `˚ ✦ **II. ORTA İHLALLER (6 — 10)**\n`,
            `⟡ **[6] Toksik Davranış / Huzursuzluk Çıkarma**`,
            `*Chat ortamını bozma, sürekli olumsuz ve toksik tavır sergileme.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 1h Huzursuzluk Çıkarma\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 12h Sürekli Toksik Tutum\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Toksiklik / Ortam Bozma\`\n`,
            `⟡ **[7] Genel Küfür / Argo**`,
            `*Üyelere hafif küfür, hakaret veya aşırı argolu konuşma.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 30m Argo / Küfür Kullanımı\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 3h Israrlı Küfür\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Küfür / Kaba Dil\`\n`,
            `⟡ **[8] Rahatsız Etme / Darlama**`,
            `*Üyelere darlama veya özel alanda huzursuzluk çıkarma.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 1h Rahatsız Etme\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 6h Israrlı Darlama\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Rahatsız Etme / Taciz\`\n`,
            `⟡ **[9] Yetkiliye Saygısızlık**`,
            `*Yetkili kararlarına chatte gereksiz itiraz, küçümseme ve saygısızlık.*`,
            `• 1. İhlal: \`.uyar [ID/@üye]\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 2h Yetkili İle Tartışma / Saygısızlık\``,
            `• 3. İhlal: \`.sustur [ID/@üye] 1d Israrlı Saygısızlık\``,
            `• 4. İhlal: \`.ban [ID/@üye] Israrlı Saygısızlık / İtaatsizlik\`\n`,
            `⟡ **[10] Reklam / İzinsiz Link**`,
            `*İzinsiz site, sosyal medya veya zararsız bağlantı paylaşma.*`,
            `• 1. İhlal: Mesaj silinir + \`.sustur [ID/@üye] 2h İzinsiz Link / Paylaşım\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 1d Link Paylaşımında Israr\``,
            `• 3. İhlal: \`.ban [ID/@üye] Israrlı Reklam / Link Spamı\``
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' });

    const embed3 = new EmbedBuilder()
        .setColor('#c0392b')
        .setTitle(`${EMOJILER.ret || ''} 𓂃 ࣪˖ YUKİORA GÜVENLİK & CEZA HUKUKU REHBERİ (BÖLÜM 3) 𓂃 ࣪˖`)
        .setDescription([
            `˚ ✦ **III. AĞIR İHLALLER (11 — 13)**\n`,
            `⟡ **[11] Ailevi / Kutsal Değerlere Küfür**`,
            `*Ailevi, dini, milli veya manevi değerlere ağır hakaret.*`,
            `• 1. İhlal: \`.sustur [ID/@üye] 1d Ailevi / Kutsal Değerlere Küfür\``,
            `• 2. İhlal: \`.ban [ID/@üye] Israrlı Kutsal Değer İhlali\`\n`,
            `⟡ **[12] Ağır Kışkırtma / Provokasyon**`,
            `*Sunucu huzurunu bozmaya yönelik bilinçli kışkırtma ve kaos çıkarma.*`,
            `• 1. İhlal: \`.sustur [ID/@üye] 12h Ağır Provokasyon\``,
            `• 2. İhlal: \`.sustur [ID/@üye] 2d Sunucu Huzurunu Bozma\``,
            `• 3. İhlal: \`.ban [ID/@üye] Israrlı Provokasyon\`\n`,
            `⟡ **[13] Irkçılık / Nefret Söylemi / Ağır Taciz**`,
            `*Ayrımcılık, ağır cinsel taciz, tehdit iması veya nefret söylemi.*`,
            `• 1. İhlal: \`.sustur [ID/@üye] 1d Irkçılık / Nefret Söylemi / Taciz\``,
            `• 2. İhlal: \`.ban [ID/@üye] Israrlı Nefret Söylemi / Taciz\`\n`,
            `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
            `˚ ✦ **IV. DİREKT (SORGUSUZ) BANLANMASI GEREKEN KONULAR**`,
            `*Aşağıdaki durumlarda kademeli sistem uygulanmaz; doğrudan kanıt alınarak kalıcı yasaklama uygulanır:*`,
            `1. **Doxxing / Kişisel Veri Paylaşımı:** T.C., isim, telefon, adres, özel fotoğraf sızdırma. ➔ \`.ban [ID/@üye] [Doxxing / Kişisel Veri]\``,
            `2. **NSFW / Gore İçerik:** +18 cinsel içerik, kan, şiddet veya rahatsız edici medya. ➔ \`.ban [ID/@üye] [NSFW / Gore İçerik]\``,
            `3. **Sunucu İçi Örgütlenme / İsyan:** Toplu isyan, raid veya sabotaj girişimi. ➔ \`.ban [ID/@üye] [Sunucu İçi İsyan / Sabotaj]\``,
            `4. **Sunucu / DM Reklamı:** Başka Discord sunucu linki paylaşma veya üyelere DM reklamı atma. ➔ \`.ban [ID/@üye] [Sunucu / DM Reklamı]\``,
            `5. **Uygunsuz Profil (İsim / Foto):** 10 dk içinde düzeltilmeyen profiller: ➔ \`.sustur [ID/@üye] 10m [Profil]\` ➔ Düzeltilmezse \`.ban [ID/@üye] [Uygunsuz Profil]\`\n`,
            `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
            `˚ ✦ **V. STANDART CEZA SİSTEMİ KOMUTLARI**`,
            `• \`.uyar [ID/@üye]\` : Sadeleştirilmiş interaktif paneli açar, tek tıkla ceza rehberi uyarısı verir.`,
            `• \`.uyarılar [ID/@üye]\` : Kullanıcının geçmiş ve aktif uyarı listesini tek embed ile gösterir.`,
            `• \`.sustur [ID/@üye] [Süre] [Sebep]\` : İletişim engeli (timeout) uygular. *(Örn: \`.sustur @üye 15m Kural İhlali\`)*`,
            `• \`.sustur aç [ID/@üye]\` *(veya \`.susturaç\`)* : Aktif susturmayı erkenden kaldırır ve loga işler.`,
            `• \`.forceban [ID/@üye] [Sebep]\` *(veya \`.ban\`)* : Kullanıcıyı sunucudan kalıcı olarak yasaklar.`,
            `• \`.kick [ID/@üye] [Sebep]\` : Kullanıcıyı sunucudan atar.`,
            `• \`.sicil [ID/@üye]\` : Kullanıcının tüm geçmiş ceza ve disiplin kayıtlarını listeler.`,
            `• \`.cezapaneli [@üye]\` : İnteraktif genel ceza infaz masasını açar.`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    const butonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ceza_btn_kendi_sicilim')
            .setLabel('Sicilimi Görüntüle')
            .setStyle(ButtonStyle.Primary)
            .setEmoji(btnEmoji(EMOJILER.parilti || EMOJILER.yargi)),
        new ButtonBuilder()
            .setCustomId('ceza_btn_infaz_masasi')
            .setLabel('Yetkili Ceza Masası (.cezapaneli)')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(btnEmoji(EMOJILER.shield_secure || EMOJILER.kalkan))
    );

    return {
        embed1,
        embed2,
        embed3,
        butonRow,
        embeds: [embed1, embed2, embed3],
        components: [butonRow]
    };
}

/**
 * Ceza rehberini 6000 karakter sınırına takılmadan 3 parça halinde kanala gönderir
 */
async function rehberiKanalaGonder(kanal) {
    const rehber = olusturCezaRehberiEmbedleri();
    await kanal.send({ embeds: [rehber.embed1] });
    await kanal.send({ embeds: [rehber.embed2] });
    return await kanal.send({ embeds: [rehber.embed3], components: [rehber.butonRow] });
}

async function etkilesimiIsle(interaction) {
    const customId = interaction.customId;
    const guild = interaction.guild;
    const user = interaction.user;

    if (!guild) {
        return interaction.reply({ content: `${EMOJILER.ret} Bu işlem sunucu içerisinde kullanılmalıdır.`, flags: 64 });
    }

    if (customId === 'ceza_btn_kendi_sicilim') {
        const sicilMotoru = require('./sicilMotoru.js');
        const sicilRows = await sicilMotoru.sicilKayitlariniGetir(guild.id, user.id);

        const toplamCeza = sicilRows?.length || 0;
        if (toplamCeza === 0) {
            return interaction.reply({
                content: `${EMOJILER.onay} **Siciliniz Tertemiz!**\n<@${user.id}>, sunucumuzda adınıza işlenmiş hiçbir uyarı, susturma veya ceza kaydı bulunmamaktadır. Kurallara gösterdiğiniz özen için teşekkür ederiz!`,
                flags: 64
            });
        }

        const liste = sicilRows.map((s, idx) => {
            const turEtiket = s.ceza_turu === 'uyari' ? `${EMOJILER.uyari || ''} Uyarı` : (s.ceza_turu === 'timeout' ? `${EMOJILER.ses || ''} Susturma` : `${EMOJILER.ret || ''} ${s.ceza_turu}`);
            return `\`${idx + 1}.\` **${turEtiket}** • Sebep: \`${s.sebep || 'Belirtilmedi'}\` (<t:${Math.floor(new Date(s.tarih).getTime() / 1000)}:R>)`;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setColor('#f39c12')
            .setAuthor({
                name: `${user.tag || user.username} • Kişisel Sicil Bilgisi`,
                iconURL: user.displayAvatarURL?.() || undefined
            })
            .setTitle(`${EMOJILER.kalkan || ''} Sicil Kayıtlarınız (${toplamCeza} Kayıt)`)
            .setDescription([
                `Sunucumuzda adınıza kayıtlı olan son ihlaller aşağıdadır:\n`,
                liste,
                '',
                `*Ceza itirazlarınız veya af talepleriniz için <#1530205833844097125> üzerinden destek bileti açabilirsiniz.*`
            ].join('\n'))
            .setFooter({ text: 'Yukiora Tech' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed], flags: 64 });
    }

    if (customId === 'ceza_btn_infaz_masasi') {
        const cezaPaneli = require('./paneller/cezaPaneli.js');
        const isYonetici = interaction.member?.permissions?.has(PermissionFlagsBits.Administrator) ||
            interaction.member?.permissions?.has(PermissionFlagsBits.ManageGuild) ||
            interaction.member?.roles?.cache?.has('1538109913757384734') ||
            interaction.member?.roles?.cache?.has('1541475180830916648');

        if (!isYonetici) {
            return interaction.reply({
                content: `${EMOJILER.ret} Ceza masası yalnızca yetkili kadromuz tarafından kullanılabilir. İhlal bildirimleriniz için destek açabilirsiniz.`,
                flags: 64
            });
        }

        const embed = await cezaPaneli.genelCezaPaneliEmbedi(guild);
        const bilesenler = cezaPaneli.genelCezaPaneliBilesenleri();
        return interaction.reply({ embeds: [embed], components: bilesenler, flags: 64 });
    }
}

module.exports = {
    CEZA_REHBERI_KANAL_ID,
    olusturCezaRehberiEmbedleri,
    rehberiKanalaGonder,
    etkilesimiIsle
};
