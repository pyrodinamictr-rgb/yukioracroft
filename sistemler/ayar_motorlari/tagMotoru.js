const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, RoleSelectMenuBuilder } = require('discord.js');
const db = require('../veritabani');
const yanit = require('../interactionGuvenligi');
const { modulYetkisiVar, erisimRedMesaji } = require('../yonetimYetkisi');
const { tagAyarlariniNormallestir } = require('../rolAyarlari');
const { tagAyariniDegistir, tagUyeleriniSenkronizeEt } = require('../tagMotoru');
const { EMOJILER, btnEmoji } = require('../emojiler');

async function paneliGoster(i) {
    const ayarlar = await db.veriyiGetir(i.guild.id);
    if (!modulYetkisiVar(i, ayarlar, 'tag')) return yanit.guvenliHataYaniti(i, erisimRedMesaji('tag'));
    const tag = tagAyarlariniNormallestir(ayarlar.tag);
    return yanit.yanitiDuzenle(i, { content: null, embeds: [new EmbedBuilder().setColor('#5865f2')
        .setTitle(`${EMOJILER.kutu} Tag / Sunucu Etiketi`)
        .setDescription(`**Durum:** ${tag.aktif ? `${EMOJILER.aktif} Açık` : `${EMOJILER.kapali} Kapalı`}\n**Tag rolü:** ${tag.rolId ? `<@&${tag.rolId}>` : 'Ayarlanmadı'}\n\nÜyenin Discord Server Tag kimliği bu sunucuyla eşleştiğinde rol verilir; etiketi bırakınca rol alınır. Kullanıcı adı ve tag metni karşılaştırılmaz.\n\nBu sisteme özel bir rol seçin. Rol değişiminde yalnız botun kayıtlı atamaları temizlenir. Yeni rolü mevcut üyelere uygulamak için senkronize edin. Sistem kapatılınca mevcut roller korunur.`)],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ayar_tag_durum').setLabel(tag.aktif ? 'Sistemi Kapat' : 'Sistemi Aç').setEmoji(btnEmoji(tag.aktif ? EMOJILER.kapali : EMOJILER.aktif)).setStyle(tag.aktif ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ayar_tag_sync').setLabel('Tag Rollerini Senkronize Et').setEmoji(btnEmoji(EMOJILER.cark)).setStyle(ButtonStyle.Primary).setDisabled(!tag.aktif),
            new ButtonBuilder().setCustomId('ayar_tag_temizle').setLabel('Rol Ayarını Temizle').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Secondary).setDisabled(!tag.rolId),
            new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)),
        new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder().setCustomId('ayar_tag_rol').setPlaceholder('Bu sisteme özel Tag rolünü seçin').setMinValues(1).setMaxValues(1))],
        allowedMentions: { parse: [] } });
}
async function etkilesimiIsle(i) {
    await yanit.ackDogrula(i);
    if (!i.guild || i.guildId !== i.guild.id) return yanit.guvenliHataYaniti(i, `${EMOJILER.ret} Bu panel ilgili sunucuda kullanılmalıdır.`);
    const yetki = a => modulYetkisiVar(i, a, 'tag');
    if (!yetki(await db.veriyiGetir(i.guild.id))) return yanit.guvenliHataYaniti(i, erisimRedMesaji('tag'));
    try {
        if (i.customId === 'ayar_tag_sync') {
            await yanit.ekYanit(i, { content: `${EMOJILER.kutu} Tag senkronizasyonu başlatılıyor. Sonuç özeti bu etkileşimde gösterilecek.`, flags: 64 });
            const s = await tagUyeleriniSenkronizeEt(i.guild);
            const durum = s.tamamlandi ? `${EMOJILER.onay} Tamamlandı` : s.neden === 'uye_listesi'
                ? `${EMOJILER.uyari} Üye listesi alınamadığı için işlem yarıda kaldı. Aşağıdaki sayaçlar tamamlanan bölüme aittir; tekrar senkronize edin.`
                : `${EMOJILER.yukleniyor} Süre sınırına ulaşıldı; devam etmek için tekrar senkronize edin.`;
            return yanit.ekYanit(i, { content: `${durum}\nKontrol edilen: **${s.kontrolEdilen}**\nRol verilen: **${s.rolVerilen}**\nRol kaldırılan: **${s.rolKaldirilan}**\nZaten doğru: **${s.zatenDogru}**\nAtlanan/hatalı: **${s.atlananHatali}**`, flags: 64 });
        }
        if (i.customId === 'ayar_tag_durum') await tagAyariniDegistir(i.guild, 'durum', null, yetki);
        else if (i.customId === 'ayar_tag_rol' && i.isRoleSelectMenu() && i.values.length === 1) await tagAyariniDegistir(i.guild, 'rol', i.values[0], yetki);
        else if (i.customId === 'ayar_tag_temizle') await tagAyariniDegistir(i.guild, 'rol', null, yetki);
        else if (i.customId !== 'ayar_tag_ana') return yanit.guvenliHataYaniti(i, `${EMOJILER.ret} Bu Tag ayarı artık geçerli değil.`);
        return paneliGoster(i);
    } catch (error) {
        console.warn('[Tag ayarı]', { guildId: i.guild.id, code: error.code || 'ayar_hatasi' });
        return yanit.guvenliHataYaniti(i, error.code ? `${EMOJILER.ret} Tag işlemi tamamlanamadı. Yetki, rol hiyerarşisi ve uygulama logunu kontrol edin.` : `${EMOJILER.ret} ${error.message}`);
    }
}
module.exports = { etkilesimiIsle, paneliGoster };
