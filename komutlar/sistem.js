const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sistem')
        .setDescription('Sunucu yöneticilerine özel ekonomi ve eşya kontrol sistemi.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

        // PARA GÖNDERME
        .addSubcommand(sub =>
            sub.setName('gonder')
                .setDescription('Bir kullanıcıya sistemden karşılıksız para gönderir.')
                .addUserOption(opt => opt.setName('kisi').setDescription('Para gönderilecek kişi').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Miktar').setRequired(true).setMinValue(1))
        )

        // EŞYA/KASA HEDİYE ETME (İsim ile arar)
        .addSubcommand(sub =>
            sub.setName('hediye')
                .setDescription('Sistemden bir kullanıcıya eşya/kasa hediye eder.')
                .addUserOption(opt => opt.setName('kisi').setDescription('Eşya verilecek kişi').setRequired(true))
                .addStringOption(opt => opt.setName('esya_adi').setDescription('Eşyanın marketteki tam adı').setRequired(true))
                .addIntegerOption(opt => opt.setName('miktar').setDescription('Kaç adet?').setRequired(true).setMinValue(1))
        )

        // YENİ EŞYA OLUŞTURMA
        .addSubcommand(sub =>
            sub.setName('esya_ekle')
                .setDescription('Veritabanına (Markete) yepyeni bir eşya veya kasa ekler.')
                .addStringOption(opt => opt.setName('esya_id').setDescription('Benzersiz ID (Boşluksuz, küçük harf. Örn: altin_yuzuk)').setRequired(true))
                .addStringOption(opt => opt.setName('isim').setDescription('Market Vitrin Adı (Örn: Altın Yüzük)').setRequired(true))
                .addIntegerOption(opt => opt.setName('fiyat').setDescription('Market Satış Fiyatı').setRequired(true).setMinValue(1))
                .addStringOption(opt => opt.setName('aciklama').setDescription('Eşyanın açıklaması').setRequired(true))
                .addStringOption(opt => opt.setName('motor').setDescription('Bu eşyanın türü nedir?').setRequired(true).addChoices(
                    { name: 'Kasa (Açılabilir)', value: 'kasa' },
                    { name: 'Normal (Koleksiyon/Ticaret)', value: 'normal' }
                ))
        ),

    async execute(interaction) {
        const altKomut = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        await yanitSozlesmesi.ackDogrula(interaction);

        // ÇEKİRDEK SİSTEM VE MODÜL DURUM RAPORU (Components V2)
        if (!altKomut || altKomut === 'durum' || altKomut === 'core' || altKomut === 'status') {
            const core = require('../sistemler/core/CoreManager.js');
            const { COLORS, getEmoji, renderProgressBar, buildV2Payload } = require('../sistemler/tasarim/designSystem.js');
            const saglik = await core.health();
            const moduller = saglik.modules || [];

            const modulMetinleri = moduller.map(m =>
                `> ${m.enabled ? getEmoji('status.online') : getEmoji('status.offline')} **${m.name}** (\`${m.id}\`) • Öncelik: \`${m.priority}\``
            ).join('\n') || '> *Kayıtlı modül bulunamadı.*';

            const heapRatio = Math.min(1, Math.max(0, (saglik.memory.heapUsedMb || 1) / Math.max(1, saglik.memory.rssMb || saglik.memory.heapTotalMb || 256)));
            const ramBar = renderProgressBar(heapRatio, { segments: 10, theme: 'ice' });

            const v2Payload = buildV2Payload({
                accentColor: COLORS.YUKIORA_PURPLE,
                headerMarkdown: `### ${getEmoji('brand.yukiora')} Yukiora Enterprise Core & Modül Merkezi\n${getEmoji('status.verified')} **Durum:** \`OPERATIONAL\`  •  CircuitBreaker Korumalı Non-Blocking Mimari`,
                blocks: [
                    { separator: true },
                    { text: `**${getEmoji('tech.server')} Yüklü Sistem Modülleri (${moduller.length})**\n${modulMetinleri}` },
                    { separator: true },
                    {
                        text: [
                            `**${getEmoji('ui.statistics')} Bellek & Performans**`,
                            `> ${ramBar} Heap \`${saglik.memory.heapUsedMb} MB\` / RSS \`${saglik.memory.rssMb} MB\``,
                            `> ${getEmoji('ui.clock')} **Çalışma Süresi:** \`${Math.floor(saglik.uptime / 60)} dakika\``
                        ].join('\n')
                    }
                ],
                footerMarkdown: `-${getEmoji('tech.developer')} Yukiora Core Manager`
            });

            return yanitSozlesmesi.yanitiDuzenle(interaction, v2Payload);
        }

        // SİSTEMDEN PARA GÖNDERME
        if (altKomut === 'gonder') {
            const hedef = interaction.options.getUser('kisi');
            const miktar = interaction.options.getInteger('miktar');
            if (!hedef) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Lütfen bir kullanıcı etiketleyin!`);
            if (hedef.bot) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Botlara sistemden müdahale edilemez!`);
            if (!miktar || miktar <= 0) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Lütfen geçerli bir miktar girin!`);

            try {
                await db.withTransaction(async connection => {
                    await connection.execute(
                        'SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
                        [guildId, hedef.id]
                    );
                    await db.bakiyeEkle(connection, guildId, hedef.id, miktar);
                });
            } catch (error) {
                console.error('[Sistem] Yönetici para verme transaction hatası:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Para verilemedi; bakiye değişikliği geri alındı.`);
            }

            const embed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle(`${EMOJILER.cark} Sistem Transferi Başarılı!`)
                .setDescription(`Yönetici <@${interaction.user.id}>, <@${hedef.id}> adlı kullanıcıya sistemden **${EMOJILER.para} ${miktar}** para gönderdi!`)
                .setFooter({ text: 'Yukiora Tech' });

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // SİSTEMDEN EŞYA / KASA HEDİYE ETME
        else if (altKomut === 'hediye') {
            const hedef = interaction.options.getUser('kisi');
            const esyaAdi = interaction.options.getString('esya_adi');
            const miktar = interaction.options.getInteger('miktar');
            if (!hedef) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Lütfen bir kullanıcı etiketleyin!`);
            if (hedef.bot) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Botlara eşya verilemez!`);
            if (!esyaAdi) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Lütfen eşya adını belirtin!`);
            if (!miktar || miktar <= 0) return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Lütfen geçerli bir miktar girin!`);

            let esya;
            try {
                esya = await db.withTransaction(async connection => {
                    const [esyaSorgu] = await connection.execute(
                        'SELECT * FROM market_esyalari WHERE isim = ? AND guild_id = ? FOR UPDATE',
                        [esyaAdi, guildId]
                    );
                    if (esyaSorgu.length === 0) return null;

                    const secilenEsya = esyaSorgu[0];
                    const ayarlarData = typeof secilenEsya.ayarlar === 'object'
                        ? JSON.stringify(secilenEsya.ayarlar)
                        : (secilenEsya.ayarlar || '{}');

                    await connection.execute(
                        `SELECT id FROM envanter_sistemi
                         WHERE guild_id = ? AND user_id = ? AND esya_id = ?
                         FOR UPDATE`,
                        [guildId, hedef.id, secilenEsya.esya_id]
                    );
                    await connection.execute(
                        `INSERT INTO envanter_sistemi
                            (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
                         VALUES (?, ?, ?, ?, ?, ?, ?)
                         ON DUPLICATE KEY UPDATE miktar = miktar + VALUES(miktar)`,
                        [guildId, hedef.id, secilenEsya.esya_id, secilenEsya.motor_tipi, secilenEsya.isim, ayarlarData, miktar]
                    );
                    return secilenEsya;
                });
            } catch (error) {
                console.error('[Sistem] Yönetici eşya verme transaction hatası:', error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Eşya verilemedi; envanter değişikliği geri alındı.`);
            }

            if (!esya) {
                return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Market kayıtlarında **${esyaAdi}** adında bir eşya bulunamadı! Lütfen eşyanın adını tam olarak yazdığınızdan emin olun.`);
            }

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.hediye} Sistem Hediyesi!`)
                .setDescription(`Yönetici <@${interaction.user.id}>, <@${hedef.id}> adlı kullanıcıya **${miktar}x ${esya.isim}** hediye etti!`)
                .setFooter({ text: 'Yukiora Tech' });

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        }

        // YENİ EŞYA OLUŞTURMA
        else if (altKomut === 'esya_ekle') {
            const esyaId = interaction.options.getString('esya_id');
            const isim = interaction.options.getString('isim');
            const fiyat = interaction.options.getInteger('fiyat');
            const motor = interaction.options.getString('motor');
            const aciklama = interaction.options.getString('aciklama');

            let ayarlar = "{}";
            if (motor === 'kasa') {
                ayarlar = JSON.stringify({ icerik: [] });
            }

            try {
                await db.pool.query(
                    'INSERT INTO market_esyalari (guild_id, esya_id, isim, aciklama, fiyat, motor_tipi, ayarlar) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [guildId, esyaId, isim, aciklama, fiyat, motor, ayarlar]
                );

                const embed = new EmbedBuilder()
                    .setColor('#9b59b6')
                    .setTitle(`${EMOJILER.cark} Yeni Eşya Üretildi!`)
                    .setDescription(`**${isim}** başarıyla sisteme eklendi ve market raflarına yerleştirildi!\n\n${EMOJILER.kutu} **Kimlik:** \`${esyaId}\`\n${EMOJILER.para} **Fiyat:** ${EMOJILER.para} ${fiyat}\n${EMOJILER.cark} **Tür:** ${motor}`)
                    .setFooter({ text: 'Yukiora Tech' });

                return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
            } catch (error) {
                if (error.code === 'ER_DUP_ENTRY') {
                    return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Bu \`esya_id\` zaten markette mevcut! Lütfen farklı bir benzersiz kimlik belirleyin.`);
                }
                console.error(error);
                return yanitSozlesmesi.yanitiDuzenle(interaction, `${EMOJILER.ret} Eşya veritabanına eklenirken beklenmedik bir hata oluştu.`);
            }
        }
    }
};
