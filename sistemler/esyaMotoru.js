const fs = require('fs');
const path = require('path');
const db = require('./veritabani.js');
const { EMOJILER } = require('./emojiler.js');

async function esyaKullan(interaction, esyaId) {
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;
    let transactionGeriAl = null;
    let transactionSonrasi = null;
    let transactionSonrasiTelafi = null;
    try {
        const sonuc = await db.withTransaction(async connection => {
            const [envanter] = await connection.execute(
                `SELECT * FROM envanter_sistemi
                 WHERE guild_id = ? AND user_id = ? AND esya_id = ?
                 FOR UPDATE`,
                [guildId, userId, esyaId]
            );

            if (envanter.length === 0 || Number(envanter[0].miktar) <= 0) return { durum: 'bulunamadi' };

            const esya = envanter[0];
            if (!esya.motor_tipi || esya.motor_tipi === 'normal') return { durum: 'kullanilamaz' };

            const dosyaYolu = path.join(__dirname, '../esyalar', `${esya.motor_tipi}.js`);
            if (!fs.existsSync(dosyaYolu)) return { durum: 'motor_yok' };

            const esyaModulu = require(dosyaYolu);
            let ayarlar = {};
            try {
                ayarlar = typeof esya.ayarlar === 'string' ? JSON.parse(esya.ayarlar || '{}') : (esya.ayarlar || {});
            } catch (error) {
                console.error(`[Eşya Motoru] ${esyaId} ayarları okunamadı:`, error);
                return { durum: 'ayar_bozuk' };
            }

            const motorSonucu = await esyaModulu.execute(interaction, ayarlar, esya.esya_id, {
                connection,
                envanterKaydi: esya
            });
            const basarili = motorSonucu === true || motorSonucu?.basarili === true;
            const envanteriIsledi = motorSonucu?.envanteriIsledi === true;
            transactionGeriAl = typeof motorSonucu?.transactionGeriAl === 'function'
                ? motorSonucu.transactionGeriAl
                : null;
            transactionSonrasi = typeof motorSonucu?.transactionSonrasi === 'function'
                ? motorSonucu.transactionSonrasi
                : null;
            transactionSonrasiTelafi = typeof motorSonucu?.transactionSonrasiTelafi === 'function'
                ? motorSonucu.transactionSonrasiTelafi
                : null;

            if (basarili && !envanteriIsledi) {
                const [eksiltme] = await connection.execute(
                    `UPDATE envanter_sistemi
                     SET miktar = miktar - 1
                     WHERE guild_id = ? AND user_id = ? AND esya_id = ? AND miktar > 0`,
                    [guildId, userId, esyaId]
                );
                if (eksiltme.affectedRows !== 1) throw new Error('Envanter eşyası eksiltilemedi.');
                await connection.execute(
                    'DELETE FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND esya_id = ? AND miktar <= 0',
                    [guildId, userId, esyaId]
                );
            }

            return { durum: 'tamamlandi' };
        });

        if (sonuc.durum === 'bulunamadi') {
            return interaction.reply({ content: `${EMOJILER.ret} Envanterinde bu eşyadan bulunmuyor!`, flags: 64 });
        }
        if (sonuc.durum === 'kullanilamaz') {
            return interaction.reply({ content: `${EMOJILER.kurallar} Bu eşya koleksiyon/ticaret eşyasıdır; doğrudan kullanılamaz.`, flags: 64 });
        }
        if (sonuc.durum === 'motor_yok') {
            return interaction.reply({ content: `${EMOJILER.ret} Bu eşyanın kullanım dosyası bulunamadı veya henüz kodlanmadı.`, flags: 64 });
        }
        if (sonuc.durum === 'ayar_bozuk') {
            return interaction.reply({ content: `${EMOJILER.ret} Bu eşyanın ayarları bozuk görünüyor. Lütfen bir yetkiliye bildirin.`, flags: 64 });
        }
        if (transactionSonrasi) {
            try {
                await transactionSonrasi();
            } catch (error) {
                console.error(`[Eşya Motoru] ${esyaId} transaction sonrası teslimat hatası:`, error);
                let telafiBasarili = false;
                if (transactionSonrasiTelafi) {
                    try {
                        await transactionSonrasiTelafi();
                        telafiBasarili = true;
                    } catch (telafiHatasi) {
                        console.error(`[Eşya Motoru] ${esyaId} teslimat telafisi başarısız:`, telafiHatasi);
                    }
                }

                const hataMesaji = telafiBasarili
                    ? `${EMOJILER.ret} Teslimat yapılamadı; eşya ve stok geri yüklendi.`
                    : `${EMOJILER.ret} Teslimat ve otomatik telafi başarısız. Lütfen bir yöneticiye bildirin.`;
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({ content: hataMesaji, flags: 64 });
                } else {
                    await interaction.reply({ content: hataMesaji, flags: 64 });
                }
            }
        }
    } catch (error) {
        console.error(`[Eşya Motoru] ${esyaId} çalıştırılırken hata:`, error);
        if (transactionGeriAl) {
            try {
                await transactionGeriAl();
            } catch (telafiHatasi) {
                console.error(`[Eşya Motoru] ${esyaId} Discord telafisi başarısız:`, telafiHatasi);
            }
        }
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ content: `${EMOJILER.ret} Bu eşyayı kullanırken sistemsel bir hata oluştu. Veritabanı değişiklikleri geri alındı.`, flags: 64 });
        } else {
            await interaction.followUp({ content: `${EMOJILER.ret} Eşya işlemi tamamlanamadı; veritabanı değişiklikleri geri alındı.`, flags: 64 });
        }
    }
}

module.exports = { esyaKullan };
