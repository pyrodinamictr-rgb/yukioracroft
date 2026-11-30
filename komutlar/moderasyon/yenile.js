'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const yanitSozlesmesi = require('../../sistemler/interactionGuvenligi.js');
const { emojileriSenkronizeEt, EMOJILER } = require('../../sistemler/emojiler.js');
const path = require('path');
const fs = require('fs');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yenile')
        .setDescription('Tüm bot sistemlerini, komutları ve emojileri canlı olarak sıcak-yeniler (Hot-Reload).')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await yanitSozlesmesi.ackDogrula(interaction);
        const baslangic = Date.now();
        const client = interaction.client;

        try {
            // 1. require.cache temizliği (komutlar ve sistemler)
            const kokDizin = path.resolve(__dirname, '../../');
            const temizlenecekKlasorler = [
                path.join(kokDizin, 'komutlar'),
                path.join(kokDizin, 'sistemler')
            ];

            let temizlenenModulSayisi = 0;
            for (const cacheYolu of Object.keys(require.cache)) {
                if (cacheYolu.includes('interactionLifecycle') || cacheYolu.includes('interactionGuvenligi')) {
                    continue;
                }
                if (temizlenecekKlasorler.some(klasor => cacheYolu.startsWith(klasor))) {
                    delete require.cache[cacheYolu];
                    temizlenenModulSayisi++;
                }
            }

            // 2. Komutları baştan yükle
            if (client.commands?.clear) {
                client.commands.clear();
            } else {
                client.commands = new Map();
            }
            const komutlarYolu = path.join(kokDizin, 'komutlar');
            const yuklenebilirModul = dosya => path.extname(dosya).toLowerCase() === '.js';

            function komutlariYukle(dizin) {
                if (!fs.existsSync(dizin)) return;
                const dosyalar = fs.readdirSync(dizin);
                for (const dosya of dosyalar) {
                    const tamYol = path.join(dizin, dosya);
                    const stat = fs.statSync(tamYol);
                    if (stat.isDirectory()) {
                        komutlariYukle(tamYol);
                    } else if (yuklenebilirModul(dosya)) {
                        try {
                            const komut = require(tamYol);
                            if ('data' in komut && 'execute' in komut) {
                                client.commands.set(komut.data.name, komut);
                            }
                        } catch (err) {
                            console.error(`[Yenile - Komut] ${tamYol} yüklenemedi:`, err);
                        }
                    }
                }
            }
            komutlariYukle(komutlarYolu);

            // 3. Core Modül Kayıtlarını baştan derle ve hot-reload et
            const core = require('../../sistemler/core/CoreManager.js');
            await core.registry.reloadAll().catch(e => console.error('[Yenile - Modüller]', e));

            // 4. Developer Portal Emojilerini senkronize et
            await emojileriSenkronizeEt(client);

            // 5. Slash komutlarının temiz kaldığından emin ol
            if (client.application?.commands) {
                await client.application.commands.set([]).catch(() => null);
            }

            const sure = Date.now() - baslangic;

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(`${EMOJILER.cark} Sistemler Sıcak-Yenilendi (Hot-Reload)`)
                .setDescription(
                    `Botun tüm dosyaları ve komutları belleğe yeniden derlendi!\n\n` +
                    `• ${EMOJILER.mavi_ates} **${client.commands.size} '.' Prefix Komutu** belleğe yüklendi ve hazırlandı.\n` +
                    `• ${EMOJILER.cark} **${temizlenenModulSayisi} Sistem Modülü** bellekten temizlenip baştan yüklendi.\n` +
                    `• ${EMOJILER.parilti} **${Object.keys(EMOJILER).length} Uygulama Emojisi** senkronize edildi.\n` +
                    `• ${EMOJILER.yukleniyor} **İşlem Süresi:** \`${sure} ms\``
                )
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            return yanitSozlesmesi.yanitiDuzenle(interaction, { embeds: [embed] });
        } catch (error) {
            console.error('[HATA - yenile.js]', error);
            return yanitSozlesmesi.yanitiDuzenle(interaction, {
                content: `${EMOJILER.ret} **Yenileme Başarısız:** ${error.message}`
            });
        }
    }
};
