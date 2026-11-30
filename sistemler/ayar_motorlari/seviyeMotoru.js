const { zorluguNormallestir, xpCarpani, zorlukGecerliMi } = require('../seviyeIlerlemesi');
const { sonucOlustur } = require('../seviyeMotoru');
const { rolBaglaminiGetir, guvenliRoluBul } = require('../rolGuvenligi');
const yanitSozlesmesi = require('../interactionGuvenligi.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ChannelType, ModalBuilder, TextInputBuilder, TextInputStyle, RoleSelectMenuBuilder, StringSelectMenuBuilder } = require('discord.js');
const { EMOJILER, btnEmoji } = require('../emojiler');
const db = require('../veritabani.js');
const { VARSAYILAN_SEVIYE_MESAJI, SEVIYE_MESAJ_DEGISKENLERI, seviyeMesajiOlustur, seviyeSablonunuDogrula } = require('../seviyeMesajMotoru.js');
const { guvenliEtkilesimYaniti } = require('../interactionGuvenligi.js');

const ZORLUK_SECENEKLERI = Object.freeze(Array.from({ length: 15 }, (_, n) => ({
    label: `${n} — ${({ 0: 'Aşırı kolay', 1: 'Kolay', 2: 'Normal', 3: 'Zor', 14: 'Çok yüksek zorluk' })[n] || 'Yüksek zorluk'} (${xpCarpani(n).toFixed(2)}x XP)`,
    value: String(n), description: 'Sayı arttıkça XP kazanımı azalır.'
})));
function ornekBaglam(interaction) {
    return { guild: interaction.guild, user: interaction.user, member: interaction.member,
        sonuc: sonucOlustur(4, 5, 1740) };
}

module.exports = {
    async etkilesimiIsle(interaction) {
        const ayarlar = await db.veriyiGetir(interaction.guild.id);

        if (!ayarlar.seviye) { ayarlar.seviye = { aktif: false, logKanalId: null, eskiRoluAl: true, oduller: [], zorluk_carpani: 1.0, mesaj: VARSAYILAN_SEVIYE_MESAJI }; }
        if (ayarlar.seviye.eskiRoluAl === undefined) ayarlar.seviye.eskiRoluAl = true;
        if (!ayarlar.seviye.oduller) ayarlar.seviye.oduller = [];
        ayarlar.seviye.zorluk = zorluguNormallestir(ayarlar.seviye);

        const id = interaction.customId;

        // ==========================================
        // 1. ANA SAYFA VE GENEL AYARLAR
        // ==========================================
        if (id === 'ayar_seviye_ana') return this.sayfaOlustur(interaction, ayarlar);

        if (id === 'ayar_seviye_durum') {
            await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.seviye.aktif = !ayarlar.seviye.aktif;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return this.sayfaOlustur(interaction, ayarlar, true);
        }

        if (id === 'ayar_seviye_kanal_temizle' || id === 'ayar_seviye_mesaj_reset') {
            const guncel = await db.ayarlariGuncelle(interaction.guild.id, a => {
                if (id === 'ayar_seviye_kanal_temizle') a.seviye.logKanalId = null;
                else delete a.seviye.mesaj;
                return a;
            });
            return this.sayfaOlustur(interaction, guncel, true);
        }
        if (id === 'ayar_seviye_mesaj_onizle') {
            try {
                const { content, allowedMentions } = seviyeMesajiOlustur(ayarlar.seviye.mesaj, ornekBaglam(interaction), { preview: true });
                return yanitSozlesmesi.ekYanit(interaction, { content, allowedMentions, flags: 64 });
            } catch (error) { return guvenliEtkilesimYaniti(interaction, { content: error.message, flags: 64 }); }
        }

        if (id === 'ayar_seviye_sifirla') {
            const sonuc = await db.seviyeleriSifirla(interaction.guild.id);
            await yanitSozlesmesi.ekYanit(interaction, {
                content: `${EMOJILER.onay} Sistem başarıyla sıfırlandı! ${sonuc.silinenSeviyeSayisi} seviye kaydı temizlendi.`,
                flags: 64
            });
            return this.sayfaOlustur(interaction, ayarlar, true);
        }

        if (id === 'ayar_seviye_kanal') {
            ayarlar.seviye.logKanalId = interaction.values[0];
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return this.sayfaOlustur(interaction, ayarlar, false);
        }

        if (id === 'ayar_seviye_zorluk' && interaction.isStringSelectMenu()) {
            const zorluk = Number(interaction.values[0]);
            if (!zorlukGecerliMi(zorluk)) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz zorluk seviyesi seçildi.`, flags: 64 });
            }

            await yanitSozlesmesi.ackDogrula(interaction);
            const guncelAyarlar = await db.ayarlariGuncelle(interaction.guild.id, guncel => {
                guncel.seviye ??= {};
                guncel.seviye.zorluk = zorluk;
                guncel.seviye.zorluk_carpani = xpCarpani(zorluk);
                return guncel;
            });
            return this.sayfaOlustur(interaction, guncelAyarlar, true);
        }

        if (id === 'ayar_seviye_mesaj_ac' && interaction.isButton()) {
            const mevcutMesaj = String(ayarlar.seviye.mesaj || VARSAYILAN_SEVIYE_MESAJI).slice(0, 2000);
            const modal = new ModalBuilder()
                .setCustomId('ayar_seviye_mesaj_modal')
                .setTitle('Seviye Mesajını Özelleştir')
                .addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('seviye_mesaji')
                            .setLabel('Seviye atlama mesajı')
                            .setStyle(TextInputStyle.Paragraph)
                            .setPlaceholder('{uye} seviye {level} oldu!{oduller}')
                            .setValue(mevcutMesaj)
                            .setMinLength(1)
                            .setMaxLength(2000)
                            .setRequired(true)
                    )
                );
            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (id === 'ayar_seviye_mesaj_modal' && interaction.isModalSubmit()) {
            const yeniMesaj = interaction.fields.getTextInputValue('seviye_mesaji').trim();
            try {
                seviyeSablonunuDogrula(yeniMesaj);
                seviyeMesajiOlustur(yeniMesaj, ornekBaglam(interaction), { preview: true });
            } catch (error) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} ${error.message}`, flags: 64, allowedMentions: { parse: [] } });
            }
            await yanitSozlesmesi.ackDogrula(interaction);

            const guncelAyarlar = await db.ayarlariGuncelle(interaction.guild.id, guncel => {
                guncel.seviye ??= {};
                guncel.seviye.mesaj = yeniMesaj || VARSAYILAN_SEVIYE_MESAJI;
                return guncel;
            });
            return this.sayfaOlustur(interaction, guncelAyarlar, true);
        }

        // ==========================================
        // 2. ÖDÜLLER ANA SAYFASI
        // ==========================================
        if (id === 'ayar_seviye_oduller_sayfa') return this.odullerSayfasiOlustur(interaction, ayarlar);
        if (/^s_odulsayfa_\d+$/.test(id)) return this.odullerSayfasiOlustur(interaction, ayarlar, true, Number(id.split('_')[2]));
        if (/^s_marketpage_\d+_\d+$/.test(id)) return this.detaySayfasiOlustur(interaction, ayarlar, Number(id.split('_')[2]), true, Number(id.split('_')[3]));


        if (id === 'ayar_seviye_eski_rol_durum') {
            await yanitSozlesmesi.ackDogrula(interaction);
            ayarlar.seviye.eskiRoluAl = !ayarlar.seviye.eskiRoluAl;
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return this.odullerSayfasiOlustur(interaction, ayarlar, true);
        }

        // ==========================================
        // 3. YENİ SEVİYE OLUŞTURMA
        // ==========================================
        if (id === 's_yeni_btn') {
            const modal = new ModalBuilder().setCustomId('s_yeni_mdl').setTitle('Yeni Seviye Hedefi');
            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('seviye_no').setLabel('Hangi Seviye İçin Ödül Ayarlanacak?').setStyle(TextInputStyle.Short).setPlaceholder('Örn: 5, 10, 50').setRequired(true)));
            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (id === 's_yeni_mdl') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const seviyeNo = Number(interaction.fields.getTextInputValue('seviye_no'));

            if (Number.isSafeInteger(seviyeNo) && seviyeNo > 0) {
                const varMi = ayarlar.seviye.oduller.find(o => o.seviye === seviyeNo);
                if (!varMi) {
                    ayarlar.seviye.oduller.push({ seviye: seviyeNo, rolId: null, para: 0, esyaId: null });
                    ayarlar.seviye.oduller.sort((a, b) => a.seviye - b.seviye);
                    await db.veriyiKaydet(interaction.guild.id, ayarlar);
                }
                return this.detaySayfasiOlustur(interaction, ayarlar, seviyeNo, true);
            }
            return this.odullerSayfasiOlustur(interaction, ayarlar, true);
        }

        if (id === 's_duzenle_sec') {
            await yanitSozlesmesi.ackDogrula(interaction);
            const secilenSeviye = parseInt(interaction.values[0]);
            return this.detaySayfasiOlustur(interaction, ayarlar, secilenSeviye, true);
        }

        // ==========================================
        // 4. SPESİFİK SEVİYE DETAY İŞLEMLERİ
        // ==========================================
        if (id.startsWith('s_rol_')) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const seviyeNo = parseInt(id.split('_')[2]);
            const secilenRol = interaction.values.length > 0 ? interaction.values[0] : null;
            if (secilenRol && !guvenliRoluBul(interaction.guild, secilenRol, await rolBaglaminiGetir(interaction.guild))) {
                return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu rol güvenle verilemiyor. Rol hiyerarşisini ve izinleri kontrol edin.`, flags: 64 });
            }


            const index = ayarlar.seviye.oduller.findIndex(o => o.seviye === seviyeNo);
            if (index !== -1) {
                ayarlar.seviye.oduller[index].rolId = secilenRol;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
            }
            return this.detaySayfasiOlustur(interaction, ayarlar, seviyeNo, true);
        }

        if (id.startsWith('s_para_btn_')) {
            const seviyeNo = id.split('_')[3];
            const modal = new ModalBuilder().setCustomId(`s_para_mdl_${seviyeNo}`).setTitle('Para Ödülü Ayarla');
            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('para_miktar').setLabel('Verilecek Miktar (Silmek için 0 yazın)').setStyle(TextInputStyle.Short).setPlaceholder('Örn: 500').setRequired(true)));
            return yanitSozlesmesi.modalGoster(interaction, modal);
        }

        if (id.startsWith('s_para_mdl_')) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const seviyeNo = parseInt(id.split('_')[3]);
            const miktar = Number(interaction.fields.getTextInputValue('para_miktar'));
            if (!Number.isSafeInteger(miktar) || miktar < 0) return guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Miktar negatif olmayan tam sayı olmalı.`, flags: 64 });

            const index = ayarlar.seviye.oduller.findIndex(o => o.seviye === seviyeNo);
            if (index !== -1) {
                ayarlar.seviye.oduller[index].para = miktar;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
            }
            return this.detaySayfasiOlustur(interaction, ayarlar, seviyeNo, true);
        }

        if (id.startsWith('s_esya_')) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const seviyeNo = parseInt(id.split('_')[2]);
            const secilenEsya = interaction.values[0] === 'yok' ? null : interaction.values[0];

            if (secilenEsya) {
                const [esyaSatirlari] = await db.pool.execute(
                    `SELECT esya_id FROM market_esyalari
                     WHERE guild_id = ? AND esya_id = ? AND satista_mi = TRUE
                     LIMIT 1`,
                    [interaction.guild.id, secilenEsya]
                );
                if (!esyaSatirlari[0]) {
                    return this.detaySayfasiOlustur(interaction, ayarlar, seviyeNo, true);
                }
            }

            const index = ayarlar.seviye.oduller.findIndex(o => o.seviye === seviyeNo);
            if (index !== -1) {
                ayarlar.seviye.oduller[index].esyaId = secilenEsya;
                await db.veriyiKaydet(interaction.guild.id, ayarlar);
            }
            return this.detaySayfasiOlustur(interaction, ayarlar, seviyeNo, true);
        }

        if (id.startsWith('s_sil_')) {
            await yanitSozlesmesi.ackDogrula(interaction);
            const seviyeNo = parseInt(id.split('_')[2]);
            ayarlar.seviye.oduller = ayarlar.seviye.oduller.filter(o => o.seviye !== seviyeNo);
            await db.veriyiKaydet(interaction.guild.id, ayarlar);
            return this.odullerSayfasiOlustur(interaction, ayarlar, true);
        }
        return guvenliEtkilesimYaniti(interaction, {
            content: `${EMOJILER.ret} Bu seviye ayarı etkileşimi artık geçerli değil.`,
            flags: 64
        });
    },

    // 1. ANA SAYFA
    async sayfaOlustur(interaction, ayarlar, deferred = false) {
        const durum = ayarlar.seviye.aktif ? `${EMOJILER.aktif} Aktif` : `${EMOJILER.kapali} Kapalı`;
        const kanal = ayarlar.seviye.logKanalId ? `<#${ayarlar.seviye.logKanalId}>` : 'Bildirim yok';
        const zorlukNo = zorluguNormallestir(ayarlar.seviye);
        const zorluk = ZORLUK_SECENEKLERI[zorlukNo].label;

        const degiskenler = SEVIYE_MESAJ_DEGISKENLERI.map(degisken => `\`${degisken}\``).join(', ');
        const embed = new EmbedBuilder().setColor('#2b2d31').setTitle(`${EMOJILER.grafik} Seviye ve XP Sistemi`)
            .setDescription(`**Sistem:** ${durum}\n**Bildirim kanalı:** ${kanal}\n**Zorluk:** ${zorluk}\nSeviye atlama bildirimi düz metindir. Kanal seçilmezse bildirim gönderilmez.\n\n**Mesaj değişkenleri**\n${degiskenler}`);
        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ayar_seviye_durum').setLabel(ayarlar.seviye.aktif ? 'Sistemi Kapat' : 'Sistemi Aç').setEmoji(btnEmoji(ayarlar.seviye.aktif ? EMOJILER.kapali : EMOJILER.aktif)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ayar_seviye_oduller_sayfa').setLabel('Ödüller').setEmoji(btnEmoji(EMOJILER.kutu)).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ayar_seviye_mesaj_ac').setLabel('Mesaj Düzenle').setEmoji(btnEmoji(EMOJILER.duyuru)).setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ayar_seviye_mesaj_onizle').setLabel('Mesaj Önizle').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ayar_seviye_mesaj_reset').setLabel('Varsayılan Mesaj').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Secondary)
        );

        const kanalSecim = new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('ayar_seviye_kanal').setPlaceholder('Seviye Atlama Log Kanalını Seçin...').addChannelTypes(ChannelType.GuildText));
        const zorlukSecim = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ayar_seviye_zorluk')
                .setPlaceholder('Zorluk Seviyesi Belirle')
                .addOptions(ZORLUK_SECENEKLERI.map(secenek => ({
                    ...secenek,
                    default: Number(secenek.value) === zorlukNo
                })))
        );
        const sifirlamaButonu = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ayar_seviye_kanal_temizle').setLabel('Kanalı Temizle').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ayar_ana_menuye_don').setLabel('Ana Menü').setEmoji(btnEmoji(EMOJILER.tac_teal)).setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('ayar_seviye_sifirla')
                .setLabel('Tüm Seviyeleri Sıfırla')
                .setEmoji(btnEmoji(EMOJILER.ates))
                .setStyle(ButtonStyle.Danger)
        );
        const mesajVerisi = { embeds: [embed], components: [kanalSecim, zorlukSecim, butonlar, sifirlamaButonu], content: '' };

        if (deferred || interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
        return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
    },

    // 2. ÖDÜLLER ANA SAYFASI
    async odullerSayfasiOlustur(interaction, ayarlar, deferred = false, istenenSayfa = 0) {
        const eskiRoluAlDurum = ayarlar.seviye.eskiRoluAl ? `${EMOJILER.onay} Evet (Eskiyi siler)` : `${EMOJILER.ret} Hayır (Roller birikir)`;
        let aciklama = `Buradan hangi seviyede hangi ödülün verileceğini ayarlayabilirsiniz.\n\n**${EMOJILER.mavi_ates} Yeni Rol Verilince Eskisi Silinsin mi?** ${eskiRoluAlDurum}\n\n**Mevcut Hedef Seviyeler:**\n`;

        const secenekler = [];
        const tumOduller = [...ayarlar.seviye.oduller].sort((a, b) => a.seviye - b.seviye);
        const sayfaSayisi = Math.max(1, Math.ceil(tumOduller.length / 10));
        const sayfa = Math.max(0, Math.min(sayfaSayisi - 1, istenenSayfa));

        if (ayarlar.seviye.oduller.length === 0) {
            aciklama += "*Henüz hiçbir seviye hedefi oluşturulmamış.*";
        } else {
            for (const odul of tumOduller.slice(sayfa * 10, sayfa * 10 + 10)) {
                let icerik = [];
                if (odul.rolId) icerik.push(`Rol: <@&${odul.rolId}>`);
                if (odul.para > 0) icerik.push(`Para: ${EMOJILER.altin} ${odul.para}`);
                if (odul.esyaId) icerik.push(`Eşya/Kasa: ${EMOJILER.kutu} ${odul.esyaId}`);

                aciklama += `> **Seviye ${odul.seviye}:** ` + (icerik.length > 0 ? icerik.join(' | ').slice(0, 200) : '*Ayar Bekliyor*') + '\n';
                secenekler.push({ label: `Seviye ${odul.seviye} Ödüllerini Düzenle`, value: `${odul.seviye}`, emoji: btnEmoji(EMOJILER.kurallar) });
            }
        }

        const embed = new EmbedBuilder().setColor('#2b2d31').setTitle(`${EMOJILER.kutu} Seviye Hedefleri`).setDescription(aciklama).setFooter({ text: 'Yukiora Tech' });
        const bilesenler = [];

        if (secenekler.length > 0) {
            bilesenler.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('s_duzenle_sec').setPlaceholder('Düzenlemek istediğiniz seviyeyi seçin...').addOptions(secenekler)));
        }

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('s_yeni_btn').setLabel('Yeni Seviye Hedefi Ekle').setEmoji(btnEmoji(EMOJILER.onay)).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ayar_seviye_eski_rol_durum').setLabel(ayarlar.seviye.eskiRoluAl ? 'Eski Rolü Silme' : 'Eski Rolü Sil').setEmoji(btnEmoji(ayarlar.seviye.eskiRoluAl ? EMOJILER.ret : EMOJILER.onay)).setStyle(ayarlar.seviye.eskiRoluAl ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ayar_seviye_ana').setLabel('Geri').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
        );
        bilesenler.push(butonlar);
        bilesenler.push(new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`s_odulsayfa_${Math.max(0, sayfa - 1)}`).setLabel('Önceki').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary).setDisabled(sayfa === 0),
            new ButtonBuilder().setCustomId(`s_odulsayfa_${sayfa + 1}`).setLabel('Sonraki').setEmoji(btnEmoji(EMOJILER.sag_ok)).setStyle(ButtonStyle.Secondary).setDisabled(sayfa >= sayfaSayisi - 1)
        ));
        embed.setFooter({ text: 'Yukiora Tech' });

        const mesajVerisi = { embeds: [embed], components: bilesenler, content: '' };
        if (deferred || interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
        return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
    },

    // 3. SPESİFİK SEVİYE DETAY SAYFASI
    async detaySayfasiOlustur(interaction, ayarlar, seviyeNo, deferred = false, istenenSayfa = 0) {
        const odul = ayarlar.seviye.oduller.find(o => o.seviye === seviyeNo) || { rolId: null, para: 0, esyaId: null };

        const embed = new EmbedBuilder()
            .setColor('#e67e22')
            .setTitle(`${EMOJILER.kutu} Seviye ${seviyeNo} Ödül Yapılandırması`)
            .setDescription(`Aşağıdaki menüleri kullanarak **Seviye ${seviyeNo}**'ye ulaşan kullanıcılara verilecek ödülleri belirleyin.\n\n` +
                `**Mevcut Durum:**\n` +
                `> **${EMOJILER.tac_teal} Rol:** ${odul.rolId ? `<@&${odul.rolId}>` : '*Ayarlanmamış*'}\n` +
                `> **${EMOJILER.para} Para:** ${odul.para > 0 ? `${EMOJILER.altin} ${odul.para}` : '*Ayarlanmamış*'}\n` +
                `> **${EMOJILER.kutu} Eşya/Kasa:** ${odul.esyaId ? `\`${odul.esyaId}\`` : '*Ayarlanmamış*'}`)
            .setFooter({ text: 'Yukiora Tech' });

        const rolSecici = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId(`s_rol_${seviyeNo}`)
                .setPlaceholder('Verilecek Rolü Seçin (Kaldırmak için seçimi iptal edin)')
                .setMinValues(0)
                .setMaxValues(1)
        );

        let marketSayfa = 0, marketSayfaSayisi = 1;
        const esyaSecenekleri = [
            { label: 'Ödül Yok (Temizle)', description: 'Eşya ödülünü kaldırır.', value: 'yok', emoji: btnEmoji(EMOJILER.ret) }
        ];
        try {
            const [[sayim]] = await db.pool.execute('SELECT COUNT(*) AS toplam FROM market_esyalari WHERE guild_id = ? AND satista_mi = TRUE', [interaction.guild.id]);
            marketSayfaSayisi = Math.max(1, Math.ceil(Number(sayim.toplam) / 24));
            marketSayfa = Math.max(0, Math.min(marketSayfaSayisi - 1, istenenSayfa));
            const [esyalar] = await db.pool.execute(
                `SELECT esya_id, isim, aciklama, motor_tipi
                 FROM market_esyalari
                 WHERE guild_id = ? AND satista_mi = TRUE
                 ORDER BY isim ASC, esya_id ASC
                 LIMIT 24 OFFSET ?`,
                [interaction.guild.id, marketSayfa * 24]
            );
            for (const esya of esyalar) {
                esyaSecenekleri.push({
                    label: String(esya.isim || esya.esya_id).slice(0, 100),
                    description: String(esya.aciklama || `${esya.motor_tipi || 'normal'} • ID: ${esya.esya_id}`).slice(0, 100),
                    value: String(esya.esya_id).slice(0, 100),
                    emoji: btnEmoji(EMOJILER.kutu),
                    default: odul.esyaId === esya.esya_id
                });
            }
        } catch (error) {
            console.error('[Seviye Motoru] Market eşyaları menüye yüklenemedi:', error);
        }

        const esyaSecici = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`s_esya_${seviyeNo}`)
                .setPlaceholder('Verilecek Eşyayı / Kasayı Seçin...')
                .addOptions(esyaSecenekleri)
        );

        const aksiyonButonlari = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`s_para_btn_${seviyeNo}`).setLabel('Para Ayarla').setEmoji(btnEmoji(EMOJILER.para)).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`s_sil_${seviyeNo}`).setLabel('Bu Seviyeyi Sil').setEmoji(btnEmoji(EMOJILER.cop)).setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('ayar_seviye_oduller_sayfa').setLabel('Tüm Seviyelere Dön').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary)
        );

        const marketSayfalama = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`s_marketpage_${seviyeNo}_${Math.max(0, marketSayfa - 1)}`).setLabel('Önceki Eşyalar').setEmoji(btnEmoji(EMOJILER.sol_ok)).setStyle(ButtonStyle.Secondary).setDisabled(marketSayfa === 0),
            new ButtonBuilder().setCustomId(`s_marketpage_${seviyeNo}_${marketSayfa + 1}`).setLabel('Sonraki Eşyalar').setEmoji(btnEmoji(EMOJILER.sag_ok)).setStyle(ButtonStyle.Secondary).setDisabled(marketSayfa >= marketSayfaSayisi - 1)
        );
        embed.setFooter({ text: 'Yukiora Tech' });
        const mesajVerisi = { embeds: [embed], components: [rolSecici, esyaSecici, marketSayfalama, aksiyonButonlari], content: '', allowedMentions: { parse: [] } };
        if (deferred || interaction.deferred || interaction.replied) return yanitSozlesmesi.yanitiDuzenle(interaction, mesajVerisi);
        return yanitSozlesmesi.guvenliMesajGuncelle(interaction, mesajVerisi);
    }
};
