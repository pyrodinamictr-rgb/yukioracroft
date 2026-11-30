const yanitSozlesmesi = require('../interactionGuvenligi.js');
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const fs = require('fs');
const path = require('path');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');

function opsiyonelModalAlani(interaction, customId) {
    const alan = interaction.fields?.fields?.get(customId);
    return typeof alan?.value === 'string' ? alan.value : null;
}

async function itemlerPaneliniGoster(interaction) {
    try {
        let esyalar = [];
        try {
            const [sonuc] = await db.pool.query('SELECT * FROM market_esyalari WHERE guild_id = ?', [interaction.guild.id]);
            esyalar = sonuc;
        } catch (err) {
            console.error('[HATA - ekonomiMotoru eşya listesi]', err);
            throw err;
        }

        let metin = 'Sunucunuzda bulunan tüm eşyalar ve altyapıları:\n\n';
        if (esyalar.length === 0) {
            metin += '*Henüz kayıtlı hiç eşya yok.*';
        } else {
            esyalar.forEach(e => {
                const guvenliId = e.esya_id || e.id;
                metin += `${EMOJILER.elmas} **${e.isim}** (Fiyat: ${EMOJILER.altin} ${e.fiyat}) | Şablon: *${e.motor_tipi}* | ID: \`${guvenliId}\`\n`;
            });
        }

        const embed = new EmbedBuilder().setColor('#3498db').setTitle(`${EMOJILER.kutu} Sunucu Eşya ve Kasa Yönetimi`).setDescription(metin).setFooter({ text: 'Yukiora Tech' });

        const butonlar1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ekonomi_item_uret_menu').setLabel('Üret').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ekonomi_item_duzenle_secim').setLabel('Düzenle').setEmoji(btnEmoji(EMOJILER.duyuru)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ekonomi_item_sil_secim').setLabel('Sil').setEmoji(btnEmoji(EMOJILER.cop || EMOJILER.ret)).setStyle(ButtonStyle.Danger)
        );
        const butonlar2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ayar_ekonomi_ana_sayfa').setLabel('Ekonomi Paneline Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
        );

        const mesajVerisi = { embeds: [embed], components: [butonlar1, butonlar2], content: '' };

        if (interaction.replied || interaction.deferred) {
            return await yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
        } else if (interaction.isButton?.() || interaction.isStringSelectMenu?.() || interaction.isModalSubmit?.()) {
            return await yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
        } else {
            return await guvenliEtkilesimYaniti(interaction, { ...mesajVerisi, flags: 64 });
        }
    } catch (error) {
        console.error('[HATA - sistemler/ayar_motorlari/ekonomiMotoru.js:panel]', error);
        if (interaction.deferred || interaction.replied) {
            return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Panel yüklenirken bir veritabanı hatası oluştu.`, components: [], embeds: [] });
        } else {
            return await guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Panel yüklenirken bir veritabanı hatası oluştu.`, flags: 64 });
        }
    }
}

module.exports = {
    async panelAc(interaction) {
        return itemlerPaneliniGoster(interaction);
    },

    async altMenuyuGoster(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);
        if (ayarlar.ekonomi?.aktif === false) {
            return guvenliEtkilesimYaniti(interaction, {
                content: `${EMOJILER.ret} Ekonomi sistemi kapalı. Önce Ekonomi Ayarları sayfasından sistemi açın.`,
                flags: 64
            });
        }

        const ekonomiButonlari = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ayar_motor_buton_gunluk').setLabel('Günlük Ödül Limitleri').setEmoji(btnEmoji(EMOJILER.para)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ayar_motor_buton_kasalar').setLabel('Kasa Yönetimi').setEmoji(btnEmoji(EMOJILER.kutu)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('Eşyalar').setEmoji(btnEmoji(EMOJILER.elmas)).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ayar_ekonomi_ana_sayfa').setLabel('Geri Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle(`${EMOJILER.altin} Ekonomi Motoru Yapılandırması`)
            .setDescription('Sunucunuzun şans kasalarını, günlük ödüllerini ve eşya altyapılarını aşağıdaki butonlar aracılığıyla yönetebilirsiniz.')
            .setFooter({ text: 'Yukiora Tech' });

        if (interaction.replied || interaction.deferred) await yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed], components: [ekonomiButonlari], content: '' });
        else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, { embeds: [embed], components: [ekonomiButonlari], content: '' });
    },

    async etkilesimiIsle(interaction) {
        const modalAcilacakMi = interaction.isModalSubmit() ||
            (interaction.isButton() && interaction.customId === 'ayar_motor_buton_gunluk') ||
            (interaction.isStringSelectMenu() && interaction.customId === 'ekonomi_sablon_secim') ||
            (interaction.isStringSelectMenu() && interaction.customId === 'ekonomi_item_duzenle_onay');

        if (!modalAcilacakMi) {
            await yanitSozlesmesi.ackDogrula(interaction);
        }

        try {
            const sistemAyarlari = await db.veriyiGetir(interaction.guild.id);
            if (sistemAyarlari.ekonomi?.aktif === false) {
                return guvenliEtkilesimYaniti(interaction, {
                    content: `${EMOJILER.ret} Ekonomi sistemi kapalıyken bu ayarlar değiştirilemez.`,
                    flags: 64
                });
            }

            if (interaction.isButton()) {
                if (interaction.customId === 'ayar_motor_buton_gunluk') {
                    const ayarlar = await db.veriyiGetir(interaction.guild.id);
                    const modal = new ModalBuilder().setCustomId('ayar_modal_ekonomi_gunluk').setTitle('Günlük Ödül Limitleri');
                    modal.addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('min_odul').setLabel('En Az Çıkacak Para').setStyle(TextInputStyle.Short).setValue(String(ayarlar.ekonomi?.gunlukMin || 50)).setRequired(true)),
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('max_odul').setLabel('En Fazla Çıkacak Para').setStyle(TextInputStyle.Short).setValue(String(ayarlar.ekonomi?.gunlukMax || 150)).setRequired(true))
                    );
                    return await yanitSozlesmesi.modalGoster(interaction, modal);
                }
                if (interaction.customId === 'ayar_motor_buton_esyalar') return await itemlerPaneliniGoster(interaction);
            }

            if (interaction.isModalSubmit() && interaction.customId === 'ayar_modal_ekonomi_gunluk') {
                await yanitSozlesmesi.ackDogrula(interaction);
                const minOdul = parseInt(interaction.fields.getTextInputValue('min_odul'), 10);
                const maxOdul = parseInt(interaction.fields.getTextInputValue('max_odul'), 10);

                if (isNaN(minOdul) || isNaN(maxOdul) || minOdul < 0 || maxOdul < minOdul) {
                    return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Günlük ödül aralığı geçersiz. En fazla değer, en az değerden küçük olamaz.`, flags: 64 });
                }

                const ayarlar = await db.veriyiGetir(interaction.guild.id);
                if (!ayarlar.ekonomi) ayarlar.ekonomi = {};
                ayarlar.ekonomi.gunlukMin = minOdul;
                ayarlar.ekonomi.gunlukMax = maxOdul;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
                return this.altMenuyuGoster(interaction);
            }

            if (interaction.customId === 'ekonomi_item_uret_menu') {
                let secenekler = [];
                try {
                    const esyalarDizini = path.join(__dirname, '../../esyalar');
                    if (fs.existsSync(esyalarDizini)) {
                        secenekler = fs.readdirSync(esyalarDizini).filter(d => path.extname(d).toLowerCase() === '.js' && d !== 'kasa.js').map(d => {
                            try {
                                const m = require(`../../esyalar/${d}`);
                                const dosyaAdi = d.replace('.js', '');
                                if (m.id && m.isim) return { label: m.isim.substring(0, 99), value: dosyaAdi, description: (m.aciklama || '').substring(0, 99) };
                            } catch(e) { return null; }
                        }).filter(Boolean);
                    }
                } catch (error) {
                    console.error('[HATA - ekonomiMotoru şablon listesi]', error);
                    throw error;
                }

                if (secenekler.length === 0) {
                    const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('Geri Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary));
                    return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} \`esyalar\` klasöründe hiç geçerli şablon bulunamadı!`, embeds: [], components: [iptal] });
                }

                const menu = new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ekonomi_sablon_secim').setPlaceholder('Eşyanın şablonunu seçin...').addOptions(secenekler.slice(0, 25)));
                const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('İptal').setEmoji(btnEmoji(EMOJILER.ret)).setStyle(ButtonStyle.Secondary));

                return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: 'Lütfen oluşturmak istediğiniz eşyanın **şablon türünü** seçin:', embeds: [], components: [menu, iptal] });
            }

            if (interaction.isStringSelectMenu() && interaction.customId === 'ekonomi_sablon_secim') {
                const motorId = interaction.values[0];
                let m;
                try { m = require(`../../esyalar/${motorId}.js`); } catch (error) {
                    console.error('[HATA - ekonomiMotoru şablon yükleme]', error);
                    return await guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Şablon bulunamadı!`, flags: 64 });
                }

                const modal = new ModalBuilder().setCustomId(`ekonomi_modal_kaydet_${motorId}`).setTitle(`Yeni: ${m.isim}`.substring(0, 45));

                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('isim').setLabel('Market Vitrin Adı (Emoji dahil)').setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('fiyat').setLabel('Market Fiyatı').setStyle(TextInputStyle.Short).setRequired(true))
                );

                let eklenebilenKutu = 2;
                if (m.ayarlarGUI && Array.isArray(m.ayarlarGUI)) {
                    m.ayarlarGUI.slice(0, 2).forEach(a => {
                        if (eklenebilenKutu < 5) {
                            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(`dinamik_${a.id}`).setLabel(a.isim).setStyle(a.tip === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true)));
                            eklenebilenKutu++;
                        }
                    });
                }

                if (eklenebilenKutu < 5) {
                    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('aciklama').setLabel('Eşya Açıklaması').setStyle(TextInputStyle.Paragraph).setRequired(true)));
                }

                return await yanitSozlesmesi.modalGoster(interaction, modal);
            }

            if (interaction.customId === 'ekonomi_item_duzenle_secim') {
                let esyalar = [];
                try {
                    const [sonuc] = await db.pool.query('SELECT esya_id, isim FROM market_esyalari WHERE guild_id = ?', [interaction.guild.id]);
                    esyalar = sonuc;
                } catch (error) {
                    console.error('[HATA - ekonomiMotoru düzenlenecek eşya listesi]', error);
                    throw error;
                }

                if (esyalar.length === 0) {
                    const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('Geri Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary));
                    return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Düzenlenebilecek hiç eşya yok.`, embeds: [], components: [iptal] });
                }

                const secenekler = esyalar.map(e => ({ label: e.isim.substring(0, 99), value: `z_duzenle_${e.esya_id}` })).slice(0, 25);
                const menu = new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ekonomi_item_duzenle_onay').setPlaceholder('Düzenlenecek eşyayı seçin...').addOptions(secenekler));
                const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('İptal').setEmoji(btnEmoji(EMOJILER.ret)).setStyle(ButtonStyle.Secondary));

                return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: 'Lütfen bilgilerini ve havuzunu güncellemek istediğiniz eşyayı seçin:', embeds: [], components: [menu, iptal] });
            }

            if (interaction.isStringSelectMenu() && interaction.customId === 'ekonomi_item_duzenle_onay') {
                const secilenEsyaId = interaction.values[0].replace('z_duzenle_', '');
                const [esyaVerisi] = await db.pool.query('SELECT * FROM market_esyalari WHERE esya_id = ? AND guild_id = ?', [secilenEsyaId, interaction.guild.id]);

                if (esyaVerisi.length === 0) return await guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Eşya bulunamadı!`, flags: 64 });
                const esya = esyaVerisi[0];

                let m;
                try {
                    m = require(`../../esyalar/${esya.motor_tipi}.js`);
                } catch(e) {
                    if (esya.motor_tipi === 'normal') {
                        m = { ayarlarGUI: [], aciklama: esya.aciklama || 'Koleksiyon/Ticaret eşyası' };
                    } else {
                        return await guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Şablon bulunamadı!`, flags: 64 });
                    }
                }

                let mevcutAyarlar = {};
                if (esya.ayarlar && typeof esya.ayarlar === 'object') {
                    mevcutAyarlar = esya.ayarlar;
                } else if (typeof esya.ayarlar === 'string') {
                    try {
                        mevcutAyarlar = JSON.parse(esya.ayarlar);
                    } catch (error) {
                        console.error('[Ekonomi Motoru] Eşya ayarları okunamadı:', error);
                    }
                }

                const modal = new ModalBuilder().setCustomId(`ekonomi_duzenle_kydt_${secilenEsyaId}_${esya.motor_tipi}`).setTitle(`Düzenle: ${esya.isim}`.substring(0, 45));

                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('isim').setLabel('Market Vitrin Adı').setStyle(TextInputStyle.Short).setValue(esya.isim).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('fiyat').setLabel('Market Fiyatı').setStyle(TextInputStyle.Short).setValue(esya.fiyat.toString()).setRequired(true))
                );

                let eklenebilenKutu = 2;
                if (m.ayarlarGUI && Array.isArray(m.ayarlarGUI)) {
                    m.ayarlarGUI.slice(0, 2).forEach(a => {
                        if (eklenebilenKutu < 5) {
                            const input = new TextInputBuilder().setCustomId(`dinamik_${a.id}`).setLabel(a.isim).setStyle(a.tip === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true);
                            if (mevcutAyarlar[a.id]) input.setValue(mevcutAyarlar[a.id]);
                            modal.addComponents(new ActionRowBuilder().addComponents(input));
                            eklenebilenKutu++;
                        }
                    });
                }

                if (eklenebilenKutu < 5) {
                    const inputAciklama = new TextInputBuilder().setCustomId('aciklama').setLabel('Eşya Açıklaması').setStyle(TextInputStyle.Paragraph).setRequired(true);
                    if (esya.aciklama) inputAciklama.setValue(esya.aciklama);
                    modal.addComponents(new ActionRowBuilder().addComponents(inputAciklama));
                }

                return await yanitSozlesmesi.modalGoster(interaction, modal);
            }

            if (interaction.customId === 'ekonomi_item_sil_secim') {
                let esyalar = [];
                try {
                    const [sonuc] = await db.pool.query('SELECT esya_id, isim FROM market_esyalari WHERE guild_id = ?', [interaction.guild.id]);
                    esyalar = sonuc;
                } catch (error) {
                    console.error('[HATA - ekonomiMotoru silinecek eşya listesi]', error);
                    throw error;
                }

                if (esyalar.length === 0) {
                    const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('Geri Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary));
                    return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: `${EMOJILER.ret} Silinebilecek hiç eşya yok.`, embeds: [], components: [iptal] });
                }

                const secenekler = esyalar.map(e => ({ label: e.isim.substring(0, 99), value: `z_sil_${e.esya_id}` })).slice(0, 25);
                const menu = new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ekonomi_item_sil_onay').setPlaceholder('Silinecek eşyayı seçin...').addOptions(secenekler));
                const iptal = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ayar_motor_buton_esyalar').setLabel('İptal').setEmoji(btnEmoji(EMOJILER.ret)).setStyle(ButtonStyle.Secondary));

                return await yanitSozlesmesi.yanitiDuzenle(interaction, { content: 'Lütfen kalıcı olarak silmek istediğiniz eşyayı seçin:', embeds: [], components: [menu, iptal] });
            }

            if (interaction.isStringSelectMenu() && interaction.customId === 'ekonomi_item_sil_onay') {
                const secilenEsyaId = interaction.values[0].replace('z_sil_', '');
                try {
                    const silindiMi = await db.withTransaction(async connection => {
                        const [esyalar] = await connection.execute(
                            'SELECT esya_id FROM market_esyalari WHERE esya_id = ? AND guild_id = ? FOR UPDATE',
                            [secilenEsyaId, interaction.guild.id]
                        );
                        if (esyalar.length === 0) return false;
                        const [silme] = await connection.execute(
                            'DELETE FROM market_esyalari WHERE esya_id = ? AND guild_id = ?',
                            [secilenEsyaId, interaction.guild.id]
                        );
                        return silme.affectedRows === 1;
                    });
                    if (!silindiMi) {
                        return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Seçilen eşya bulunamadı veya daha önce silinmiş.`, flags: 64 });
                    }
                } catch (error) {
                    console.error('[Ekonomi Motoru] Eşya silme transaction hatası:', error);
                    return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Eşya silinemedi; veritabanı değişiklikleri geri alındı.`, flags: 64 });
                }

                return await itemlerPaneliniGoster(interaction);
            }

            if (interaction.isModalSubmit() && interaction.customId.startsWith('ekonomi_modal_kaydet_')) {
                await yanitSozlesmesi.ackDogrula(interaction);
                const motorId = interaction.customId.replace('ekonomi_modal_kaydet_', '');
                let m;
                try {
                    m = require(`../../esyalar/${motorId}.js`);
                } catch(e) {
                    if (motorId === 'normal') {
                        m = { ayarlarGUI: [], aciklama: 'Koleksiyon/Ticaret eşyası' };
                    } else {
                        return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Şablon bulunamadı!`, flags: 64 });
                    }
                }

                const esyaId = Math.floor(10000000 + Math.random() * 90000000);

                const isim = interaction.fields.getTextInputValue('isim');
                const fiyat = parseInt(interaction.fields.getTextInputValue('fiyat'));

                const aciklama = opsiyonelModalAlani(interaction, 'aciklama') || m.aciklama || 'Belirtilmedi.';

                if (isNaN(fiyat)) return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Fiyat rakam olmalıdır!`, flags: 64 });

                let dinamikAyarlar = {};
                if (m.ayarlarGUI) {
                    m.ayarlarGUI.forEach(a => {
                        const deger = opsiyonelModalAlani(interaction, `dinamik_${a.id}`);
                        if (deger !== null) dinamikAyarlar[a.id] = deger;
                    });
                }
                let ayarlarStr = JSON.stringify(dinamikAyarlar);

                try {
                    await db.pool.query('INSERT INTO market_esyalari (guild_id, esya_id, isim, aciklama, fiyat, motor_tipi, ayarlar, satista_mi) VALUES (?, ?, ?, ?, ?, ?, ?, 1)', [interaction.guild.id, esyaId, isim, aciklama, fiyat, motorId, ayarlarStr]);
                } catch (error) {
                    console.error('[HATA - ekonomiMotoru eşya kaydı]', error);
                    return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Veritabanına kayıt edilirken hata oluştu: **${error.message}**`, flags: 64 });
                }

                return await itemlerPaneliniGoster(interaction);
            }

            if (interaction.isModalSubmit() && interaction.customId.startsWith('ekonomi_duzenle_kydt_')) {
                await yanitSozlesmesi.ackDogrula(interaction);

                const parcalar = interaction.customId.split('_');
                const esyaId = parcalar[3];
                const motorId = parcalar.slice(4).join('_');

                let m;
                try { m = require(`../../esyalar/${motorId}.js`); } catch (error) {
                    console.error('[HATA - ekonomiMotoru düzenleme şablonu]', error);
                    return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Şablon bulunamadı!`, flags: 64 });
                }

                const isim = interaction.fields.getTextInputValue('isim');
                const fiyat = parseInt(interaction.fields.getTextInputValue('fiyat'));

                const aciklama = opsiyonelModalAlani(interaction, 'aciklama') || m.aciklama || 'Belirtilmedi.';

                if (isNaN(fiyat)) return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Fiyat rakam olmalıdır!`, flags: 64 });

                let dinamikAyarlar = {};
                if (m.ayarlarGUI) {
                    m.ayarlarGUI.forEach(a => {
                        const deger = opsiyonelModalAlani(interaction, `dinamik_${a.id}`);
                        if (deger !== null) dinamikAyarlar[a.id] = deger;
                    });
                }
                let ayarlarStr = JSON.stringify(dinamikAyarlar);

                try {
                    await db.pool.query('UPDATE market_esyalari SET isim = ?, aciklama = ?, fiyat = ?, ayarlar = ? WHERE esya_id = ? AND guild_id = ?', [isim, aciklama, fiyat, ayarlarStr, esyaId, interaction.guild.id]);
                } catch (error) {
                    console.error('[HATA - ekonomiMotoru eşya güncelleme]', error);
                    return await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} Güncelleme sırasında hata oluştu: **${error.message}**`, flags: 64 });
                }

                return await itemlerPaneliniGoster(interaction);
            }

        } catch (err) {
            console.error('[HATA - sistemler/ayar_motorlari/ekonomiMotoru.js]', err);
            await yanitSozlesmesi.ekYanit(interaction, { content: `${EMOJILER.ret} İşlem sırasında beklenmeyen bir hata oluştu.`, flags: 64 });
        }
    }
};
