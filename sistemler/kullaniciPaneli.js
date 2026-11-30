const { profilIlerlemesi } = require('./seviyeIlerlemesi');
const yanitSozlesmesi = require('./interactionGuvenligi.js');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const db = require('./veritabani.js');
const { navigasyonMenusuOlustur } = require('./navigasyon.js');
const { ekonomiLogGonder } = require('./logMotoru.js');
const path = require('path');
const { guvenliHataYaniti } = require('./interactionGuvenligi.js');
const { EMOJILER, btnEmoji } = require('./emojiler.js');

// GUVENLIK BELLEGI: Acik olan menulerin surelerini takip eder
const aktifMenuler = new Map();

// 30 SANIYE GUVENLIK MOTORU
async function guvenlikZamanlayicisiBaslat(interaction) {
    try {
        const mesaj = interaction.message || await interaction.fetchReply();
        if (!mesaj) return;

        if (aktifMenuler.has(mesaj.id)) {
            clearTimeout(aktifMenuler.get(mesaj.id));
        }

        const sayac = setTimeout(async () => {
            aktifMenuler.delete(mesaj.id);
            try {
                await mesaj.edit({ components: [] });
            } catch (error) {
                console.error('[HATA - kullaniciPaneli.js:zamanlayici-mesaj-guncelleme]', error);
            }
        }, 30000);

        aktifMenuler.set(mesaj.id, sayac);
    } catch (error) {
        console.error('[HATA - kullaniciPaneli.js:guvenlik-zamanlayicisi]', error);
    }
}

// YARDIMCI: Mesajlari Hatasiz Guncelleme Araci
async function mesajGuncelle(interaction, veri, orjinalMesajiDuzenle = false) {
    if (orjinalMesajiDuzenle && interaction.message) {
        await yanitSozlesmesi.kaynakMesajiDuzenle(interaction, veri);
    } else if (interaction.isCommand && interaction.isCommand()) {
        if (interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, veri);
        else await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, veri);
    } else {
        if (interaction.deferred || interaction.replied) await yanitSozlesmesi.yanitiDuzenle(interaction, veri);
        else await yanitSozlesmesi.guvenliMesajGuncelle(interaction, veri);
    }

    await guvenlikZamanlayicisiBaslat(interaction);
}

function sayfalamaSatiri(onEk, sayfa, toplamSayfa) {
    if (toplamSayfa <= 1) return null;

    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`${onEk}_sayfa_${sayfa - 1}`)
            .setLabel('Önceki')
            .setEmoji(btnEmoji(EMOJILER.sol_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(sayfa === 0),
        new ButtonBuilder()
            .setCustomId(`${onEk}_sayfa_${sayfa + 1}`)
            .setLabel('Sonraki')
            .setEmoji(btnEmoji(EMOJILER.sag_ok))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(sayfa >= toplamSayfa - 1)
    );
}

// PROFIL SAYFASI YUKLEYICI
async function profilSayfasiOlustur(interaction, orjinalMesajiDuzenle = false) {
    const hedef = interaction.user;
    const guildId = interaction.guild.id;

    const [seviyeVerisi] = await db.pool.query('SELECT xp, level FROM seviye_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, hedef.id]);
    const [ekonomiVerisi] = await db.pool.query('SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, hedef.id]);

    const xp = seviyeVerisi.length > 0 ? seviyeVerisi[0].xp : 0;
    const level = seviyeVerisi.length > 0 ? seviyeVerisi[0].level : 1;
    const bakiye = ekonomiVerisi.length > 0 && ekonomiVerisi[0].bakiye ? ekonomiVerisi[0].bakiye : 0;
    const envanterLimiti = ekonomiVerisi.length > 0 && ekonomiVerisi[0].envanter_limiti ? ekonomiVerisi[0].envanter_limiti : 15;

    let esyaSayisi = 0;
    try {
        const [envanterVerisi] = await db.pool.query('SELECT SUM(miktar) as toplam FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, hedef.id]);
        if (envanterVerisi.length > 0 && envanterVerisi[0].toplam) esyaSayisi = envanterVerisi[0].toplam;
    } catch (error) {
        console.error('[HATA - kullaniciPaneli.js:envanter-sayisi]', error);
        throw error;
    }

    const embed = new EmbedBuilder()
        .setColor('#6c5ce7')
        .setAuthor({ name: `${hedef.displayName || hedef.username} • Profil Özeti`, iconURL: hedef.displayAvatarURL({ dynamic: true }) })
        .setThumbnail(hedef.displayAvatarURL({ dynamic: true, size: 512 }))
        .setDescription(`### ${EMOJILER.owner_holographic} **${hedef.displayName || hedef.username}**\n> *Yukiora Varlık, Ekonomi ve Seviye Merkezi*\n`)
        .addFields(
            { name: `${EMOJILER.cuzdan} Varlık & Kasa`, value: `**Bakiye:** ${EMOJILER.usdt} \`${Number(bakiye).toLocaleString('tr-TR')}\` USDT\n**Varlık:** ${EMOJILER.elmas} Kripto & Eşya Aktif`, inline: true },
            { name: `${EMOJILER.mavi_ates} Seviye & Prestij`, value: `${profilIlerlemesi(xp, level)}\n${EMOJILER.ok_mor} *(Görsel kart için \`.rank\` yazın)*`, inline: true },
            { name: `${EMOJILER.kalkan} Çanta Kapasitesi`, value: `**Doluluk:** \`${esyaSayisi} / ${envanterLimiti}\` Depo Alanı\n${EMOJILER.ok_mavi} *Aşağıdaki hızlı menüden Market ve Çantaya geçiş yapabilirsiniz.*`, inline: false }
        )
        .setFooter({ text: 'Yukiora Tech' })
        .setTimestamp();

    await mesajGuncelle(interaction, { embeds: [embed], components: [navigasyonMenusuOlustur('profil')] }, orjinalMesajiDuzenle);
}

// MARKET SAYFASI YUKLEYICI
async function marketSayfasiOlustur(interaction, orjinalMesajiDuzenle = false, istenenSayfa = 0) {
    const hedef = interaction.user;
    const guildId = interaction.guild.id;

    const [ekonomiVerisi] = await db.pool.query('SELECT bakiye FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, hedef.id]);
    const bakiye = ekonomiVerisi.length > 0 && ekonomiVerisi[0].bakiye ? ekonomiVerisi[0].bakiye : 0;

    const [satilikEsyalar] = await db.pool.query('SELECT * FROM market_esyalari WHERE guild_id = ? AND satista_mi = TRUE ORDER BY fiyat ASC, isim ASC', [guildId]);

    const sayfaBoyutu = 25;
    const toplamSayfa = Math.max(1, Math.ceil(satilikEsyalar.length / sayfaBoyutu));
    const sayfa = Math.min(Math.max(0, istenenSayfa), toplamSayfa - 1);
    const sayfadakiEsyalar = satilikEsyalar.slice(sayfa * sayfaBoyutu, (sayfa + 1) * sayfaBoyutu);

    const embed = new EmbedBuilder()
        .setColor('#6c5ce7')
        .setTitle(`${EMOJILER.market || EMOJILER.cuzdan} Yukiora Şehir Marketi`)
        .setDescription(`Hoş geldin, **${hedef.displayName || hedef.username}**! Alışveriş için cüzdanında ${EMOJILER.usdt} **${Number(bakiye).toLocaleString('tr-TR')}** USDT bulunuyor.\nSatın almak istediğin ürünü aşağıdaki menüden seçebilirsin.`)
        .setFooter({ text: 'Yukiora Tech' });

    if (satilikEsyalar.length === 0) {
        embed.addFields({ name: 'Market Şu An Boş', value: `${EMOJILER.uyari} Sunucu yetkilileri henüz markete bir eşya eklememiş.` });
        return await mesajGuncelle(interaction, { embeds: [embed], components: [navigasyonMenusuOlustur('market')] }, orjinalMesajiDuzenle);
    }

    const secenekler = [];
    sayfadakiEsyalar.forEach(esya => {
        embed.addFields({ name: `${EMOJILER.elmas} ${esya.isim}`, value: `> **Ücret:** ${EMOJILER.usdt} \`${Number(esya.fiyat).toLocaleString('tr-TR')}\` USDT\n> ${esya.aciklama || 'Özel nitelikli sunucu eşyası.'}`, inline: false });

        secenekler.push({
            label: esya.isim.substring(0, 25),
            description: `${esya.fiyat} USDT`,
            value: `dinamik_al_${esya.esya_id}`,
            emoji: { id: EMOJILER.elmas.id }
        });
    });

    const satinAlmaMenusu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('market_satin_al')
            .setPlaceholder('Satın alınacak ürünü seçin...')
            .addOptions(secenekler.slice(0, 25))
    );

    const components = [satinAlmaMenusu];
    const sayfalama = sayfalamaSatiri('market', sayfa, toplamSayfa);
    if (sayfalama) components.push(sayfalama);
    components.push(navigasyonMenusuOlustur('market'));

    await mesajGuncelle(interaction, { embeds: [embed], components }, orjinalMesajiDuzenle);
}

// ENVANTER (CANTA) SAYFASI YUKLEYICI
async function envanterSayfasiOlustur(interaction, orjinalMesajiDuzenle = false, istenenSayfa = 0) {
    const hedef = interaction.user;
    const guildId = interaction.guild.id;

    const [cantaSorgu] = await db.pool.query('SELECT * FROM envanter_sistemi WHERE guild_id = ? AND user_id = ?', [guildId, hedef.id]);

    const sayfaBoyutu = 25;
    const toplamSayfa = Math.max(1, Math.ceil(cantaSorgu.length / sayfaBoyutu));
    const sayfa = Math.min(Math.max(0, istenenSayfa), toplamSayfa - 1);
    const sayfadakiEsyalar = cantaSorgu.slice(sayfa * sayfaBoyutu, (sayfa + 1) * sayfaBoyutu);

    const embed = new EmbedBuilder()
        .setColor('#6c5ce7')
        .setTitle(`${EMOJILER.kutu || EMOJILER.kalkan} Çantam (Envanter)`)
        .setDescription(`${EMOJILER.kalp_mor} Satın aldığın tüm değerli eşyalar burada depolanır. Aşağıdaki menüden kullanmak istediğin eşyayı seçebilirsin.`)
        .setFooter({ text: 'Yukiora Tech' });

    if (cantaSorgu.length === 0) {
        embed.addFields({ name: 'Çantan Bomboş!', value: `${EMOJILER.uyari} Markete giderek yeni eşyalar satın alabilirsin.` });
        return await mesajGuncelle(interaction, { embeds: [embed], components: [navigasyonMenusuOlustur('envanter')] }, orjinalMesajiDuzenle);
    }

    const secenekler = [];
    sayfadakiEsyalar.forEach(esya => {
        embed.addFields({ name: `${EMOJILER.elmas} ${esya.isim}`, value: `> **Miktar:** \`${esya.miktar} adet\``, inline: false });

        secenekler.push({
            label: esya.isim.substring(0, 25),
            description: `Kullanmak için tıkla (${esya.miktar} adet var)`,
            value: `envanter_kullan_${esya.id}`,
            emoji: { id: EMOJILER.elmas.id }
        });
    });

    const kullanimMenusu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('envanter_kullanici_menu')
            .setPlaceholder('Kullanmak istediğiniz eşyayı seçin...')
            .addOptions(secenekler.slice(0, 25))
    );

    const components = [kullanimMenusu];
    const sayfalama = sayfalamaSatiri('envanter', sayfa, toplamSayfa);
    if (sayfalama) components.push(sayfalama);
    components.push(navigasyonMenusuOlustur('envanter'));

    await mesajGuncelle(interaction, { embeds: [embed], components }, orjinalMesajiDuzenle);
}

// EGLENCE MERKEZI SAYFASI
async function oyunlarSayfasiOlustur(interaction, orjinalMesajiDuzenle = false) {
    const hedef = interaction.user;
    const embed = new EmbedBuilder()
        .setColor('#e056fd')
        .setTitle(`${EMOJILER.chip_altin || EMOJILER.slot1} Vegas Kumarhanesi & Eğlence`)
        .setDescription(`### ${EMOJILER.tac1} Risk Al, Kasanı Katla!\nYukiora kumarhanesinde şansını test edip devasa jackpotlar kazanabilirsin!\n\n${EMOJILER.ok_mor} **Aktif Kumarhane Masaları:**\n• ${EMOJILER.slot1} \`.slot\` — *3'lü slot kolunu çek, Mega Jackpot kazan!*\n• ${EMOJILER.altin || EMOJILER.usdt} \`.yazitura\` — *Yazı veya tura ile paranı anında ikiye katla.*\n• ${EMOJILER.bomba} \`.mayintarlasi\` — *Mayınlardan kaç, elmasları topla!*\n• ${EMOJILER.rulet_cark} \`.rulet\` — *Vegas rulet masasında rengini ve sayını seç.*\n• ${EMOJILER.blackjack} \`.bj\` — *Krupiyeye karşı 21'e ulaş!*\n\n${EMOJILER.ampul || '💡'} **All-in Özelliği:** Miktar yerine \`all\` veya \`hepsi\` yazarak tüm paranızı basabilirsiniz (Örn: \`.bj all\`, \`.rulet all\`, \`.slot all\`)!`)
        .setFooter({ text: 'Yukiora Tech' });

    await mesajGuncelle(interaction, { embeds: [embed], components: [navigasyonMenusuOlustur('oyunlar')] }, orjinalMesajiDuzenle);
}

// MARKET SATIN ALMA ISLEMI MOTORU
async function marketSatinAl(interaction) {
    const hedef = interaction.user;
    const guildId = interaction.guild.id;
    const secim = interaction.values[0];

    if (!secim.startsWith('dinamik_al_')) return;
    const esyaId = secim.replace('dinamik_al_', '');

    let sonuc;
    try {
        sonuc = await db.withTransaction(async connection => {
            const [esyaSorgu] = await connection.execute(
            'SELECT * FROM market_esyalari WHERE esya_id = ? AND guild_id = ? AND satista_mi = TRUE FOR UPDATE',
            [esyaId, guildId]
        );
            if (esyaSorgu.length === 0) return { basarili: false, hata: 'Bu eşya marketten kaldırılmış!' };

            const esya = esyaSorgu[0];
            const fiyat = Number(esya.fiyat);
            if (!Number.isSafeInteger(fiyat) || fiyat < 1) return { basarili: false, hata: 'Bu eşyanın fiyat ayarı geçersiz.' };

            const [ekonomi] = await connection.execute(
            'SELECT bakiye, envanter_limiti FROM ekonomi_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, hedef.id]
        );
            const bakiye = BigInt(ekonomi[0]?.bakiye || '0');
            const envanterLimiti = Math.max(1, Number(ekonomi[0]?.envanter_limiti || 15));
            if (bakiye < BigInt(fiyat)) {
                return { basarili: false, hata: `Yetersiz bakiye! **${esya.isim}** almak için **${EMOJILER.para || ''} ${fiyat}** paraya ihtiyacın var (Mevcut: ${EMOJILER.para || ''} ${bakiye.toString()}).` };
            }

            const [envanter] = await connection.execute(
            'SELECT id, miktar FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? FOR UPDATE',
            [guildId, hedef.id]
        );
            const esyaSayisi = envanter.reduce((toplam, kayit) => toplam + Number(kayit.miktar || 0), 0);
            if (esyaSayisi >= envanterLimiti) {
                return { basarili: false, hata: `Envanterin dolu! Kapasiten **${envanterLimiti}** eşya.` };
            }

            const bakiyeCekildi = await db.bakiyeCikar(connection, guildId, hedef.id, fiyat);
            if (!bakiyeCekildi) return { basarili: false, hata: 'Bakiye değiştiği için satın alma tamamlanamadı. Lütfen tekrar deneyin.' };

            const ayarlarData = typeof esya.ayarlar === 'object' ? JSON.stringify(esya.ayarlar) : (esya.ayarlar || '{}');
            await connection.execute(
            `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
            [guildId, hedef.id, esya.esya_id, esya.motor_tipi, esya.isim, ayarlarData]
        );

            return {
                basarili: true,
                esya,
                fiyat,
                eskiBakiye: bakiye.toString(),
                yeniBakiye: (bakiye - BigInt(fiyat)).toString()
            };
        });
    } catch (error) {
        console.error('[Market] Satın alma transaction hatası:', error);
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Satın alma tamamlanamadı. Para ve envanter değişiklikleri geri alındı.`, flags: 64 });
    }

    if (!sonuc.basarili) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} ${sonuc.hata}`, flags: 64 });
    }

    await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.onay} Tebrikler! **${sonuc.esya.isim}** başarıyla satın alındı ve çantana eklendi!`, flags: 64 });
    await ekonomiLogGonder(
        interaction.guild,
        hedef.id,
        `Market alımı: ${sonuc.esya.isim}`,
        sonuc.fiyat,
        sonuc.eskiBakiye,
        sonuc.yeniBakiye
    );
    await marketSayfasiOlustur(interaction, true);
}

// CANTADAKI ESYAYI KULLANMA MOTORU
async function esyaKullan(interaction) {
    const secim = interaction.values[0];
    if (!secim.startsWith('envanter_kullan_')) return;
    const envanterId = secim.replace('envanter_kullan_', '');

    if (!/^\d+$/.test(envanterId)) {
        return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Geçersiz envanter kaydı.`, flags: 64 });
    }

    let transactionGeriAl = null;
    let transactionSonrasi = null;
    let transactionSonrasiTelafi = null;
    try {
        const sonuc = await db.withTransaction(async connection => {
            const [envanterSorgu] = await connection.execute(
                `SELECT * FROM envanter_sistemi
                 WHERE id = ? AND guild_id = ? AND user_id = ?
                 FOR UPDATE`,
                [envanterId, interaction.guild.id, interaction.user.id]
            );

            if (envanterSorgu.length === 0 || Number(envanterSorgu[0].miktar) <= 0) {
                return { durum: 'bulunamadi' };
            }

            const esya = envanterSorgu[0];
            if (!esya.motor_tipi || esya.motor_tipi === 'normal' || esya.motor_tipi === 'balik' || esya.motor_tipi === 'maden') {
                return { durum: 'kullanilamaz' };
            }

            let motor;
            try {
                motor = require(path.join(__dirname, '../esyalar', `${esya.motor_tipi}.js`));
            } catch (error) {
                console.error(`[Envanter] ${esya.motor_tipi} motoru yüklenemedi:`, error);
                return { durum: 'motor_yok' };
            }

            let ayarlarJSON = {};
            try {
                ayarlarJSON = typeof esya.ayarlar === 'string' ? JSON.parse(esya.ayarlar || '{}') : (esya.ayarlar || {});
            } catch (error) {
                console.error(`[Envanter] ${esya.esya_id} eşya ayarları okunamadı:`, error);
                return { durum: 'ayar_bozuk' };
            }

            const motorSonucu = await motor.execute(interaction, ayarlarJSON, esya.esya_id, {
                connection,
                envanterKaydi: esya
            });
            const basarili = motorSonucu === true || motorSonucu?.basarili === true;
            const envanteriIsledi = motorSonucu?.envanteriIsledi === true;
            if (typeof motorSonucu?.transactionGeriAl === 'function') {
                transactionGeriAl = motorSonucu.transactionGeriAl;
            }
            if (typeof motorSonucu?.transactionSonrasi === 'function') {
                transactionSonrasi = motorSonucu.transactionSonrasi;
            }
            if (typeof motorSonucu?.transactionSonrasiTelafi === 'function') {
                transactionSonrasiTelafi = motorSonucu.transactionSonrasiTelafi;
            }

            if (basarili && !envanteriIsledi) {
                const [eksiltme] = await connection.execute(
                    `UPDATE envanter_sistemi
                     SET miktar = miktar - 1
                     WHERE id = ? AND guild_id = ? AND user_id = ? AND miktar > 0`,
                    [esya.id, interaction.guild.id, interaction.user.id]
                );
                if (eksiltme.affectedRows !== 1) {
                    throw new Error('Envanter eşyası transaction içinde eksiltilemedi.');
                }
                await connection.execute('DELETE FROM envanter_sistemi WHERE id = ? AND miktar <= 0', [esya.id]);
            }

            return { durum: 'motor_tamamlandi' };
        });

        if (sonuc.durum === 'bulunamadi') {
            return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu eşya çantanızda bulunamadı!`, flags: 64 });
        }
        if (sonuc.durum === 'kullanilamaz') {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.kurallar} Bu eşya doğrudan kullanılamaz; satmak için **\`.sat balik\`** veya **\`.sat maden\`** komutunu kullanabilirsiniz.`, flags: 64 });
        } else if (sonuc.durum === 'motor_yok') {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu eşyanın kullanım motoru bulunamadı. Lütfen bir yetkiliye bildirin.`, flags: 64 });
        } else if (sonuc.durum === 'ayar_bozuk') {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu eşyanın ayarları bozuk görünüyor. Lütfen bir yetkiliye bildirin.`, flags: 64 });
        }

        if (transactionSonrasi) {
            try {
                await transactionSonrasi();
            } catch (error) {
                console.error('[Envanter] Transaction sonrası teslimat başarısız:', error);
                let telafiBasarili = false;
                if (transactionSonrasiTelafi) {
                    try {
                        await transactionSonrasiTelafi();
                        telafiBasarili = true;
                    } catch (telafiHatasi) {
                        console.error('[Envanter] Teslimat başarısızlığı telafi edilemedi:', telafiHatasi);
                    }
                }

                const hataMesaji = telafiBasarili
                    ? `${EMOJILER.ret} Teslimat yapılamadı. Kod stoğa ve eşya envanterine geri verildi; DM kutunuzu açıp tekrar deneyin.`
                    : `${EMOJILER.ret} Teslimat yapılamadı ve otomatik telafi tamamlanamadı. Lütfen bir yöneticiye bildirin.`;
                await guvenliHataYaniti(interaction, hataMesaji);
            }
        }

        return envanterSayfasiOlustur(interaction, true);
    } catch (error) {
        console.error('[Envanter] Eşya kullanma transaction hatası:', error);
        if (transactionGeriAl) {
            try {
                await transactionGeriAl();
            } catch (telafiHatasi) {
                console.error('[Envanter] Başarısız transaction sonrası Discord işlemi geri alınamadı:', telafiHatasi);
            }
        }
        return guvenliHataYaniti(interaction, `${EMOJILER.ret} Eşya kullanımı tamamlanamadı. Veritabanı değişiklikleri geri alındı.`);
    }
}

module.exports = {
    async isle(interaction) {
        if (interaction.message && interaction.message.embeds && interaction.message.embeds.length > 0) {
            const footerText = interaction.message.embeds[0].footer?.text || '';
            const match = footerText.match(/Sahip:\s*(\d+)/);

            if (match) {
                const sahipId = match[1];
                if (sahipId !== interaction.user.id) {
                    return yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu menü sana ait değil! Kendi profilini görüntülemek için **.profil** komutunu kullanmalısın.`, flags: 64 });
                }
            }
        }

        if (interaction.customId === 'evrensel_navigasyon') {
            const secim = interaction.values[0];
            if (secim === 'nav_profil') return profilSayfasiOlustur(interaction);
            if (secim === 'nav_market') return marketSayfasiOlustur(interaction);
            if (secim === 'nav_envanter') return envanterSayfasiOlustur(interaction);
            if (secim === 'nav_oyunlar') return oyunlarSayfasiOlustur(interaction);
        }

        if (interaction.customId === 'market_satin_al') {
            return marketSatinAl(interaction);
        }

        if (interaction.isButton() && interaction.customId.startsWith('market_sayfa_')) {
            return marketSayfasiOlustur(interaction, false, Number(interaction.customId.replace('market_sayfa_', '')));
        }

        if (interaction.customId === 'envanter_kullanici_menu') {
            return esyaKullan(interaction);
        }

        if (interaction.isButton() && interaction.customId.startsWith('envanter_sayfa_')) {
            return envanterSayfasiOlustur(interaction, false, Number(interaction.customId.replace('envanter_sayfa_', '')));
        }
    },
    profilSayfasiOlustur,
    guvenlikZamanlayicisiBaslat
};
