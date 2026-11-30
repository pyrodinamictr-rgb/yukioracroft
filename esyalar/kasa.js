const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const { EmbedBuilder } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

function commitSonrasiYanit(interaction, payload) {
    return async () => {
        try {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, payload);
        } catch (error) {
            console.error('[Kasa Motoru] Commit sonrası kullanıcı yanıtı gönderilemedi:', error);
        }
    };
}

async function kasaAc(interaction, esyaAyar, kullanici, baglam = {}) {
    if (!baglam.connection) {
        const sonuc = await db.withTransaction(connection =>
            kasaAc(interaction, esyaAyar, kullanici, { ...baglam, connection })
        );
        if (sonuc?.transactionSonrasi) await sonuc.transactionSonrasi();
        return sonuc;
    }

    const connection = baglam.connection;
    const kasaId = esyaAyar?.bagli_kasa_id;
    if (!kasaId) {
        return {
            basarili: false,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.ret} Bu kasaya hiçbir veri (Kasa ID) bağlanmamış!`, flags: 64
            })
        };
    }

    const [kasaVerisi] = await connection.execute(
        'SELECT * FROM sans_kasalari WHERE id = ? AND guild_id = ? FOR UPDATE',
        [kasaId, interaction.guild.id]
    );
    if (!kasaVerisi?.length) {
        return {
            basarili: false,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.ret} Bu kasaya ait veritabanında bir kayıt bulunamadı!`, flags: 64
            })
        };
    }

    const kasa = kasaVerisi[0];
    let icerikler;
    try {
        icerikler = typeof kasa.icerikler === 'string'
            ? JSON.parse(kasa.icerikler || '[]')
            : (kasa.icerikler || []);
    } catch {
        icerikler = null;
    }
    if (!Array.isArray(icerikler)) {
        return {
            basarili: false,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.ret} Bu kasanın ödül ayarları bozuk. Eşyan envanterinden düşürülmedi.`, flags: 64
            })
        };
    }

    if (icerikler.length === 0) {
        return {
            basarili: true,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.kutu} **${kasa.isim}** açıldı ancak içi bomboşmuş!`, flags: 64
            })
        };
    }

    const roll = Math.floor(Math.random() * 100) + 1;
    let kazanilanOdul = null;
    let kumulatif = 0;
    for (const odul of icerikler) {
        kumulatif += Number.parseInt(odul.sans, 10) || 0;
        if (roll <= kumulatif) {
            kazanilanOdul = odul;
            break;
        }
    }

    if (!kazanilanOdul) {
        return {
            basarili: true,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.kum_saati} Şanssızlık! **${kasa.isim}** açıldı ancak içerisinden eli boş çıktın.`, flags: 64
            })
        };
    }

    if (kazanilanOdul.tip === 'para') {
        const miktar = Number(kazanilanOdul.miktar);
        if (!Number.isSafeInteger(miktar) || miktar <= 0) {
            return {
                basarili: false,
                transactionSonrasi: commitSonrasiYanit(interaction, {
                    content: `${EMOJILER.ret} Bu kasa geçersiz bir para ödülü içeriyor. Eşyan envanterinden düşürülmedi.`, flags: 64
                })
            };
        }
        await db.bakiyeEkle(connection, interaction.guild.id, interaction.user.id, miktar);
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle(`${EMOJILER.parilti} Kasa Açıldı: ${kasa.isim}`)
            .setDescription(`Tebrikler! Kutudan **${kazanilanOdul.isim}** çıkardın!\n\n${EMOJILER.altin} **+${miktar} Para** cüzdanına eklendi!`);
        return {
            basarili: true,
            transactionSonrasi: commitSonrasiYanit(interaction, { embeds: [embed], flags: 64 })
        };
    }

    const esyaId = kazanilanOdul.esya_id || kazanilanOdul.esyaId || kazanilanOdul.id;
    const miktar = Math.max(1, Number.parseInt(kazanilanOdul.miktar || 1, 10));
    if (!esyaId) {
        return {
            basarili: false,
            transactionSonrasi: commitSonrasiYanit(interaction, {
                content: `${EMOJILER.ret} Kasa ödülündeki eşya kimliği geçersiz. Eşyan envanterinden düşürülmedi.`, flags: 64
            })
        };
    }

    const [market] = await connection.execute(
        'SELECT * FROM market_esyalari WHERE guild_id = ? AND esya_id = ? FOR UPDATE',
        [interaction.guild.id, esyaId]
    );
    const marketEsya = market[0] || {};
    const ayarlarData = typeof marketEsya.ayarlar === 'object'
        ? JSON.stringify(marketEsya.ayarlar)
        : (marketEsya.ayarlar || '{}');
    await connection.execute(
        `INSERT INTO envanter_sistemi (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE miktar = miktar + VALUES(miktar)`,
        [
            interaction.guild.id,
            interaction.user.id,
            esyaId,
            marketEsya.motor_tipi || kazanilanOdul.motor_tipi || 'normal',
            marketEsya.isim || kazanilanOdul.isim || esyaId,
            ayarlarData,
            miktar
        ]
    );
    const embed = new EmbedBuilder()
        .setColor('#3498db')
        .setTitle(`${EMOJILER.parilti} Kasa Açıldı: ${kasa.isim}`)
        .setDescription(`Tebrikler! Kutudan harika bir eşya kazandın:\n\n${EMOJILER.kutu} **${kazanilanOdul.isim || esyaId}**`);
    return {
        basarili: true,
        transactionSonrasi: commitSonrasiYanit(interaction, { embeds: [embed], flags: 64 })
    };
}

module.exports = {
    id: 'kasa',
    isim: 'Şans Kasası',
    aciklama: 'İçinden rastgele para veya eşya çıkaran sürpriz kutu.',
    ayarlarGUI: [
        { id: 'bagli_kasa_id', isim: 'Bağlanacak Kasa ID', tip: 'short', placeholder: 'Örn: 1' }
    ],
    execute: kasaAc,
    kullan: kasaAc
};
