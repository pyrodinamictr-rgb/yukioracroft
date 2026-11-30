const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

function commitSonrasiYanit(interaction, payload) {
    return async () => {
        try {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, payload);
        } catch (error) {
            console.error('[Süreli Rol Motoru] Commit sonrası yanıt gönderilemedi:', error);
        }
    };
}

async function envanteriGeriYukle(interaction, esyaId, envanterKaydi, sureliRolId) {
    await db.withTransaction(async connection => {
        await connection.execute('DELETE FROM sureli_roller WHERE id = ?', [sureliRolId]);
        if (!envanterKaydi) return;
        const ayarlarData = typeof envanterKaydi.ayarlar === 'object'
            ? JSON.stringify(envanterKaydi.ayarlar)
            : (envanterKaydi.ayarlar || '{}');
        await connection.execute(
            `INSERT INTO envanter_sistemi
                (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
            [
                interaction.guild.id,
                interaction.user.id,
                esyaId,
                envanterKaydi.motor_tipi || 'sureli_rol',
                envanterKaydi.isim || esyaId,
                ayarlarData
            ]
        );
    });
}

module.exports = {
    id: 'sureli_rol',
    isim: 'Süreli VIP / Rol Belgesi',
    aciklama: 'Kullanıcıya belirlediğiniz bir rolü geçici bir süre için verir.',
    ayarlarGUI: [
        { id: 'verilecek_rol', isim: 'Verilecek Rol ID', tip: 'text', placeholder: 'Örn: 123456789012345678' },
        { id: 'kac_gun', isim: 'Kaç Gün Kalacak?', tip: 'text', placeholder: 'Örn: 30' }
    ],

    async execute(interaction, envanterAyarlari, esyaId, baglam = {}) {
        if (!baglam.connection) {
            const sonuc = await db.withTransaction(connection => this.execute(
                interaction, envanterAyarlari, esyaId, { ...baglam, connection }
            ));
            if (sonuc?.transactionSonrasi) {
                try {
                    await sonuc.transactionSonrasi();
                } catch (error) {
                    if (sonuc.transactionSonrasiTelafi) await sonuc.transactionSonrasiTelafi();
                    throw error;
                }
            }
            return sonuc;
        }

        const connection = baglam.connection;
        const [marketVerisi] = await connection.execute(
            'SELECT ayarlar FROM market_esyalari WHERE guild_id = ? AND esya_id = ? FOR UPDATE',
            [interaction.guild.id, esyaId]
        );
        if (marketVerisi.length === 0) {
            await connection.execute(
                'DELETE FROM envanter_sistemi WHERE guild_id = ? AND user_id = ? AND esya_id = ?',
                [interaction.guild.id, interaction.user.id, esyaId]
            );
            return {
                basarili: false,
                envanteriIsledi: true,
                transactionSonrasi: commitSonrasiYanit(interaction, {
                    content: `${EMOJILER.cop} Bu rol belgesi marketten kaldırıldığı için çantandan temizlendi.`, flags: 64
                })
            };
        }

        let guncelAyarlar;
        try {
            guncelAyarlar = typeof marketVerisi[0].ayarlar === 'string'
                ? JSON.parse(marketVerisi[0].ayarlar || '{}')
                : (marketVerisi[0].ayarlar || {});
        } catch {
            guncelAyarlar = envanterAyarlari;
        }
        const rolId = String(guncelAyarlar.verilecek_rol || '');
        const gunSayisi = Number.parseInt(guncelAyarlar.kac_gun, 10);
        const member = interaction.member;
        const rol = interaction.guild.roles.cache.get(rolId);

        if (!/^\d{16,22}$/.test(rolId) || !rol || !Number.isSafeInteger(gunSayisi) || gunSayisi < 1 || gunSayisi > 365) {
            return {
                basarili: false,
                transactionSonrasi: commitSonrasiYanit(interaction, {
                    content: `${EMOJILER.ret} Eşyanın rol veya süre ayarı geçersiz. Eşya envanterinde bırakıldı.`, flags: 64
                })
            };
        }
        if (!rol.editable) {
            return {
                basarili: false,
                transactionSonrasi: commitSonrasiYanit(interaction, {
                    content: `${EMOJILER.ret} Botun rol hiyerarşisi bu rolü vermeye uygun değil.`, flags: 64
                })
            };
        }
        if (member.roles.cache.has(rolId)) {
            return {
                basarili: false,
                transactionSonrasi: commitSonrasiYanit(interaction, {
                    content: `${EMOJILER.ret} Bu role zaten sahipsin; eşya envanterinde bırakıldı.`, flags: 64
                })
            };
        }

        const bitisZamani = Date.now() + (gunSayisi * 24 * 60 * 60 * 1000);
        const [ekleme] = await connection.execute(
            `INSERT INTO sureli_roller (guild_id, user_id, role_id, bitis_zamani, kaynak_esya_id, aktif)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [interaction.guild.id, interaction.user.id, rolId, bitisZamani, esyaId]
        );
        const sureliRolId = ekleme.insertId;

        const transactionSonrasi = async () => {
            await member.roles.add(rolId, 'Süreli rol eşyası kullanıldı.');
            await commitSonrasiYanit(interaction, {
                content: `${EMOJILER.parilti} <@&${rolId}> rolünü **${gunSayisi} günlüğüne** kuşandın!`, flags: 64
            })();
        };
        const transactionSonrasiTelafi = () =>
            envanteriGeriYukle(interaction, esyaId, baglam.envanterKaydi, sureliRolId);

        return { basarili: true, transactionSonrasi, transactionSonrasiTelafi };
    }
};
