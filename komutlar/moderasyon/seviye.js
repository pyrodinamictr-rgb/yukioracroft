'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const db = require('../../sistemler/veritabani.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');
const { modulYetkisiVar, erisimRedMesaji } = require('../../sistemler/yonetimYetkisi.js');
const { ilerlemeHesapla, ulasilanLevel } = require('../../sistemler/seviyeIlerlemesi.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seviye')
        .setDescription('Sunucu seviye ve XP sistemini yönetir ve yapılandırır.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        // 1. Durum Görüntüleme
        .addSubcommand(sub =>
            sub.setName('durum')
                .setDescription('Sunucu seviye sisteminin aktiflik, kanal ve ödül durumunu gösterir.')
        )
        // 2. Açma
        .addSubcommand(sub =>
            sub.setName('ac')
                .setDescription('Sunucuda seviye ve XP kazanımını aktifleştirir.')
        )
        // 3. Kapatma
        .addSubcommand(sub =>
            sub.setName('kapat')
                .setDescription('Sunucuda seviye ve XP kazanımını devre dışı bırakır.')
        )
        // 4. Bildirim Kanalı Ayarlama
        .addSubcommand(sub =>
            sub.setName('kanal')
                .setDescription('Seviye atlama kutlama mesajlarının gönderileceği kanalı ayarlar.')
                .addChannelOption(opt =>
                    opt.setName('hedef')
                        .setDescription('Bildirimlerin gideceği metin kanalı (Boş bırakırsanız kanalda kutlanır)')
                        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                        .setRequired(false)
                )
        )
        // 5. XP Verme
        .addSubcommand(sub =>
            sub.setName('xp-ver')
                .setDescription('Bir üyeye doğrudan XP ekler.')
                .addUserOption(opt => opt.setName('kisi').setDescription('XP verilecek üye').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Verilecek XP miktarı').setRequired(true).setMinValue(1))
        )
        // 6. XP Silme
        .addSubcommand(sub =>
            sub.setName('xp-sil')
                .setDescription('Bir üyenin mevcut XP’sinden eksiltir.')
                .addUserOption(opt => opt.setName('kisi').setDescription('XP silinecek üye').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Silinecek XP miktarı').setRequired(true).setMinValue(1))
        )
        // 7. Seviye Sıfırlama
        .addSubcommand(sub =>
            sub.setName('sifirla')
                .setDescription('Bir üyenin seviyesini ve XP’sini tamamen sıfırlar.')
                .addUserOption(opt => opt.setName('kisi').setDescription('Sıfırlanacak üye').setRequired(true))
        )
        // 8. Rol Ödülü Ekleme
        .addSubcommand(sub =>
            sub.setName('rol-ekle')
                .setDescription('Belirli bir seviyeye ulaşıldığında verilecek rol ödülü tanımlar.')
                .addIntegerOption(opt => opt.setName('seviye').setDescription('Hangi seviyede verilsin? (Örn: 5, 10, 20)').setRequired(true).setMinValue(1))
                .addRoleOption(opt => opt.setName('rol').setDescription('Verilecek rol').setRequired(true))
        )
        // 9. Rol Ödülü Silme
        .addSubcommand(sub =>
            sub.setName('rol-sil')
                .setDescription('Belirli bir seviyedeki rol ödülünü kaldırır.')
                .addIntegerOption(opt => opt.setName('seviye').setDescription('Ödülü silinecek seviye').setRequired(true).setMinValue(1))
        ),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);

        const ayarlar = await db.veriyiGetir(interaction.guildId);
        if (!modulYetkisiVar(interaction, ayarlar, 'seviye')) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: erisimRedMesaji('seviye') });
        }

        const altKomut = interaction.options.getSubcommand() || 'durum';
        const guildId = interaction.guildId;

        try {
            // 1. DURUM
            if (altKomut === 'durum') {
                const seviyeAyari = ayarlar.seviye || {};
                const aktifMi = seviyeAyari.aktif === true;
                const chatKanal = seviyeAyari.chatLogKanalId ? `<#${seviyeAyari.chatLogKanalId}>` : (seviyeAyari.logKanalId ? `<#${seviyeAyari.logKanalId}>` : 'Kullanıcının yazdığı kanalda');
                const sesKanal = seviyeAyari.sesLogKanalId ? `<#${seviyeAyari.sesLogKanalId}>` : (seviyeAyari.logKanalId ? `<#${seviyeAyari.logKanalId}>` : 'Genel kutlama kanalında');
                const rolBilgiKanal = seviyeAyari.rolBilgiKanalId ? `<#${seviyeAyari.rolBilgiKanalId}>` : '<#1529549661692629143>';
                const oduller = Array.isArray(seviyeAyari.oduller) ? seviyeAyari.oduller : [];

                const [[sayim]] = await db.pool.query(
                    'SELECT COUNT(*) as toplam, COALESCE(MAX(level), 1) as max_level FROM seviye_sistemi WHERE guild_id = ?',
                    [guildId]
                );

                const odulMetni = oduller.length > 0
                    ? oduller.map(o => `• **Seviye ${o.seviye}:** ${o.rolId ? `<@&${o.rolId}>` : 'Rol Yok'}${o.para ? ` + ${EMOJILER.altin} ${o.para}` : ''}`).join('\n')
                    : 'Henüz seviye ödülü tanımlanmamış.';

                const embed = new EmbedBuilder()
                    .setColor(aktifMi ? '#2ecc71' : '#e74c3c')
                    .setTitle(`${EMOJILER.mavi_ates} Çift Katmanlı Seviye & XP Sistemi Durumu`)
                    .setDescription(
                        `**Sistem Durumu:** ${aktifMi ? `${EMOJILER.onay} **Aktif**` : `${EMOJILER.ret} **Kapalı**`}\n` +
                        `**Chat Kutlama Kanalı:** ${chatKanal}\n` +
                        `**Ses Kutlama Kanalı:** ${sesKanal}\n` +
                        `**Rol Bilgilendirme Kanalı:** ${rolBilgiKanal}\n` +
                        `**Eski Rolü Geri Al:** ${seviyeAyari.eskiRoluAl ? 'Evet' : 'Hayır'}\n` +
                        `**XP Zorluk Katsayısı:** ${seviyeAyari.zorluk ?? 2} (Çarpan: x${(seviyeAyari.zorluk_carpani || 1).toFixed(1)})\n\n` +
                        `${EMOJILER.chat || EMOJILER.duyuru} **Chat XP Sınırları & Limitleri:**\n` +
                        `> • **Mesaj Başı:** \`${seviyeAyari.chatMinXp || 15} ~ ${seviyeAyari.chatMaxXp || 25} XP\`\n` +
                        `> • **Bekleme Süresi:** \`${seviyeAyari.chatCooldown || 60} saniye\`\n` +
                        `> • **Günlük Limit:** \`${seviyeAyari.chatGunlukLimit ? `${seviyeAyari.chatGunlukLimit} XP` : 'Limitsiz'}\`\n\n` +
                        `${EMOJILER.ses || EMOJILER.ses_kulaklik} **Sesli Sohbet XP Sınırları & Limitleri:**\n` +
                        `> • **Dakika Başı:** \`+${seviyeAyari.sesDakikaXp || 15} XP\` ve \`+${seviyeAyari.sesDakikaPara || 10} USDT\`\n` +
                        `> • **Oturum Tavan Limiti:** \`${seviyeAyari.sesMaxOturumXp || 1000} XP\`\n` +
                        `> • **Kulaklık Kapalı (Deaf) XP:** \`${seviyeAyari.sesDeafXp ? 'Açık' : 'Kapalı'}\` • **Tek Başına XP:** \`${seviyeAyari.sesYalnizXp ? 'Açık' : 'Kapalı'}\`\n\n` +
                        `${EMOJILER.uyeler} **Kayıtlı Üye Sayısı:** \`${sayim?.toplam || 0}\`\n` +
                        `${EMOJILER.kupa} **Sunucu Zirve Seviyesi:** \`Lv. ${sayim?.max_level || 1}\`\n\n` +
                        `${EMOJILER.hediye} **Tanımlı Seviye Rol Ödülleri:**\n${odulMetni}`
                    )
                    .setFooter({ text: 'Yukiora Tech' })
                    .setTimestamp();

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
            }

            // 2. SİSTEMİ AÇ
            if (altKomut === 'ac') {
                await db.ayarlariGuncelle(guildId, guncel => {
                    guncel.seviye = guncel.seviye || {};
                    guncel.seviye.aktif = true;
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} **Seviye & XP sistemi başarıyla aktifleştirildi!** Üyeler mesaj yazarak ve seste kalarak XP kazanmaya başlayabilir.`
                });
            }

            // 3. SİSTEMİ KAPAT
            if (altKomut === 'kapat') {
                await db.ayarlariGuncelle(guildId, guncel => {
                    guncel.seviye = guncel.seviye || {};
                    guncel.seviye.aktif = false;
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.uyari} **Seviye & XP sistemi kapatıldı.** Mevcut seviyeler korunur fakat yeni XP kazanımı durduruldu.`
                });
            }

            // 4. BİLDİRİM KANALI
            if (altKomut === 'kanal') {
                let tur = 'genel';
                let hedefKanal = null;

                const args = interaction.args || [];
                const arg1 = args[1]?.toLowerCase();
                const arg2 = args[2];

                if (arg1 === 'chat' || arg1 === 'metin' || arg1 === 'mesaj') {
                    tur = 'chat';
                    const rawCh = arg2 || interaction.options?.getChannel?.('hedef')?.id;
                    hedefKanal = interaction.message?.mentions?.channels?.first() || (rawCh ? guild.channels.cache.get(rawCh.replace(/[<#>]/g, '')) : null);
                } else if (arg1 === 'ses' || arg1 === 'voice') {
                    tur = 'ses';
                    const rawCh = arg2 || interaction.options?.getChannel?.('hedef')?.id;
                    hedefKanal = interaction.message?.mentions?.channels?.first() || (rawCh ? guild.channels.cache.get(rawCh.replace(/[<#>]/g, '')) : null);
                } else if (arg1 === 'rol' || arg1 === 'rolbilgi' || arg1 === 'bilgi' || arg1 === 'ayricalik') {
                    tur = 'rolbilgi';
                    const rawCh = arg2 || interaction.options?.getChannel?.('hedef')?.id;
                    hedefKanal = interaction.message?.mentions?.channels?.first() || (rawCh ? guild.channels.cache.get(rawCh.replace(/[<#>]/g, '')) : null);
                } else {
                    const rawCh = arg1 || interaction.options?.getChannel?.('hedef')?.id;
                    hedefKanal = interaction.message?.mentions?.channels?.first() || (rawCh ? guild.channels.cache.get(rawCh.replace(/[<#>]/g, '')) : null);
                }

                await db.ayarlariGuncelle(guildId, guncel => {
                    guncel.seviye = guncel.seviye || {};
                    if (tur === 'chat') {
                        guncel.seviye.chatLogKanalId = hedefKanal?.id || null;
                        guncel.chatLogKanalId = hedefKanal?.id || null;
                    } else if (tur === 'ses') {
                        guncel.seviye.sesLogKanalId = hedefKanal?.id || null;
                        guncel.sesLogKanalId = hedefKanal?.id || null;
                    } else if (tur === 'rolbilgi') {
                        guncel.seviye.rolBilgiKanalId = hedefKanal?.id || null;
                        guncel.rolBilgiKanalId = hedefKanal?.id || null;
                    } else {
                        guncel.seviye.logKanalId = hedefKanal?.id || null;
                        if (!guncel.seviye.chatLogKanalId) guncel.seviye.chatLogKanalId = hedefKanal?.id || null;
                        if (!guncel.seviye.sesLogKanalId) guncel.seviye.sesLogKanalId = hedefKanal?.id || null;
                    }
                });

                const turIsim = tur === 'chat'
                    ? '💬 Chat seviye kutlama kanalı'
                    : (tur === 'ses' ? '🎙️ Ses seviye kutlama kanalı' : (tur === 'rolbilgi' ? '🍀 Rol bilgilendirme & ayrıcalık kanalı' : 'Seviye kutlama kanalı'));
                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: hedefKanal
                        ? `${EMOJILER.onay} ${turIsim} <#${hedefKanal.id}> olarak başarıyla ayarlandı!`
                        : `${EMOJILER.onay} ${turIsim} sıfırlandı.`
                });
            }

            // 5. XP VERME
            if (['xp-ver', 'xpver', 'xpekle', 'xp-ekle'].includes(altKomut)) {
                const hedef = interaction.options.getUser('kisi');
                const miktar = interaction.options.getInteger('miktar');
                if (!hedef) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen bir kullanıcı etiketleyin!` });
                if (hedef.bot) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Bot hesaplarına XP verilemez.` });
                if (!miktar || miktar <= 0) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen geçerli bir XP miktarı girin!` });

                const { manuelXpEkle } = require('../../sistemler/seviyeMotoru.js');
                const guncel = await manuelXpEkle({
                    guild: interaction.guild,
                    userId: hedef.id,
                    miktar,
                    tur: 'chat',
                    client: interaction.client
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} <@${hedef.id}> kullanıcısına **+${miktar.toLocaleString('tr-TR')} XP** eklendi! (Toplam XP: **${guncel.yeniTotalXp.toLocaleString('tr-TR')}** • Seviye: **${guncel.yeniGenelLevel}**)`
                });
            }

            // 6. XP SİLME
            if (['xp-sil', 'xpsil', 'xpcikar', 'xp-cikar'].includes(altKomut)) {
                const hedef = interaction.options.getUser('kisi');
                const miktar = interaction.options.getInteger('miktar');
                if (!hedef) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen bir kullanıcı etiketleyin!` });
                if (!miktar || miktar <= 0) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen geçerli bir XP miktarı girin!` });

                const { manuelXpEkle } = require('../../sistemler/seviyeMotoru.js');
                const guncel = await manuelXpEkle({
                    guild: interaction.guild,
                    userId: hedef.id,
                    miktar: -miktar,
                    tur: 'chat',
                    client: interaction.client
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} <@${hedef.id}> kullanıcısından **-${miktar.toLocaleString('tr-TR')} XP** düşürüldü. (Kalan XP: **${guncel.yeniTotalXp.toLocaleString('tr-TR')}** • Seviye: **${guncel.yeniGenelLevel}**)`
                });
            }

            // 7. SIFIRLAMA
            if (['sifirla', 'reset', 'clear'].includes(altKomut)) {
                const hedef = interaction.options.getUser('kisi');
                if (!hedef) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen bir kullanıcı etiketleyin!` });

                await db.pool.execute(
                    'DELETE FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?',
                    [guildId, hedef.id]
                );

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} <@${hedef.id}> kullanıcısının seviye ve XP verileri tamamen sıfırlandı.`
                });
            }

            // 8. ROL ÖDÜLÜ EKLE
            if (altKomut === 'rol-ekle') {
                const seviye = interaction.options.getInteger('seviye');
                const rol = interaction.options.getRole('rol');
                if (!seviye || !rol) return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Lütfen geçerli bir seviye ve rol belirtin!` });

                await db.ayarlariGuncelle(guildId, guncel => {
                    guncel.seviye = guncel.seviye || {};
                    guncel.seviye.oduller = Array.isArray(guncel.seviye.oduller) ? guncel.seviye.oduller : [];
                    // Aynı seviyede varsa güncelle, yoksa ekle
                    const varIndex = guncel.seviye.oduller.findIndex(o => Number(o.seviye) === seviye);
                    if (varIndex >= 0) {
                        guncel.seviye.oduller[varIndex].rolId = rol.id;
                    } else {
                        guncel.seviye.oduller.push({ seviye, rolId: rol.id });
                    }
                    guncel.seviye.oduller.sort((a, b) => Number(a.seviye) - Number(b.seviye));
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} **Seviye ${seviye}** ödülü olarak ${rol} rolü başarıyla kaydedildi! Üyeler bu seviyeye ulaştığında rolü otomatik olarak alacak.`
                });
            }

            // 9. ROL ÖDÜLÜ SİL
            if (altKomut === 'rol-sil') {
                const seviye = interaction.options.getInteger('seviye', true);

                await db.ayarlariGuncelle(guildId, guncel => {
                    guncel.seviye = guncel.seviye || {};
                    if (Array.isArray(guncel.seviye.oduller)) {
                        guncel.seviye.oduller = guncel.seviye.oduller.filter(o => Number(o.seviye) !== seviye);
                    }
                });

                return yanitSozlesmesi.yanitiDuzenle(interaction, {
                    content: `${EMOJILER.onay} **Seviye ${seviye}** için tanımlanmış rol ödülü kaldırıldı.`
                });
            }

        } catch (error) {
            console.error('[HATA - seviye komutu]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.hata} Seviye işlemi sırasında bir hata oluştu: ${error.message}`
            });
        }
    }
};
