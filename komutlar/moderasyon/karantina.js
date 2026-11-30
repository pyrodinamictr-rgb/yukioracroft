const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { karantinayaAl, karantinadanCikar, karantinaIzinleriniSenkronizeEt, karantinaPaneliGonder, KARANTINA_ROL_ID, KARANTINA_KANAL_ID } = require('../../sistemler/karantinaMotoru.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('karantina')
        .setDescription('Bir üyeyi karantinaya alır veya karantinadan çıkarır.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers | PermissionFlagsBits.ManageRoles)
        .addSubcommand(subcommand =>
            subcommand
                .setName('uygula')
                .setDescription('Üyenin rollerini güvenli biçimde saklayıp karantina rolünü verir.')
                .addUserOption(option =>
                    option.setName('kisi').setDescription('Karantinaya alınacak üye.').setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep').setDescription('Karantina sebebi.').setMaxLength(400).setRequired(false)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('kaldir')
                .setDescription('Üyeyi karantinadan çıkarıp kayıtlı rollerini geri verir.')
                .addUserOption(option =>
                    option.setName('kisi').setDescription('Karantinası kaldırılacak üye.').setRequired(true))
                .addStringOption(option =>
                    option.setName('sebep').setDescription('Karantinayı kaldırma sebebi.').setMaxLength(400).setRequired(false))),

    async execute(interaction) {
        const gerekliYetkiler = [PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageRoles];
        const isOwner = interaction.user.id === interaction.guild.ownerId;
        const hasPerms = interaction.member.permissions.has(gerekliYetkiler) || interaction.member.permissions.has(PermissionFlagsBits.Administrator) || isOwner;

        if (!hasPerms) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu işlem için **Üyeleri Yönet** veya **Rolleri Yönet** yetkileri gerekir.`, flags: 64 });
        }

        // Karantina izin senkronizasyonu veya mazeret paneli komutu (.karantina senkron / .karantina panel)
        const rawFirst = interaction.args?.[0]?.toLowerCase();
        if (['panel', 'mazeret', 'panel-gonder', 'panelgonder'].includes(rawFirst)) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const hedefKanal = interaction.guild.channels.cache.get(KARANTINA_KANAL_ID)
                || await interaction.guild.channels.fetch(KARANTINA_KANAL_ID).catch(() => null)
                || interaction.channel;
            await karantinaPaneliGonder(hedefKanal);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} **Karantina & Mazeret Paneli** <#${hedefKanal.id}> kanalına gönderildi!`
            });
        }
        if (['senkron', 'sync', 'duzelt', 'düzelt', 'yenile'].includes(rawFirst)) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const res = await karantinaIzinleriniSenkronizeEt(interaction.guild);
            if (!res.basarili) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Karantina izin senkronizasyonu başarısız: ${res.sebep}` });
            }
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.onay} **Karantina izinleri başarıyla senkronize edildi!**\n> ${EMOJILER.kalkan || '🛡️'} **${res.basariliKanalSayisi}** kanal izole edildi (Karantina kanalı hariç tüm kanallarda görme/yazma engellendi).`
            });
        }

        // Hedef üyeyi bul (Önbellek + API fetch fallback)
        let hedefUye = interaction.options?.getMember?.('kisi');
        if (!hedefUye) {
            let hedefId = null;
            const userObj = interaction.options?.getUser?.('kisi');
            if (userObj?.id) {
                hedefId = userObj.id;
            } else if (interaction.args && interaction.args.length > 0) {
                for (const arg of interaction.args) {
                    const temiz = arg.replace(/[<@!>]/g, '').trim();
                    if (/^\d{17,20}$/.test(temiz)) {
                        hedefId = temiz;
                        break;
                    }
                }
            }
            if (hedefId) {
                hedefUye = await interaction.guild.members.fetch(hedefId).catch(() => null);
            }
        }

        if (!hedefUye) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir kullanıcı belirtin!\n> **Kullanım:** \`.karantina @üye [sebep]\` veya \`.karantina kaldir @üye [sebep]\``,
                flags: 64
            });
        }

        if (hedefUye.id === interaction.user.id) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Kendi karantina durumunuzu değiştiremezsiniz.`, flags: 64 });
        }
        if (hedefUye.id === interaction.guild.ownerId || hedefUye.user.bot) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Sunucu sahibi veya bot hesapları bu işlem için hedeflenemez.`, flags: 64 });
        }
        if (!isOwner && interaction.member.roles.highest.comparePositionTo(hedefUye.roles.highest) <= 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Hedef kullanıcının en yüksek rolü sizin rolünüze eşit veya daha yüksek.`, flags: 64 });
        }

        let rawSub = null;
        try { rawSub = interaction.options.getSubcommand(); } catch {}
        if (!rawSub && interaction.args) {
            const first = interaction.args[0]?.toLowerCase();
            if (['kaldir', 'kaldır', 'unban', 'af', 'cikar', 'çıkar'].includes(first)) {
                rawSub = 'kaldir';
            }
        }
        const altKomut = (rawSub === 'kaldir' || rawSub === 'kaldır') ? 'kaldir' : 'uygula';

        let sebep = interaction.options?.getString?.('sebep');
        if (!sebep && interaction.args) {
            const kalanlar = interaction.args.filter((a, idx) => {
                const low = a.toLowerCase();
                if (['kaldir', 'kaldır', 'unban', 'af', 'cikar', 'çıkar', 'uygula'].includes(low) && idx <= 1) return false;
                const temiz = a.replace(/[<@!>]/g, '').trim();
                if (/^\d{17,20}$/.test(temiz)) return false;
                return true;
            });
            if (kalanlar.length > 0) {
                sebep = kalanlar.join(' ');
            }
        }
        sebep = sebep || (altKomut === 'uygula' ? 'Yetkili tarafından karantinaya alındı.' : 'Yetkili tarafından karantina kaldırıldı.');

        await yanitSozlesmesi.ackDogrula(interaction);

        if (altKomut === 'uygula') {
            const ayarlar = await db.veriyiGetir(interaction.guild.id);
            const karantinaRolId = ayarlar.karantinaRolId || KARANTINA_ROL_ID;
            if (!karantinaRolId) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Ayar panelinden bir karantina rolü seçilmemiş.` });
            }

            const sonuc = await karantinayaAl(hedefUye, {
                jailRoleId: karantinaRolId,
                baslatanId: interaction.user.id,
                sebep
            });
            if (sonuc.zatenKarantinada) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.uyari} ${hedefUye} zaten karantinada.` });
            }
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} ${hedefUye} karantinaya alındı ve önceki rolleri güvenli biçimde kaydedildi.` });
        }

        const sonuc = await karantinadanCikar(hedefUye, {
            kaldiranId: interaction.user.id,
            sebep
        });
        if (sonuc.karantinadaDegil) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.uyari} ${hedefUye} için etkin bir karantina kaydı bulunamadı.` });
        }

        const atlananBilgisi = sonuc.atlananRoller.length > 0
            ? ` Silinmiş veya botun yönetemediği **${sonuc.atlananRoller.length}** rol geri yüklenemedi.`
            : '';
        return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.onay} ${hedefUye} karantinadan çıkarıldı ve kayıtlı rolleri geri verildi.${atlananBilgisi}` });
    }
};
