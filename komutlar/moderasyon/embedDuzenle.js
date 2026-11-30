const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder } = require('discord.js');
const db = require('../../sistemler/veritabani.js');
const { limitKontrol } = require('../../sistemler/embedLimitSistemi.js');
const { EMOJILER } = require('../../sistemler/emojiler.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('embed-duzenle')
        .setDescription('Kişisel olarak kaydettiğiniz embed taslaklarını düzenler.')
        .setDMPermission(false),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        await limitKontrol(interaction, 'duzenle');

        const [sonuclar] = await db.pool.query(
            'SELECT * FROM kullanici_embedler WHERE user_id = ? AND guild_id = ?',
            [userId, guildId]
        );

        if (sonuclar.length === 0) {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.uyari} Düzenlenecek hiçbir embed taslağın bulunmuyor.`, flags: 64 });
        }

        const secenekler = sonuclar.map((taslak) => {
            return {
                label: taslak.embed_isim.slice(0, 100),
                description: 'Bu taslağı form üzerinden düzenle.',
                value: taslak.embed_isim,
                emoji: { id: EMOJILER.cark.id }
            };
        });

        const secimMenusu = new StringSelectMenuBuilder()
            .setCustomId('embed_duzenle_secim')
            .setPlaceholder('Düzenlemek istediğiniz taslağı seçin...')
            .addOptions(secenekler);

        const row = new ActionRowBuilder().addComponents(secimMenusu);

        await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, {
            content: 'Lütfen değiştirmek istediğin şablonu aşağıdan seç:',
            components: [row],
            flags: 64
        });

        const menuMesaji = await interaction.fetchReply();
        if (!menuMesaji) return;

        try {
            const menuEtkilesimi = await yanitSozlesmesi.bilesenBekle(menuMesaji, interaction, {
                customId: 'embed_duzenle_secim', time: 60000
            });
            if (!menuEtkilesimi) return;

            const secilenEmbedIsmi = menuEtkilesimi.values[0];
            const secilenTaslak = sonuclar.find(t => t.embed_isim === secilenEmbedIsmi);

            let paketlenmisVeri = secilenTaslak.embed_veri && typeof secilenTaslak.embed_veri === 'object'
                ? secilenTaslak.embed_veri
                : {};
            if (typeof secilenTaslak.embed_veri === 'string') {
                try {
                    paketlenmisVeri = JSON.parse(secilenTaslak.embed_veri);
                } catch (error) {
                    console.error('[Embed Düzenle] Taslak JSON verisi okunamadı:', error);
                }
            }

            const modal = new ModalBuilder()
                .setCustomId(`modal_embed_duzenle_${menuEtkilesimi.id}`)
                .setTitle(`Düzenle: ${secilenEmbedIsmi}`.slice(0, 45));

            const baslikInput = new TextInputBuilder()
                .setCustomId('embed_baslik')
                .setLabel('Embed Başlığı (İsteğe Bağlı)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (paketlenmisVeri.baslik) baslikInput.setValue(String(paketlenmisVeri.baslik));

            const aciklamaInput = new TextInputBuilder()
                .setCustomId('embed_aciklama')
                .setLabel('Embed Açıklaması (İçerik)')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true);
            if (paketlenmisVeri.aciklama) aciklamaInput.setValue(String(paketlenmisVeri.aciklama));

            const renkInput = new TextInputBuilder()
                .setCustomId('embed_renk')
                .setLabel('Renk Kodu (HEX)')
                .setStyle(TextInputStyle.Short)
                .setRequired(true);
            if (paketlenmisVeri.renk) renkInput.setValue(String(paketlenmisVeri.renk));

            const gorselInput = new TextInputBuilder()
                .setCustomId('embed_gorsel')
                .setLabel('Görsel / GIF Linki (İsteğe Bağlı)')
                .setStyle(TextInputStyle.Short)
                .setRequired(false);
            if (paketlenmisVeri.gorsel) gorselInput.setValue(String(paketlenmisVeri.gorsel));

            modal.addComponents(
                new ActionRowBuilder().addComponents(baslikInput),
                new ActionRowBuilder().addComponents(aciklamaInput),
                new ActionRowBuilder().addComponents(renkInput),
                new ActionRowBuilder().addComponents(gorselInput)
            );

            const formEtkilesimi = await yanitSozlesmesi.modalAcVeBekle(menuEtkilesimi, modal, { time: 300000 });
            if (!formEtkilesimi) return;

            const yeniBaslik = formEtkilesimi.fields.getTextInputValue('embed_baslik') || null;
            const yeniAciklama = formEtkilesimi.fields.getTextInputValue('embed_aciklama');
            let yeniRenk = formEtkilesimi.fields.getTextInputValue('embed_renk') || '#5865F2';
            let yeniGorsel = formEtkilesimi.fields.getTextInputValue('embed_gorsel') || null;

            // GÜVENLİK DUVARI: RENK KONTROLÜ
            yeniRenk = yeniRenk.trim();
            if (!yeniRenk.startsWith('#')) yeniRenk = '#' + yeniRenk; // Kullanıcı # koymayı unutursa biz ekliyoruz
            const hexRegex = /^#([A-Fa-f0-9]{6})$/; // Kusursuz 6 haneli HEX kuralı
            if (!hexRegex.test(yeniRenk)) {
                return yanitSozlesmesi.yanitiDuzenle(formEtkilesimi, { content: `${EMOJILER.ret} **Hata:** Girdiğiniz renk kodu geçersiz! Lütfen geçerli bir HEX kodu girin (Örn: \`#5865F2\` veya \`#ff0000\`).` });
            }

            // GÖRSEL URL KONTROLÜ
            if (yeniGorsel) {
                if (yeniGorsel.toLowerCase() === 'sil') {
                    yeniGorsel = null; // Resmi silmek isterse
                } else {
                    try {
                        new URL(yeniGorsel); // Javascript linki zorla test eder, bozuksa direkt HATA (catch) fırlatır
                        if (!yeniGorsel.startsWith('http')) throw new Error();
                    } catch (e) {
                        return yanitSozlesmesi.yanitiDuzenle(formEtkilesimi, { content: `${EMOJILER.ret} **Hata:** Görsel linki geçersiz! Lütfen \`http://\` veya \`https://\` ile başlayan gerçek bir link girin.` });
                    }
                }
            }

            // ÖNİZLEME EMBED'İNİ OLUŞTUR
            const onizlemeEmbed = new EmbedBuilder()
                .setDescription(yeniAciklama)
                .setColor(yeniRenk)
                .setFooter({ text: 'Yukiora Tech' });

            if (yeniBaslik) onizlemeEmbed.setTitle(yeniBaslik);
            if (yeniGorsel) onizlemeEmbed.setImage(yeniGorsel);

            // YENİDEN PAKETLEME VE VERİTABANINA KAYIT
            const yeniJSONVeri = JSON.stringify({
                baslik: yeniBaslik,
                aciklama: yeniAciklama,
                renk: yeniRenk,
                gorsel: yeniGorsel
            });

            await db.pool.query(
                `UPDATE kullanici_embedler
                 SET embed_veri = ?
                 WHERE user_id = ? AND guild_id = ? AND embed_isim = ?`,
                [yeniJSONVeri, userId, guildId, secilenEmbedIsmi]
            );

            // KULLANICIYA ÖNİZLEMELİ BAŞARI MESAJI SUN
            await yanitSozlesmesi.yanitiDuzenle(formEtkilesimi, {
                content: `${EMOJILER.onay} \`${secilenEmbedIsmi}\` isimli taslak başarıyla güncellendi!\n\n${EMOJILER.parilti} **İşte yeni tasarımınızın önizlemesi:**`,
                embeds: [onizlemeEmbed]
            });

        } catch (error) {
            console.error('[HATA - komutlar/moderasyon/embedDüzenle.js]', error);
        }
    }
};
