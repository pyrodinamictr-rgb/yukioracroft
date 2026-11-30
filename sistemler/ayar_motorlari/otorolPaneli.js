const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, RoleSelectMenuBuilder, StringSelectMenuBuilder } = require('discord.js');
const db = require('../veritabani');
const yanit = require('../interactionGuvenligi');
const { hosgeldinAyarlariniNormallestir, rolIdleriniNormallestir, tagAyarlariniNormallestir } = require('../rolAyarlari');
const { rolBaglaminiGetir, guvenliRoluBul } = require('../rolGuvenligi');
const { modulYetkisiVar, erisimRedMesaji } = require('../yonetimYetkisi');
const { EMOJILER, btnEmoji } = require('../emojiler');
const ALANLAR = { uye: 'uyeRolIds', bot: 'botRolIds' };
function coz(id) {
    if (id === 'ayar_hg_uye_rol') return ['uye', 'ekle', 0];
    if (id === 'ayar_hg_bot_rol') return ['bot', 'ekle', 0];
    const m = /^ayar_hg_otorol:(uye|bot):(sayfa|ekle|cikar|temizle):(\d+)$/.exec(id);
    return m ? [m[1], m[2], Number(m[3])] : null;
}
async function paneliGoster(i, tur, sayfa = 0) {
    const a = await db.veriyiGetir(i.guild.id);
    if (!modulYetkisiVar(i, a, 'hosgeldin')) return yanit.guvenliHataYaniti(i, erisimRedMesaji('hosgeldin'));
    const roller = hosgeldinAyarlariniNormallestir(a)[ALANLAR[tur]];
    const toplamSayfa = Math.max(1, Math.ceil(roller.length / 25));
    sayfa = Math.max(0, Math.min(toplamSayfa - 1, sayfa));
    const gorunen = roller.slice(sayfa * 25, (sayfa + 1) * 25);
    const id = (islem, p = sayfa) => `ayar_hg_otorol:${tur}:${islem}:${p}`;
    const rows = [new ActionRowBuilder().addComponents(new RoleSelectMenuBuilder()
        .setCustomId(id('ekle')).setPlaceholder('Rol ekle (sonra tekrar ekleyebilirsiniz)').setMinValues(1).setMaxValues(25))];
    if (gorunen.length) rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder()
        .setCustomId(id('cikar')).setPlaceholder('Bu sayfadan çıkarılacak rolleri seçin').setMinValues(1).setMaxValues(gorunen.length)
        .addOptions(gorunen.map(r => ({ label: (i.guild.roles.cache.get(r)?.name || `Silinmiş rol: ${r}`).slice(0, 100), value: r })))));
    rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(id('sayfa', Math.max(0, sayfa - 1))).setLabel('Önceki').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary).setDisabled(sayfa === 0),
        new ButtonBuilder().setCustomId(id('sayfa', sayfa + 1)).setLabel('Sonraki').setEmoji(btnEmoji(EMOJILER.sag_ok)).setStyle(ButtonStyle.Secondary).setDisabled(sayfa + 1 >= toplamSayfa),
        new ButtonBuilder().setCustomId(id('temizle')).setLabel('Listeyi Temizle').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger).setDisabled(!roller.length),
        new ButtonBuilder().setCustomId('ayar_hg_ana_sayfa').setLabel('Hoş Geldin Paneli').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary)));
    return yanit.yanitiDuzenle(i, { content: null, embeds: [new EmbedBuilder().setColor('#8b5cf6')
        .setTitle(`${tur === 'uye' ? 'İnsan' : 'Bot'} Otorolleri`)
        .setDescription(`Toplam: **${roller.length}** rol • Sayfa **${sayfa + 1}/${toplamSayfa}**\n\n${gorunen.length ? gorunen.map(r => `<@&${r}>`).join('\n') : 'Henüz rol eklenmedi.'}\n\nTek seferde 25 rol seçilebilir; toplam liste için bu sınır uygulanmaz. Liste değişiklikleri bundan sonra katılan üyelere uygulanır.`)],
        components: rows, allowedMentions: { parse: [] } });
}
async function etkilesimiIsle(i) {
    await yanit.ackDogrula(i);
    const rota = coz(i.customId);
    if (!rota || !i.guild || i.guildId !== i.guild.id) return yanit.guvenliHataYaniti(i, `${EMOJILER.ret} Otorol paneli geçersiz.`);
    const [tur, islem, sayfa] = rota;
    if (!modulYetkisiVar(i, await db.veriyiGetir(i.guild.id), 'hosgeldin')) return yanit.guvenliHataYaniti(i, erisimRedMesaji('hosgeldin'));
    if (islem === 'sayfa') return paneliGoster(i, tur, sayfa);
    let ids = rolIdleriniNormallestir(i.values || []), reddedilen = 0;
    if (['ekle', 'cikar'].includes(islem) && (!ids.length || (i.values || []).length > 25)) return yanit.guvenliHataYaniti(i, `${EMOJILER.ret} Her seçimde 1–25 rol kullanın. Listeye tekrar ekleme yapabilirsiniz.`);
    if (islem === 'ekle') {
        if (!i.isRoleSelectMenu()) return yanit.guvenliHataYaniti(i, `${EMOJILER.ret} Rol seçimi bekleniyor.`);
        const baglam = await rolBaglaminiGetir(i.guild);
        const uygun = ids.filter(id => guvenliRoluBul(i.guild, id, baglam));
        reddedilen = ids.length - uygun.length; ids = uygun;
    }
    await db.ayarlariGuncelle(i.guild.id, a => {
        if (!modulYetkisiVar(i, a, 'hosgeldin')) throw new Error('Otorol modül yetkisi değişti.');
        a.hosgeldin = hosgeldinAyarlariniNormallestir(a);
        const alan = ALANLAR[tur], mevcut = a.hosgeldin[alan];
        if (islem === 'ekle') {
            const tag = tagAyarlariniNormallestir(a.tag);
            const ayrilmis = new Set([tag.rolId, ...Object.values(tag.verilenRoller).flat()]);
            const uygun = ids.filter(id => !ayrilmis.has(id));
            reddedilen += ids.length - uygun.length;
            a.hosgeldin[alan] = [...new Set([...mevcut, ...uygun])];
        } else if (islem === 'cikar') a.hosgeldin[alan] = mevcut.filter(id => !ids.includes(id));
        else if (islem === 'temizle') a.hosgeldin[alan] = [];
    });
    if (reddedilen) await yanit.ekYanit(i, { content: `${EMOJILER.uyari} ${reddedilen} rol geçersiz, yönetilemez veya Tag sistemine ayrılmış olduğu için eklenmedi. Diğer geçerli roller korundu.`, flags: 64 });
    return paneliGoster(i, tur, sayfa);
}
module.exports = { coz, paneliGoster, etkilesimiIsle };
