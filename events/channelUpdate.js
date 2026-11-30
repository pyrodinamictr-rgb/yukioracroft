const { Events, EmbedBuilder, AuditLogEvent } = require('discord.js');
const db = require('../sistemler/veritabani.js');
const { auditKaydiBul, logGonder, logKanalIdGetir } = require('../sistemler/logMotoru.js');
const antiNuke = require('../sistemler/ayar_motorlari/antiNukeMotoru.js');
const { EMOJILER } = require('../sistemler/emojiler.js');

// İzinleri Türkçeye Çevirme Sözlüğü
const permIsimleri = {
    ViewChannel: 'Kanalı Görüntüle', ManageChannels: 'Kanalı Yönet', ManageRoles: 'İzinleri Yönet',
    SendMessages: 'Mesaj Gönder', SendMessagesInThreads: 'Alt Başlıklarda Mesaj',
    CreatePublicThreads: 'Açık Alt Başlık Aç', CreatePrivateThreads: 'Gizli Alt Başlık Aç',
    EmbedLinks: 'Bağlantı Yerleştir', AttachFiles: 'Dosya Ekle', AddReactions: 'Tepki Ekle',
    UseExternalEmojis: 'Harici Emojiler', UseExternalStickers: 'Harici Çıkartmalar',
    MentionEveryone: '@everyone Etiketle', ManageMessages: 'Mesajları Yönet',
    ManageThreads: 'Alt Başlıkları Yönet', ReadMessageHistory: 'Mesaj Geçmişini Oku',
    UseApplicationCommands: 'Komutlar', Connect: 'Sese Bağlan',
    Speak: 'Konuş', Stream: 'Yayın Yap (Video)', UseVoiceActivity: 'Ses Eylemi (VAD)',
    MuteMembers: 'Üyeleri Sustur', DeafenMembers: 'Üyeleri Sağırlaştır', MoveMembers: 'Üyeleri Taşı'
};
function cevir(perm) { return permIsimleri[perm] || perm; }

module.exports = {
    name: Events.ChannelUpdate,
    async execute(oldChannel, newChannel, client) {
        if (!newChannel.guild) return;

        let isimDegisti = oldChannel.name !== newChannel.name;
        let konuDegisti = oldChannel.topic !== newChannel.topic;
        let kategoriDegisti = oldChannel.parentId !== newChannel.parentId;

        // İZİNLERİ DERİNLEMESİNE İNCELEME VE ÇEVİRME
        let izinDetaylari = [];

        // 1. Yeni Eklenen veya Değiştirilen İzinler
        newChannel.permissionOverwrites.cache.forEach((newPerm, key) => {
            const oldPerm = oldChannel.permissionOverwrites?.cache?.get(key);
            // Type 0 = Rol, Type 1 = Üye (Kullanıcı)
            const hedef = newPerm.type === 0 ? `<@&${key}>` : `<@${key}>`;

            if (!oldPerm) {
                izinDetaylari.push(`${EMOJILER.onay} ${hedef} için özel izinler eklendi.`);
            } else {
                let degisenler = [];
                const oldAllow = oldPerm.allow.toArray(); const newAllow = newPerm.allow.toArray();
                const oldDeny = oldPerm.deny.toArray(); const newDeny = newPerm.deny.toArray();

                // + Verilen İzinler
                newAllow.filter(p => !oldAllow.includes(p)).forEach(p => degisenler.push(`+ ${cevir(p)} (Verildi)`));
                // - Yasaklanan İzinler
                newDeny.filter(p => !oldDeny.includes(p)).forEach(p => degisenler.push(`- ${cevir(p)} (Yasaklandı)`));
                // * Sıfırlanan İzinler (Kapatılan/Nötrlenen)
                oldAllow.filter(p => !newAllow.includes(p)).forEach(p => { if(!newDeny.includes(p)) degisenler.push(`* ${cevir(p)} (Sıfırlandı)`); });
                oldDeny.filter(p => !newDeny.includes(p)).forEach(p => { if(!newAllow.includes(p)) degisenler.push(`* ${cevir(p)} (Sıfırlandı)`); });

                if (degisenler.length > 0) {
                    izinDetaylari.push(`**${hedef}**\n\`\`\`diff\n${degisenler.join('\n')}\n\`\`\``);
                }
            }
        });

        // 2. Tamamen Silinen İzinler
        oldChannel.permissionOverwrites.cache.forEach((oldPerm, key) => {
            if (!newChannel.permissionOverwrites.cache.has(key)) {
                const hedef = oldPerm.type === 0 ? `<@&${key}>` : `<@${key}>`;
                izinDetaylari.push(`${EMOJILER.cop} ${hedef} için tüm özel izinler kaldırıldı.`);
            }
        });

        let izinDegisti = izinDetaylari.length > 0;

        // HİÇBİR ŞEY DEĞİŞMEDİYSE KODU DURDUR (Spam engeli)
        if (!isimDegisti && !konuDegisti && !kategoriDegisti && !izinDegisti) return;

        // ==========================================
        // BÖLÜM 1: ANTI-NUKE KORUMA KALKANI
        // ==========================================
        antiNuke.korumaIsle(newChannel.guild, client, 'Kanal Güncelleme', [
            AuditLogEvent.ChannelUpdate,
            AuditLogEvent.ChannelOverwriteCreate,
            AuditLogEvent.ChannelOverwriteUpdate,
            AuditLogEvent.ChannelOverwriteDelete
        ], newChannel.id);

        const ayarlar = await db.veriyiGetir(newChannel.guild.id);
        if (!logKanalIdGetir(ayarlar, 'sunucu', 'kanal_olustur_sil')) return;
        let audit = null;
        if (isimDegisti || konuDegisti || kategoriDegisti) {
            audit = await auditKaydiBul(
                newChannel.guild, AuditLogEvent.ChannelUpdate,
                kayit => kayit.target?.id === newChannel.id,
                { gecikmeMs: 650, zamanAraligiMs: 15_000 }
            );
        }
        if (izinDegisti && !audit) {
            for (const tur of [AuditLogEvent.ChannelOverwriteUpdate, AuditLogEvent.ChannelOverwriteCreate, AuditLogEvent.ChannelOverwriteDelete]) {
                audit = await auditKaydiBul(
                    newChannel.guild, tur,
                    kayit => kayit.target?.id === newChannel.id,
                    { gecikmeMs: 0, zamanAraligiMs: 15_000 }
                );
                if (audit) break;
            }
        }
        const yapanKisi = audit?.executor ? `<@${audit.executor.id}> (${audit.executor.tag})` : 'Bilinmiyor / Sistem';
        const embed = new EmbedBuilder()
                .setColor('#f39c12')
                .setAuthor({ name: 'Kanal Güncellendi', iconURL: newChannel.guild.iconURL({ dynamic: true }) })
                .setDescription(`**Kanal:** <#${newChannel.id}> (\`${newChannel.name}\`)\n**İşlemi Yapan:** ${yapanKisi}`)
                .setFooter({ text: 'Yukiora Tech' })
                .setTimestamp();

            if (isimDegisti) embed.addFields({ name: 'İsim Değişti', value: `**Eski:** \`${oldChannel.name}\`\n**Yeni:** \`${newChannel.name}\`` });
            if (konuDegisti) embed.addFields({ name: 'Açıklama Değişti', value: `**Eski:** ${oldChannel.topic || 'Yok'}\n**Yeni:** ${newChannel.topic || 'Yok'}` });
            if (kategoriDegisti) embed.addFields({ name: 'Kategori Değişti', value: `Kanal farklı bir kategori altına taşındı.` });

            // Eğer izin detayı çok uzunsa mesaj karakter limitini aşmasın diye kesiyoruz
            if (izinDegisti) {
                let sonMetin = izinDetaylari.join('\n\n');
                if (sonMetin.length > 1024) sonMetin = sonMetin.slice(0, 1000) + '... (Devamı uzun)';
                embed.addFields({ name: 'İzin Değişiklikleri Detayı', value: sonMetin });
            }

        await logGonder(newChannel.guild, ayarlar, 'sunucu', 'kanal_olustur_sil', { embeds: [embed] });
    }
};
