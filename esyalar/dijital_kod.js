const yanitSozlesmesi = require('../sistemler/interactionGuvenligi.js');
const db = require('../sistemler/veritabani.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

module.exports = {
    id: 'dijital_kod',
    isim: 'Dijital Kod Dağıtıcı (E-Pin)',
    aciklama: 'Havuzdan bir kod eksiltip, kullanıcıya DM üzerinden teslim eder.',

    ayarlarGUI: [
        { id: 'kod_havuzu', isim: 'Kodlar (Aralarına VİRGÜL koyun)', tip: 'paragraph', placeholder: 'KOD-1, KOD-2, KOD-3' },
        { id: 'dm_mesaji', isim: 'DM Başlığı', tip: 'text', placeholder: 'İşte kazandığın kod:' }
    ],

    async execute(interaction, envanterAyarlari, esyaId, baglam = {}) {
        if (!baglam.connection) {
            return db.withTransaction(connection => this.execute(
                interaction,
                envanterAyarlari,
                esyaId,
                { ...baglam, connection }
            ));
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

            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.cop} Bu eşya marketten kalıcı olarak silindiği için artık kullanılamaz. **Çantandan temizlendi!**`, flags: 64 });
            return { basarili: false, envanteriIsledi: true };
        }

        const hamAyarlar = marketVerisi[0].ayarlar;
        let guncelAyarlar = hamAyarlar && typeof hamAyarlar === 'object' ? hamAyarlar : {};
        if (typeof hamAyarlar === 'string') {
            try {
                guncelAyarlar = JSON.parse(hamAyarlar);
            } catch (error) {
                console.error('[Dijital Kod Motoru] Kod havuzu JSON verisi bozuk:', error);
                await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Bu eşyanın kod havuzu bozuk. Eşyan envanterinden düşürülmedi.`, flags: 64 });
                return false;
            }
        }

        if (!guncelAyarlar.kod_havuzu || guncelAyarlar.kod_havuzu.trim() === '') {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Maalesef bu eşyanın stoklarında hiç kod kalmamış!`, flags: 64 });
            return false;
        }

        const kodlar = guncelAyarlar.kod_havuzu.split(',').map(k => k.trim()).filter(k => k !== '');

        if (kodlar.length === 0) {
            await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.ret} Maalesef bu eşyanın stoklarında hiç kod kalmamış!`, flags: 64 });
            return false;
        }

        const verilecekKod = kodlar.shift();
        guncelAyarlar.kod_havuzu = kodlar.join(', ');

        await connection.execute(
            'UPDATE market_esyalari SET ayarlar = ? WHERE esya_id = ? AND guild_id = ?',
            [JSON.stringify(guncelAyarlar), esyaId, interaction.guild.id]
        );

        const transactionSonrasi = async () => {
            const dmMesaji = guncelAyarlar.dm_mesaji || 'İşte dijital kodun:';
            const dmTeslimEdildi = await interaction.user
                .send(`${EMOJILER.kutu} **${dmMesaji}**\n\`\`\`${verilecekKod}\`\`\``)
                .then(() => true)
                .catch(error => {
                    console.warn(`[Dijital Kod Motoru] DM teslim edilemedi (${error.code || 'bilinmeyen'}).`);
                    return false;
                });
            if (!dmTeslimEdildi) {
                throw new Error('Dijital kod DM üzerinden teslim edilemedi; stok ve envanter telafisi başlatılacak.');
            }
            try {
                await yanitSozlesmesi.guvenliEtkilesimYaniti(interaction, { content: `${EMOJILER.onay} Eşya başarıyla kullanıldı! Lütfen **DM kutunu** kontrol et, kodun oraya gönderildi.`, flags: 64 });
            } catch (error) {
                console.error('[Dijital Kod Motoru] Kod teslim edildi ancak etkileşim yanıtı gönderilemedi:', error);
            }
        };

        const transactionSonrasiTelafi = async () => {
            const envanterKaydi = baglam.envanterKaydi;
            await db.withTransaction(async telafiConnection => {
                const [marketKayitlari] = await telafiConnection.execute(
                    'SELECT ayarlar FROM market_esyalari WHERE guild_id = ? AND esya_id = ? FOR UPDATE',
                    [interaction.guild.id, esyaId]
                );
                if (marketKayitlari.length === 0) {
                    throw new Error('Kod telafisi için market kaydı bulunamadı.');
                }

                const hamTelafiAyarlari = marketKayitlari[0].ayarlar;
                let telafiAyarlari = {};
                try {
                    telafiAyarlari = typeof hamTelafiAyarlari === 'string'
                        ? JSON.parse(hamTelafiAyarlari)
                        : (hamTelafiAyarlari || {});
                } catch {
                    telafiAyarlari = {};
                }
                const kalanKodlar = String(telafiAyarlari.kod_havuzu || '')
                    .split(',')
                    .map(kod => kod.trim())
                    .filter(Boolean);
                if (!kalanKodlar.includes(verilecekKod)) kalanKodlar.unshift(verilecekKod);
                telafiAyarlari.kod_havuzu = kalanKodlar.join(', ');

                await telafiConnection.execute(
                    'UPDATE market_esyalari SET ayarlar = ? WHERE guild_id = ? AND esya_id = ?',
                    [JSON.stringify(telafiAyarlari), interaction.guild.id, esyaId]
                );

                if (envanterKaydi) {
                    const ayarlarData = typeof envanterKaydi.ayarlar === 'object'
                        ? JSON.stringify(envanterKaydi.ayarlar)
                        : (envanterKaydi.ayarlar || '{}');
                    await telafiConnection.execute(
                        `SELECT id FROM envanter_sistemi
                         WHERE guild_id = ? AND user_id = ? AND esya_id = ?
                         FOR UPDATE`,
                        [interaction.guild.id, interaction.user.id, esyaId]
                    );
                    await telafiConnection.execute(
                        `INSERT INTO envanter_sistemi
                            (guild_id, user_id, esya_id, motor_tipi, isim, ayarlar, miktar)
                         VALUES (?, ?, ?, ?, ?, ?, 1)
                         ON DUPLICATE KEY UPDATE miktar = miktar + 1`,
                        [
                            interaction.guild.id,
                            interaction.user.id,
                            esyaId,
                            envanterKaydi.motor_tipi,
                            envanterKaydi.isim,
                            ayarlarData
                        ]
                    );
                }
            });
        };

        return { basarili: true, transactionSonrasi, transactionSonrasiTelafi };
    }
};
