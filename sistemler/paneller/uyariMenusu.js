'use strict';
const { EMOJILER } = require('../emojiler.js');

const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    ModalBuilder,
    PermissionFlagsBits,
    StringSelectMenuBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const db = require('../veritabani.js');
const WhitelistMotoru = require('../whitelistMotoru.js');
const { cezalarKanalinaLogDusun, CEZALAR_KANAL_ID, UYARI_LOG_KANAL_ID } = require('../cezaLogYardimcisi.js');

const CEZA_REHBERI_IHLALLERI = Object.freeze({
    '1': { kod: '1', baslik: 'Spam / Flood', seviye: 'Hafif İhlal (1)', varsayilanCeza: '1. İhlal: Sözlü Uyarı + .uyar' },
    '2': { kod: '2', baslik: 'Yanlış Kanal Kullanımı', seviye: 'Hafif İhlal (2)', varsayilanCeza: '2. İhlal: .uyar' },
    '3': { kod: '3', baslik: 'Gereksiz Etiketleme', seviye: 'Hafif İhlal (3)', varsayilanCeza: '1. İhlal: .uyar' },
    '4': { kod: '4', baslik: 'Spoiler İhlali', seviye: 'Hafif İhlal (4)', varsayilanCeza: '1. İhlal: .uyar' },
    '5': { kod: '5', baslik: 'Mikrofon / Soundboard İhlali', seviye: 'Hafif İhlal (5)', varsayilanCeza: '1. İhlal: .uyar' },
    '6': { kod: '6', baslik: 'Toksik Davranış / Huzursuzluk', seviye: 'Orta İhlal (6)', varsayilanCeza: '1. İhlal: Sözlü Uyarı + .uyar' },
    '7': { kod: '7', baslik: 'Genel Küfür / Argo / Kaba Dil', seviye: 'Orta İhlal (7)', varsayilanCeza: '1. İhlal: .uyar' },
    '8': { kod: '8', baslik: 'Rahatsız Etme / Darlama', seviye: 'Orta İhlal (8)', varsayilanCeza: '1. İhlal: Sözlü Uyarı + .uyar' },
    '9': { kod: '9', baslik: 'Yetkiliye Saygısızlık', seviye: 'Orta İhlal (9)', varsayilanCeza: '1. İhlal: Sözlü Uyarı + .uyar' },
    '10': { kod: '10', baslik: 'Reklam / İzinsiz Link', seviye: 'Orta İhlal (10)', varsayilanCeza: '1. İhlal: .timeout 2h veya .uyar' },
    '11': { kod: '11', baslik: 'Ailevi / Kutsal Değerlere Küfür', seviye: 'Ağır İhlal (11)', varsayilanCeza: '1. İhlal: .timeout 1d' },
    '12': { kod: '12', baslik: 'Ağır Kışkırtma / Provokasyon', seviye: 'Ağır İhlal (12)', varsayilanCeza: '1. İhlal: .timeout 12h' },
    '13': { kod: '13', baslik: 'Irkçılık / Nefret Söylemi / Ağır Taciz', seviye: 'Ağır İhlal (13)', varsayilanCeza: '1. İhlal: .timeout 1d' },
    'dox': { kod: 'D1', baslik: 'Doxxing / Kişisel Veri Paylaşımı', seviye: 'Direkt Yasaklama', varsayilanCeza: '.ban' },
    'nsfw': { kod: 'D2', baslik: 'NSFW / Gore / +18 Medya', seviye: 'Direkt Yasaklama', varsayilanCeza: '.ban' },
    'isyan': { kod: 'D3', baslik: 'Sunucu İçi Örgütlenme / İsyan / Sabotaj', seviye: 'Direkt Yasaklama', varsayilanCeza: '.ban' },
    'reklam': { kod: 'D4', baslik: 'Sunucu veya DM Reklamı', seviye: 'Direkt Yasaklama', varsayilanCeza: '.ban' },
    'profil': { kod: 'D5', baslik: 'Uygunsuz Profil (İsim / Fotoğraf)', seviye: 'Direkt İhlal', varsayilanCeza: '10m Timeout / Ban' },
    'sozlu': { kod: 'SÖZLÜ', baslik: '1. İhlal Sözlü Hatırlatma', seviye: 'Sözlü Uyarı', varsayilanCeza: 'Sözlü Yönlendirme' },
    'ozel': { kod: 'ÖZEL', baslik: 'Özel Gerekçeli Kural İhlali', seviye: 'Moderasyon İhtiyarı', varsayilanCeza: 'Resmi Uyarı' }
});

function yetkiliMi(member) {
    if (!member) return false;
    if (member.id === member.guild?.ownerId) return true;
    if (WhitelistMotoru.isDeveloper(member.id)) return true;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ModerateMembers)) return true;
    if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
    return false;
}

async function uyariMenusuOlustur({ guild, hedefMember, yetkiliUser }) {
    const [rows] = await db.pool.query(
        'SELECT COUNT(*) as toplam FROM kullanici_sicil WHERE guild_id = ? AND user_id = ?',
        [guild.id, hedefMember.id]
    ).catch(() => [[{ toplam: 0 }]]);
    const sicilSayisi = rows[0]?.toplam || 0;

    const embed = new EmbedBuilder()
        .setColor('#e67e22')
        .setTitle(`${EMOJILER.uyari || '⚠️'} Uyarı Paneli`)
        .setDescription([
            'Aşağıdaki menüden ihlal konusunu seçerek uyarı verebilirsiniz.\n',
            `• **Hedef:** <@${hedefMember.id}> (\`${hedefMember.user?.tag || hedefMember.id}\`)`,
            `• **ID:** \`${hedefMember.id}\``,
            `• **Geçmiş Sicil:** \`${sicilSayisi} Kayıt\``,
            `• **Yetkili:** <@${yetkiliUser.id}>\n`,
            `*İhlal seçildiğinde uyarı sicile işlenecek ve <#${UYARI_LOG_KANAL_ID}> kanalına resmi bildirim aktarılacaktır.*`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Moderasyon' })
        .setTimestamp();

    const avatar = hedefMember.user?.displayAvatarURL?.({ extension: 'png', size: 256 });
    if (avatar) embed.setThumbnail(avatar);

    const selectOptions = [
        { label: '[Hafif] 1. Spam / Flood', value: '1', description: 'Tekrarlayan mesajlar veya gereksiz mesaj yağmuru' },
        { label: '[Hafif] 2. Yanlış Kanal Kullanımı', value: '2', description: 'Mesajı uygun olmayan kanalda paylaşma' },
        { label: '[Hafif] 3. Gereksiz Etiketleme', value: '3', description: 'Gereksiz rol, üye veya yetkili etiketleme' },
        { label: '[Hafif] 4. Spoiler İhlali', value: '4', description: 'Spoiler içeren bilgiyi etiketsiz paylaşma' },
        { label: '[Hafif] 5. Mikrofon / Soundboard İhlali', value: '5', description: 'Sesli kanalda gereksiz ses veya efekt kullanımı' },
        { label: '[Orta] 6. Toksik Davranış / Huzursuzluk', value: '6', description: 'Chat ortamını bozma, negatif tutum' },
        { label: '[Orta] 7. Genel Küfür / Argo / Kaba Dil', value: '7', description: 'Üyelere küfür, hakaret veya aşırı kaba dil' },
        { label: '[Orta] 8. Rahatsız Etme / Darlama', value: '8', description: 'Üyeleri özel alanda rahatsız etme, darlama' },
        { label: '[Orta] 9. Yetkiliye Saygısızlık', value: '9', description: 'Yetkili kararına haksız itiraz ve küçümseme' },
        { label: '[Orta] 10. Reklam / İzinsiz Link', value: '10', description: 'İzinsiz site veya sosyal medya bağlantısı' },
        { label: '[Ağır] 11. Kutsal / Ailevi Değerlere Küfür', value: '11', description: 'Ailevi, dini, milli değerlere hakaret' },
        { label: '[Ağır] 12. Ağır Kışkırtma / Provokasyon', value: '12', description: 'Sunucu huzurunu bozmaya yönelik kışkırtma' },
        { label: '[Ağır] 13. Irkçılık / Nefret Söylemi / Taciz', value: '13', description: 'Ayrımcılık, taciz veya tehdit' },
        { label: '[D1] Doxxing / Kişisel Veri Paylaşımı', value: 'dox', description: 'T.C., telefon, adres, özel fotoğraf sızdırma' },
        { label: '[D2] NSFW / Gore / +18 Medya', value: 'nsfw', description: 'Cinsel içerik, kan, vahşet veya rahatsız edici medya' },
        { label: '[D3] Sunucu İçi İsyan / Sabotaj', value: 'isyan', description: 'Toplu isyan, raid veya sabotaj girişimi' },
        { label: '[D4] Sunucu veya DM Reklamı', value: 'reklam', description: 'Başka sunucu linki veya üyelere DM reklamı' },
        { label: '[D5] Uygunsuz Profil (İsim / Foto)', value: 'profil', description: 'Rahatsız edici isim veya profil fotoğrafı' },
        { label: '[Özel] Diğer / Serbest Sebep Belirt', value: 'ozel', description: 'Kendi yazacağınız özel gerekçeyle uyarı' }
    ];

    const menuRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`ceza_uyar_secim:${hedefMember.id}:${yetkiliUser.id}`)
            .setPlaceholder('İhlal nedenini seçin...')
            .addOptions(selectOptions)
    );

    const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ceza_uyar_sozlu:${hedefMember.id}:${yetkiliUser.id}`)
            .setLabel('Hızlı Sözlü Uyarı')
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`ceza_uyar_sicil:${hedefMember.id}:${yetkiliUser.id}`)
            .setLabel('Sicili Görüntüle')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`ceza_uyar_iptal:${hedefMember.id}:${yetkiliUser.id}`)
            .setLabel('İptal')
            .setStyle(ButtonStyle.Danger)
    );

    return {
        embeds: [embed],
        components: [menuRow, btnRow]
    };
}

async function uyariUygulaVeRaporla({ guild, hedefMember, yetkiliMember, ihlalKey, ozelSebep = null }) {
    const ihlal = CEZA_REHBERI_IHLALLERI[ihlalKey] || { kod: 'KURAL', baslik: ozelSebep || 'Kural İhlali', seviye: 'Genel', varsayilanCeza: 'Resmi Uyarı' };
    const tamSebep = ozelSebep
        ? `Ceza Rehberi [${ihlal.kod}] • ${ozelSebep}`.slice(0, 1000)
        : `Ceza Rehberi [${ihlal.kod}] • ${ihlal.baslik}`.slice(0, 1000);

    // 1. MySQL kullanici_sicil tablosuna kaydet
    await db.pool.query(
        'INSERT INTO kullanici_sicil (guild_id, user_id, ceza_turu, yetkili_id, sebep) VALUES (?, ?, ?, ?, ?)',
        [guild.id, hedefMember.id, 'uyari', yetkiliMember.id, tamSebep]
    ).catch(err => console.error('[UyariMenusu] Sicil DB hatası:', err.message));

    // 2. Yargı işlemleri tablosuna kaydet
    try {
        const { yerelYargiIslemiBaslat, yerelYargiIsleminiUygulandiIsaretle, yerelYargiIsleminiTamamla } = require('../yargiMotoru.js');
        const islemId = await yerelYargiIslemiBaslat({
            guildId: guild.id,
            kullaniciId: hedefMember.id,
            islemTuru: 'uyari',
            sebep: tamSebep,
            yetkiliId: yetkiliMember.id
        });
        if (islemId) {
            await yerelYargiIsleminiUygulandiIsaretle(islemId).catch(() => null);
            await yerelYargiIsleminiTamamla(islemId).catch(() => null);
        }
    } catch {}

    // 3. Toplam uyarı sayısını kontrol et ve otomatik kademe yaptırımı uygula
    let ekKademeMesaji = '';
    let toplamUyari = 1;
    try {
        const [rows] = await db.pool.query(
            "SELECT COUNT(*) as sayi FROM kullanici_sicil WHERE guild_id = ? AND user_id = ? AND ceza_turu = 'uyari'",
            [guild.id, hedefMember.id]
        );
        toplamUyari = rows[0]?.sayi || 1;

        if (toplamUyari >= 5 && hedefMember.moderatable) {
            await hedefMember.timeout(60 * 60 * 1000, `Ceza Rehberi Kademe: 5. Uyarıya ulaşıldı (${yetkiliMember.user.tag})`).catch(() => null);
            ekKademeMesaji = `\n• **Otomatik Ceza:** Kullanıcı 5. uyarısına ulaştığı için 1 saat susturuldu!`;
        } else if (toplamUyari >= 3 && hedefMember.moderatable) {
            await hedefMember.timeout(10 * 60 * 1000, `Ceza Rehberi Kademe: 3. Uyarıya ulaşıldı (${yetkiliMember.user.tag})`).catch(() => null);
            ekKademeMesaji = `\n• **Otomatik Ceza:** Kullanıcı 3. uyarısına ulaştığı için 10 dakika susturuldu!`;
        }
    } catch {}

    // 4. Cezalar kanalına resmi log düşür
    await cezalarKanalinaLogDusun({
        guild,
        hedefId: hedefMember.id,
        hedefTag: hedefMember.user?.tag || hedefMember.id,
        yetkiliId: yetkiliMember.id,
        yetkiliTag: yetkiliMember.user?.tag || yetkiliMember.id,
        islemTuru: 'uyari',
        sebep: `${tamSebep} (Toplam Uyarı: ${toplamUyari})`
    });

    // 5. Başarı onay embedini oluştur (Sadece tek bir ünlem, sıfır emoji spamı)
    const onayEmbed = new EmbedBuilder()
        .setColor('#2ecc71')
        .setTitle(`${EMOJILER.uyari || '⚠️'} Uyarı Uygulandı`)
        .setDescription([
            `• **Cezalandırılan:** <@${hedefMember.id}> (\`${hedefMember.user?.tag || hedefMember.id}\`)`,
            `• **ID:** \`${hedefMember.id}\``,
            `• **Yetkili:** <@${yetkiliMember.id}>`,
            `• **İhlal Maddesi:** \`[${ihlal.kod}] ${ihlal.baslik}\``,
            `• **İhlal Seviyesi:** \`${ihlal.seviye}\``,
            `• **Toplam Uyarı:** \`${toplamUyari}. Kayıt\``,
            `• **Kayıt:** <#${UYARI_LOG_KANAL_ID}> kanalına iletildi.${ekKademeMesaji}`
        ].join('\n'))
        .setFooter({ text: 'Yukiora Moderasyon' })
        .setTimestamp();

    return onayEmbed;
}

async function uyariEtkilesiminiIsle(interaction) {
    const customId = interaction.customId;
    const parts = customId.split(':');
    const aksiyon = parts[0];
    const hedefId = parts[1];
    const baslatanYetkiliId = parts[2];

    const guild = interaction.guild;
    if (!guild) {
        return interaction.reply({ content: `${EMOJILER.uyari || '⚠️'} Bu işlem yalnızca sunucu içerisinde geçerlidir.`, flags: 64 });
    }

    if (!yetkiliMi(interaction.member)) {
        return interaction.reply({
            content: `${EMOJILER.uyari || '⚠️'} Bu işlemi gerçekleştirmek için moderatör veya yönetici yetkisine sahip olmalısınız!`,
            flags: 64
        });
    }

    if (baslatanYetkiliId && interaction.user.id !== baslatanYetkiliId && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({
            content: `${EMOJILER.uyari || '⚠️'} Bu uyarı menüsünü yalnızca işlemi başlatan yetkili (<@${baslatanYetkiliId}>) kullanabilir!`,
            flags: 64
        });
    }

    const hedefMember = await guild.members.fetch(hedefId).catch(() => null);
    if (!hedefMember && aksiyon !== 'ceza_uyar_iptal') {
        return interaction.reply({
            content: `${EMOJILER.uyari || '⚠️'} Hedef kullanıcı bu sunucuda bulunamadı veya sunucudan ayrılmış!`,
            flags: 64
        });
    }

    // İptal Butonu
    if (aksiyon === 'ceza_uyar_iptal') {
        return interaction.update({
            content: `${EMOJILER.uyari || '⚠️'} Uyarı işlemi <@${interaction.user.id}> tarafından iptal edildi.`,
            embeds: [],
            components: []
        });
    }

    // Sicil Butonu
    if (aksiyon === 'ceza_uyar_sicil') {
        const [rows] = await db.pool.query(
            'SELECT ceza_turu, yetkili_id, sebep, tarih FROM kullanici_sicil WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT 6',
            [guild.id, hedefId]
        );

        if (!rows || rows.length === 0) {
            return interaction.reply({
                content: `${EMOJILER.uyari || '⚠️'} <@${hedefId}> kullanıcısının sicili tamamen temiz, geçmiş kaydı yok.`,
                flags: 64
            });
        }

        const metin = rows.map((r, i) => {
            const zaman = Math.floor(new Date(r.tarih).getTime() / 1000);
            return `\`${i + 1}.\` **[${r.ceza_turu.toUpperCase()}]** Yetkili: <@${r.yetkili_id}> • *${r.sebep || 'Sebep yok'}* (<t:${zaman}:R>)`;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setColor('#f39c12')
            .setTitle(`${EMOJILER.uyari || '⚠️'} ${hedefMember?.user?.tag || hedefId} • Ceza Sicili`)
            .setDescription(metin)
            .setFooter({ text: 'Yukiora Moderasyon' });

        return interaction.reply({ embeds: [embed], flags: 64 });
    }

    // Hızlı Sözlü Uyarı Butonu
    if (aksiyon === 'ceza_uyar_sozlu') {
        const onayEmbed = await uyariUygulaVeRaporla({
            guild,
            hedefMember,
            yetkiliMember: interaction.member,
            ihlalKey: 'sozlu',
            ozelSebep: '1. İhlal Sözlü Uyarı Hatırlatması'
        });

        return interaction.update({
            embeds: [onayEmbed],
            components: []
        });
    }

    // Select Menu Seçimi
    if (aksiyon === 'ceza_uyar_secim') {
        const secilenIhlal = interaction.values[0];

        // Özel gerekçe modalı
        if (secilenIhlal === 'ozel') {
            const modal = new ModalBuilder()
                .setCustomId(`ceza_modal_uyar_ozel:${hedefId}`)
                .setTitle('Özel Uyarı Gerekçesi');

            const sebepInput = new TextInputBuilder()
                .setCustomId('ozel_uyari_metni')
                .setLabel('Uyarı Gerekçesi / İhlal Detayı')
                .setPlaceholder('Örn: Ses odasında taşkınlık ve üye kışkırtma')
                .setStyle(TextInputStyle.Paragraph)
                .setMaxLength(400)
                .setRequired(true);

            modal.addComponents(new ActionRowBuilder().addComponents(sebepInput));
            return interaction.showModal(modal);
        }

        // Tek tuşla anında infaz et
        const onayEmbed = await uyariUygulaVeRaporla({
            guild,
            hedefMember,
            yetkiliMember: interaction.member,
            ihlalKey: secilenIhlal
        });

        return interaction.update({
            embeds: [onayEmbed],
            components: []
        });
    }

    // Modal Submit Yanıtı
    if (interaction.isModalSubmit() && aksiyon === 'ceza_modal_uyar_ozel') {
        const ozelSebep = interaction.fields.getTextInputValue('ozel_uyari_metni');
        const onayEmbed = await uyariUygulaVeRaporla({
            guild,
            hedefMember,
            yetkiliMember: interaction.member,
            ihlalKey: 'ozel',
            ozelSebep
        });

        return interaction.reply({
            embeds: [onayEmbed],
            components: []
        });
    }
}

module.exports = {
    CEZA_REHBERI_IHLALLERI,
    uyariMenusuOlustur,
    uyariUygulaVeRaporla,
    uyariEtkilesiminiIsle
};
