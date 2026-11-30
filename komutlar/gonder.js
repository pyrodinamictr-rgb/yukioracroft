const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER, btnEmoji } = require('../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('gonder')
        .setDescription('Başka bir oyuncuya güvenli bir şekilde para transferi yaparsınız.')
        .setDMPermission(false)
        .addUserOption(option =>
            option.setName('kisi')
                .setDescription('Parayı kime göndereceksin?')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('miktar')
                .setDescription('Gönderilecek miktar (Eksi değer girilemez)')
                .setRequired(true)
                .setMinValue(1)), // SIFIR VE EKSİ PARA GÖNDERİMİNİ DİREKT ENGELLER!

    async execute(interaction) {
        const hedef = interaction.options.getUser('kisi');
        const miktar = interaction.options.getInteger('miktar');
        const guildId = interaction.guild.id;
        const gonderen = interaction.user;

        // 1. Mantık ve Kötüye Kullanım Kontrolleri
        if (!hedef) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen para göndermek istediğiniz kullanıcıyı etiketleyin! Örnek: \`.gonder @kullanıcı 100\` veya \`.gonder @kullanıcı all\``,
                flags: 64
            });
        }
        if (miktar === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Cüzdanınızda transfer edilecek hiç para (**0 USDT**) bulunmuyor!`,
                flags: 64
            });
        }
        if (!miktar || miktar <= 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Lütfen geçerli bir miktar girin! Örnek: \`.gonder @kullanıcı 100\``,
                flags: 64
            });
        }
        if (hedef.id === gonderen.id) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Kendinize para gönderemezsiniz, parayı cepleriniz arasında taşımak sayılmaz!`, flags: 64 });
        }
        if (hedef.bot) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Botların paraya ihtiyacı yoktur!`, flags: 64 });
        }

        await yanitSozlesmesi.ackDogrula(interaction);

        // 2. Bakiyeyi Kontrol Et
        const [gonderenVerisi] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, gonderen.id]);
        const bakiye = gonderenVerisi.length > 0 && gonderenVerisi[0].bakiye ? String(gonderenVerisi[0].bakiye) : '0';

        if (BigInt(bakiye) < BigInt(miktar)) {
            return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.hata} Yetersiz bakiye! ${EMOJILER.usdt} **${miktar}** para göndermek istiyorsun ama cüzdanında sadece ${EMOJILER.usdt} **${bakiye}** var.`);
        }

        // 3. Onay Menüsünü Oluştur
        const embed = new EmbedBuilder()
            .setColor('#f39c12')
            .setTitle(`${EMOJILER.cuzdan} Para & Varlık Transferi Onayı`)
            .setDescription(`Sevgili **${gonderen.displayName || gonderen.username}**,\n\n<@${hedef.id}> adlı kullanıcıya ${EMOJILER.usdt} **${Number(miktar).toLocaleString('tr-TR')}** USDT transfer etmek üzeresin.\n\n${EMOJILER.ok_mor} *Bu işlemi onaylıyor musun?*`)
            .setFooter({ text: 'Yukiora Tech' });

        const onayButonu = new ButtonBuilder()
            .setCustomId('onay_ver')
            .setLabel('Onayla ve Gönder')
            .setEmoji(btnEmoji(EMOJILER.onay))
            .setStyle(ButtonStyle.Success);

        const iptalButonu = new ButtonBuilder()
            .setCustomId('iptal_et')
            .setLabel('İptal')
            .setEmoji(btnEmoji(EMOJILER.ret))
            .setStyle(ButtonStyle.Danger);

        const row = new ActionRowBuilder().addComponents(onayButonu, iptalButonu);

        const mesaj = await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [row] });

        // 4. Güvenli Buton Dinleyicisi (Sadece komutu yazan kişi basabilir)
        const filter = i => i.user.id === gonderen.id;
        if (!mesaj) return;
        const collector = mesaj.createMessageComponentCollector({ filter, componentType: ComponentType.Button, time: 60000 });

        const oturum = yanitSozlesmesi.collectorOturumu({
            interaction, message: mesaj, userId: gonderen.id,
            filter: i => ['onay_ver', 'iptal_et'].includes(i.customId), time: 60000, once: true
        });
        yanitSozlesmesi.collectorBagla(collector, oturum, async i => {
            if (i.customId === 'onay_ver') {
                collector.stop('processing');
                await yanitSozlesmesi.ackDogrula(i);

                try {
                    const sonuc = await db.withTransaction(async connection => {
                        const kilitSirasi = [gonderen.id, hedef.id].sort();
                        const [hesaplar] = await connection.execute(
                            `SELECT user_id, bakiye
                             FROM ekonomi_sistemi
                             WHERE guild_id = ? AND user_id IN (?, ?)
                             ORDER BY user_id
                             FOR UPDATE`,
                            [guildId, kilitSirasi[0], kilitSirasi[1]]
                        );

                        const gonderenHesabi = hesaplar.find(hesap => hesap.user_id === gonderen.id);
                        const guncelBakiye = BigInt(gonderenHesabi?.bakiye || '0');
                        if (guncelBakiye < BigInt(miktar)) {
                            return { basarili: false, guncelBakiye: guncelBakiye.toString() };
                        }

                        const [eksiltme] = await connection.execute(
                            `UPDATE ekonomi_sistemi
                             SET bakiye = bakiye - ?
                             WHERE guild_id = ? AND user_id = ? AND bakiye >= ?`,
                            [miktar, guildId, gonderen.id, miktar]
                        );
                        if (eksiltme.affectedRows !== 1) {
                            return { basarili: false, guncelBakiye: guncelBakiye.toString() };
                        }

                        await db.bakiyeEkle(connection, guildId, hedef.id, miktar);

                        return { basarili: true };
                    });

                    if (!sonuc.basarili) {
                        return yanitSozlesmesi.yanitiDuzenle(interaction, {
                            content: `${EMOJILER.ret} İşlem reddedildi: Güncel bakiyen **${EMOJILER.para} ${sonuc.guncelBakiye}**.`,
                            embeds: [],
                            components: []
                        });
                    }

                    const basariEmbed = new EmbedBuilder()
                        .setColor('#2ecc71')
                        .setTitle(`${EMOJILER.onay} Transfer Başarıyla Tamamlandı!`)
                        .setDescription(`### ${EMOJILER.cuzdan} Varlık Transferi Gerçekleşti\n<@${gonderen.id}>, başarıyla <@${hedef.id}> kullanıcısına ${EMOJILER.usdt} **${Number(miktar).toLocaleString('tr-TR')}** USDT gönderdi!`)
                        .setFooter({ text: 'Yukiora Tech' });

                    return yanitSozlesmesi.yanitiDuzenle(interaction, { content: '', embeds: [basariEmbed], components: [] });
                } catch (error) {
                    console.error('[Transfer] Para transferi transaction hatası:', error);
                    return yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.hata} Transfer tamamlanamadı. Bakiyenizde değişiklik yapılmadı.`, embeds: [], components: [] });
                }

            } else if (i.customId === 'iptal_et') {
                collector.stop('cancelled');
                const iptalEmbed = new EmbedBuilder()
                    .setColor('#e74c3c')
                    .setTitle(`${EMOJILER.ret} Transfer İptal Edildi`)
                    .setDescription('Para gönderme işlemi tarafınızca iptal edildi. Paranız cüzdanınızda güvende.')
                    .setFooter({ text: 'Yukiora Tech' });

                await yanitSozlesmesi.ackDogrula(i);
                await yanitSozlesmesi.yanitiDuzenle(i, { embeds: [iptalEmbed], components: [] });
            }
        });

        // 5. Zaman Aşımı Kontrolü (Kullanıcı AFK kalırsa)
        yanitSozlesmesi.collectorSonlaninca(collector, oturum, async (collected, reason) => {
            if (reason === 'time') {
                const zamanAsimiEmbed = new EmbedBuilder()
                    .setColor('#7f8c8d') // Gri
                    .setTitle(`${EMOJILER.yukleniyor} Transfer Zaman Aşımı`)
                    .setDescription('60 saniye boyunca herhangi bir seçim yapmadığınız için işlem otomatik iptal edildi.')
                    .setFooter({ text: 'Yukiora Tech' });

                try {
                    await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [zamanAsimiEmbed], components: [] });
                } catch (error) {
                    console.error('[Transfer] Zaman aşımı mesajı güncellenemedi:', error);
                }
            }
        });
    }
};
