'use strict';

const {
    COLORS,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonStyle,
    getTheme,
    getEmoji,
    renderProgressBar,
    truncateSafe,
    formatDiscordTimestamp,
    safeButton,
    buildV2Payload
} = require('./designSystem.js');

function applyEphemeralFlag(payload, ephemeral) {
    if (!ephemeral) return payload;
    return { ...payload, flags: (payload.flags || 0) | 64 };
}

function buildCompactFeedback(semanticKey, titleOrText, details = null, { ephemeral = false } = {}) {
    const icon = getEmoji(semanticKey);
    const header = icon ? `${icon} **${titleOrText}**` : `**${titleOrText}**`;
    const body = details ? `${header}\n> ${truncateSafe(details, 1750)}` : header;
    return applyEphemeralFlag({ content: truncateSafe(body, 2000) }, ephemeral);
}

// 1. BAŞARI MESAJI (Küçük işlemler için kompakt, detaylı raporlar için temiz embed)
function createSuccessMessage({ title, description = null, fields = null, ephemeral = false, compact = false, components = null } = {}) {
    if (compact || (!fields && (!description || description.length < 220))) {
        const res = buildCompactFeedback('status.success', title || 'İşlem Başarılı', description, { ephemeral });
        if (components?.length) res.components = components;
        return res;
    }
    const theme = getTheme('success');
    const icon = getEmoji('status.success');
    const embed = new EmbedBuilder()
        .setColor(theme.color)
        .setTitle(truncateSafe(`${icon} ${title || 'İşlem Tamamlandı'}`, 256))
        .setTimestamp();
    if (description) embed.setDescription(truncateSafe(description, 4000));
    if (Array.isArray(fields) && fields.length > 0) embed.addFields(fields.slice(0, 25));
    return applyEphemeralFlag({ embeds: [embed], ...(components?.length ? { components } : {}) }, ephemeral);
}

// 2. HATA MESAJI (Ham stack trace göstermeden anlaşılır açıklama + örnek kullanım)
function createErrorMessage({ title = 'İşlem Tamamlanamadı', description, usage = null, ephemeral = true } = {}) {
    const icon = getEmoji('status.error');
    const infoIcon = getEmoji('ui.info');
    let text = `${icon} **${title}**`;
    if (description) text += `\n> ${truncateSafe(description, 1500)}`;
    if (usage) text += `\n> ${infoIcon} **Doğru Kullanım:** \`${usage}\``;
    return applyEphemeralFlag({ content: truncateSafe(text, 2000) }, ephemeral);
}

// 3. UYARI MESAJI
function createWarningMessage({ title = 'Uyarı', description, ephemeral = false } = {}) {
    return buildCompactFeedback('status.warning', title, description, { ephemeral });
}

// 4. BİLGİ MESAJI
function createInfoMessage({ title = 'Bilgilendirme', description, fields = null, ephemeral = false, color = null } = {}) {
    if (!fields && (!description || description.length < 200)) {
        return buildCompactFeedback('status.info', title, description, { ephemeral });
    }
    const icon = getEmoji('status.info');
    const embed = new EmbedBuilder()
        .setColor(color || COLORS.INFO)
        .setTitle(truncateSafe(`${icon} ${title}`, 256))
        .setTimestamp();
    if (description) embed.setDescription(truncateSafe(description, 4000));
    if (Array.isArray(fields) && fields.length > 0) embed.addFields(fields.slice(0, 25));
    return applyEphemeralFlag({ embeds: [embed] }, ephemeral);
}

// 5. ANİMASYONLU YÜKLEME / İŞLENİYOR MESAJI
function createLoadingMessage({ title = 'İşlem gerçekleştiriliyor...', detail = null, mode = 'loading', ephemeral = false } = {}) {
    const semKey = mode === 'searching' ? 'status.searching'
        : mode === 'syncing' ? 'status.syncing'
        : mode === 'processing' ? 'status.processing'
        : 'status.loading';
    return buildCompactFeedback(semKey, title, detail, { ephemeral });
}

// 6. GÜVENLİK OLAY RAPORU (Anti-Nuke / DeepShield / AutoMod / Honeypot / Blacklist)
function createSecurityAlert({
    system = 'antinuke', // 'antinuke' | 'deepshield' | 'automod' | 'blacklist' | 'whitelist' | 'antialt' | 'honeypot'
    threatLevel = 'KRİTİK',
    eventType = 'Güvenlik Olayı',
    actor = null,
    target = null,
    actionTaken = null,
    result = 'Engellendi',
    incidentId = null,
    recoveryStatus = null,
    details = null,
    thumbnailUrl = null,
    components = null
} = {}) {
    const sysEmojiMap = {
        antinuke: 'security.antinuke',
        deepshield: 'security.deepshield',
        automod: 'security.scan',
        blacklist: 'security.blacklist',
        whitelist: 'security.whitelist',
        antialt: 'security.antialt',
        honeypot: 'security.honeypot'
    };
    const colorMap = {
        antinuke: COLORS.CRITICAL,
        deepshield: COLORS.INFO,
        automod: COLORS.WARNING,
        blacklist: COLORS.CRITICAL,
        whitelist: COLORS.SUCCESS,
        antialt: COLORS.WARNING,
        honeypot: COLORS.ERROR
    };

    const sysEmoji = getEmoji(sysEmojiMap[system] || 'security.shield');
    const threatEmoji = threatLevel === 'KRİTİK' || threatLevel === 'YÜKSEK'
        ? getEmoji('security.critical')
        : threatLevel === 'DÜŞÜK' || threatLevel === 'GÜVENLİ'
            ? getEmoji('security.verified')
            : getEmoji('security.alert');
    const clockEmoji = getEmoji('ui.clock');

    const lines = [
        `${threatEmoji} **Tehdit Seviyesi:** \`${threatLevel}\`  •  **Olay Türü:** \`${eventType}\``
    ];
    if (actor) lines.push(`${getEmoji('ui.user')} **İşlemi Yapan:** ${actor}`);
    if (target) lines.push(`${getEmoji('security.lock')} **Etkilenen Kaynak:** ${target}`);
    if (actionTaken) lines.push(`${getEmoji('security.shield')} **Alınan Aksiyon:** ${actionTaken}`);
    lines.push(`${getEmoji('status.verified')} **Sonuç:** **${result}**  •  ${clockEmoji} ${formatDiscordTimestamp(Date.now(), 'R')}`);
    if (recoveryStatus) lines.push(`${getEmoji('status.syncing')} **Kurtarma Durumu:** ${recoveryStatus}`);
    if (details) lines.push('', truncateSafe(details, 1500));

    const embed = new EmbedBuilder()
        .setColor(colorMap[system] || COLORS.CRITICAL)
        .setTitle(truncateSafe(`${sysEmoji} YUKIORA GÜVENLİK BİLDİRİMİ • ${system.toUpperCase()}`, 256))
        .setDescription(truncateSafe(lines.join('\n'), 4000))
        .setFooter({ text: incidentId ? `Olay Ref: ${incidentId}` : 'Yukiora Güvenlik Merkezi' })
        .setTimestamp();

    if (thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl)) embed.setThumbnail(thumbnailUrl);
    return { embeds: [embed], ...(components?.length ? { components } : {}) };
}

// 7. MODERASYON İŞLEM & LOG KARTI
function createModerationLog({
    action = 'ban', // ban | unban | kick | mute | unmute | timeout | warn | jail | clear
    target = null,
    moderator = null,
    reason = 'Belirtilmedi',
    duration = null,
    caseId = null,
    result = 'Uygulandı',
    success = true,
    isLog = false
} = {}) {
    const actionMeta = {
        ban: { emoji: 'moderation.ban', label: 'KALICI YASAKLAMA (BAN)', color: COLORS.CRITICAL },
        unban: { emoji: 'moderation.unban', label: 'YASAK KALDIRMA (UNBAN)', color: COLORS.SUCCESS },
        kick: { emoji: 'moderation.kick', label: 'SUNUCUDAN ATMA (KICK)', color: COLORS.WARNING },
        mute: { emoji: 'moderation.mute', label: 'SUSTURMA (MUTE)', color: COLORS.WARNING },
        unmute: { emoji: 'security.unlock', label: 'SUSTURMA KALDIRMA', color: COLORS.SUCCESS },
        timeout: { emoji: 'moderation.timeout', label: 'ZAMAN AŞIMI (TIMEOUT)', color: COLORS.WARNING },
        warn: { emoji: 'moderation.warn', label: 'RESMİ UYARI (WARN)', color: COLORS.WARNING },
        jail: { emoji: 'moderation.jail', label: 'KARANTİNA / CEZALI (JAIL)', color: COLORS.CRITICAL },
        clear: { emoji: 'moderation.clear', label: 'MESAJ TEMİZLİĞİ', color: COLORS.INFO }
    };
    const meta = actionMeta[action] || actionMeta.ban;
    const icon = getEmoji(meta.emoji);
    const statusIcon = getEmoji(success ? 'status.success' : 'status.error');

    const fields = [];
    if (target) fields.push({ name: `${getEmoji('ui.user')} Hedef Üye`, value: String(target), inline: true });
    if (moderator) fields.push({ name: `${getEmoji('registration.staff')} Yetkili`, value: String(moderator), inline: true });
    if (duration) fields.push({ name: `${getEmoji('ui.clock')} Süre`, value: String(duration), inline: true });
    if (isLog) {
        fields.push({ name: `${statusIcon} Sonuç`, value: String(result), inline: true });
        fields.push({ name: `${getEmoji('ui.calendar')} Zaman`, value: formatDiscordTimestamp(Date.now(), 'F'), inline: true });
    }
    fields.push({ name: `${getEmoji('ui.logs')} Sebep`, value: truncateSafe(reason || 'Belirtilmedi', 1000), inline: false });

    const embed = new EmbedBuilder()
        .setColor(success ? meta.color : COLORS.ERROR)
        .setTitle(truncateSafe(`${icon} ${meta.label}${caseId ? ` • #${caseId}` : ''}`, 256))
        .addFields(fields)
        .setTimestamp();

    return { embeds: [embed] };
}

// 8. KAYIT SİSTEMİ MESAJI
function createRegistrationMessage({ status = 'success', member = null, staff = null, assignedRoles = [], totalRegistrations = null, detail = null } = {}) {
    const map = {
        success: { key: 'registration.success', color: COLORS.SUCCESS, title: 'Üye Kaydı Tamamlandı' },
        pending: { key: 'registration.pending', color: COLORS.WARNING, title: 'Kayıt İncelemede' },
        rejected: { key: 'registration.rejected', color: COLORS.ERROR, title: 'Kayıt Reddedildi' }
    };
    const cfg = map[status] || map.success;
    const icon = getEmoji(cfg.key);

    const lines = [];
    if (member) lines.push(`${getEmoji('registration.card')} **Üye:** ${member}`);
    if (staff) lines.push(`${getEmoji('registration.staff')} **Kayıt Yetkilisi:** ${staff}`);
    if (assignedRoles?.length) lines.push(`${getEmoji('ui.sparkles')} **Verilen Roller:** ${assignedRoles.join(', ')}`);
    if (totalRegistrations !== null) lines.push(`${getEmoji('ui.statistics')} **Yetkili Toplam Kayıt:** **${totalRegistrations}**`);
    if (detail) lines.push('', detail);

    const embed = new EmbedBuilder()
        .setColor(cfg.color)
        .setTitle(truncateSafe(`${icon} ${cfg.title}`, 256))
        .setTimestamp();
    const desc = truncateSafe(lines.join('\n'), 4000);
    if (desc) embed.setDescription(desc);
    return { embeds: [embed] };
}

// 9. SOSYAL ETKİLEŞİM MESAJI
function createSocialMessage({ actionKey = 'hug', title = 'Sosyal Etkileşim', description = null, gifUrl = null, pingText = null, components = [] } = {}) {
    const emoji = getEmoji(`social.${actionKey}`) || getEmoji('social.heart');
    const embed = new EmbedBuilder()
        .setColor(COLORS.BOOSTER_PINK)
        .setTitle(truncateSafe(`${emoji} ${title}`, 256))
        .setTimestamp();
    if (description) embed.setDescription(truncateSafe(description, 4000));
    if (gifUrl && /^https?:\/\//i.test(gifUrl)) embed.setImage(gifUrl);
    return {
        ...(pingText ? { content: pingText } : {}),
        embeds: [embed],
        ...(components?.length ? { components } : {})
    };
}

// 10. HOŞ GELDİN / AYRILMA MESAJI
function createWelcomeMessage({
    type = 'welcome', // 'welcome' | 'goodbye'
    memberMention,
    guildName,
    memberCount,
    accountCreatedTs = null,
    avatarUrl = null,
    bannerOrGifUrl = null,
    files = [],
    components = []
} = {}) {
    const isWelcome = type === 'welcome';
    const icon = getEmoji(isWelcome ? 'community.welcome' : 'community.goodbye');
    const partyIcon = getEmoji('community.party');
    const statsIcon = getEmoji('ui.users');

    const lines = isWelcome
        ? [
            `${partyIcon} **${guildName}** topluluğuna hoş geldin ${memberMention}!`,
            `${statsIcon} Seninle birlikte **${memberCount}** kişi olduk.`
        ]
        : [
            `${icon} **${memberMention}** aramızdan ayrıldı.`,
            `${statsIcon} Kalan üye sayısı: **${memberCount}**`
        ];
    if (accountCreatedTs) lines.push(`${getEmoji('ui.calendar')} Hesap Kuruluşu: ${formatDiscordTimestamp(accountCreatedTs, 'R')}`);

    const embed = new EmbedBuilder()
        .setColor(isWelcome ? COLORS.WELCOME_TEAL : COLORS.NEUTRAL)
        .setTitle(truncateSafe(`${icon} ${isWelcome ? 'Yeni Bir Üye Katıldı!' : 'Bir Üye Ayrıldı'}`, 256))
        .setDescription(lines.join('\n'))
        .setTimestamp();
    if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) embed.setThumbnail(avatarUrl);
    if (bannerOrGifUrl && /^https?:\/\//i.test(bannerOrGifUrl)) embed.setImage(bannerOrGifUrl);

    return {
        embeds: [embed],
        ...(files?.length ? { files } : {}),
        ...(components?.length ? { components } : {})
    };
}

// 11. BOOSTER TEŞEKKÜR & PREMİUM MESAJI
function createBoosterMessage({ memberMention, boostCount = null, boostTier = null, selectedColor = null, avatarUrl = null, components = [] } = {}) {
    const boosterEmoji = getEmoji('booster.premium');
    const diamond = getEmoji('booster.diamond');
    const crown = getEmoji('booster.crown');
    const thanksHeart = getEmoji('booster.thanks');

    const lines = [
        `${thanksHeart} Teşekkürler ${memberMention}! Sunucumuzu **Takviye (Boost)** ile desteklediğin için çok minnettarız.`,
        `${diamond} Booster üyelerimize özel **özel renk paleti**, VIP ayrıcalıklar ve ekstra avantajlar aktif!`
    ];
    if (boostCount !== null) lines.push(`${crown} Sunucu Takviye Sayısı: **${boostCount}**${boostTier ? ` (Seviye ${boostTier})` : ''}`);
    if (selectedColor) lines.push(`${getEmoji('ui.sparkles')} Seçilen Özel Renk: **${selectedColor}**`);

    const embed = new EmbedBuilder()
        .setColor(COLORS.BOOSTER_PINK)
        .setTitle(truncateSafe(`${boosterEmoji} YUKIORA BOOSTER VIP TEŞEKKÜRÜ`, 256))
        .setDescription(lines.join('\n'))
        .setTimestamp();
    if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) embed.setThumbnail(avatarUrl);
    return { embeds: [embed], ...(components?.length ? { components } : {}) };
}

// 12. İSTATİSTİK & PROGRESS BAR KARTI (Components V2 opsiyonel veya Embed)
function createStatisticsMessage({ title, rows = [], ratio = null, theme = 'purple', thumbnailUrl = null, useV2 = false } = {}) {
    const statsIcon = getEmoji('ui.statistics');
    const barLine = ratio !== null ? renderProgressBar(ratio, { segments: 10, theme }) : null;
    const bodyLines = rows.map(r => `${getEmoji(r.emojiKey || 'ui.info')} **${r.label}:** ${r.value}`);
    if (barLine) bodyLines.push('', `> ${barLine} **%${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}**`);

    if (useV2) {
        return buildV2Payload({
            accentColor: COLORS.YUKIORA_PURPLE,
            headerMarkdown: `### ${statsIcon} ${title}`,
            thumbnailUrl,
            blocks: [{ separator: true }, { text: bodyLines.join('\n') }]
        });
    }

    const embed = new EmbedBuilder()
        .setColor(COLORS.YUKIORA_PURPLE)
        .setTitle(truncateSafe(`${statsIcon} ${title}`, 256))
        .setDescription(truncateSafe(bodyLines.join('\n'), 4000))
        .setTimestamp();
    if (thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl)) embed.setThumbnail(thumbnailUrl);
    return { embeds: [embed] };
}

// 13. MODERN COMPONENTS V2 YARDIM MENÜSÜ OLUŞTURUCU
function createHelpMenu({ title, headerDesc, bodyText, actionRows = [], brandAvatarUrl = null, useV2 = true } = {}) {
    const brandIcon = getEmoji('brand.yukiora');
    if (useV2) {
        return buildV2Payload({
            accentColor: COLORS.YUKIORA_PURPLE,
            headerMarkdown: `## ${brandIcon} ${title}\n${headerDesc || ''}`,
            thumbnailUrl: brandAvatarUrl,
            blocks: [
                { separator: true },
                { text: bodyText }
            ],
            actionRows
        });
    }
    const embed = new EmbedBuilder()
        .setColor(COLORS.YUKIORA_PURPLE)
        .setTitle(truncateSafe(`${brandIcon} ${title}`, 256))
        .setDescription(truncateSafe(`${headerDesc ? `${headerDesc}\n\n` : ''}${bodyText}`, 4000))
        .setTimestamp();
    return { embeds: [embed], components: actionRows };
}

// 14. ONAY EKRANI (Onayla + İptal Butonları)
function createConfirmationMessage({ title = 'Onay Gerekiyor', description, confirmId, cancelId, danger = false, ephemeral = true } = {}) {
    const warnIcon = getEmoji('status.warning');
    const embed = new EmbedBuilder()
        .setColor(danger ? COLORS.CRITICAL : COLORS.WARNING)
        .setTitle(truncateSafe(`${warnIcon} ${title}`, 256))
        .setDescription(truncateSafe(description, 4000));

    const row = new ActionRowBuilder().addComponents(
        safeButton({ customId: confirmId, label: 'Onayla', style: danger ? ButtonStyle.Danger : ButtonStyle.Success, emojiKey: 'ui.confirm' }),
        safeButton({ customId: cancelId, label: 'İptal', style: ButtonStyle.Secondary, emojiKey: 'ui.cancel' })
    );
    return applyEphemeralFlag({ embeds: [embed], components: [row] }, ephemeral);
}

// 15. BOŞ DURUM (EMPTY STATE)
function createEmptyState({ title = 'Kayıt Bulunamadı', description = 'Gösterilecek aktif veri bulunmuyor.', hint = null, ephemeral = true } = {}) {
    const icon = getEmoji('ui.search');
    let text = `${icon} **${title}**\n> ${description}`;
    if (hint) text += `\n> ${getEmoji('ui.info')} ${hint}`;
    return applyEphemeralFlag({ content: truncateSafe(text, 2000) }, ephemeral);
}

// 16. YETKİ HATASI MESAJI
function createPermissionError({ target = 'user', missingPermission = null, commandName = null } = {}) {
    const lockIcon = getEmoji('security.lock');
    const shieldIcon = getEmoji('security.shield');
    const who = target === 'bot' ? 'Botun bu işlemi gerçekleştirecek yetkisi bulunmuyor.' : 'Bu işlemi kullanmak için gerekli yetkiye sahip değilsiniz.';
    let text = `${lockIcon} **Yetki Yetersiz**${commandName ? ` (\`${commandName}\`)` : ''}\n> ${who}`;
    if (missingPermission) text += `\n> ${shieldIcon} **Gerekli Yetki:** \`${missingPermission}\``;
    return applyEphemeralFlag({ content: truncateSafe(text, 2000) }, true);
}

// 17. COOLDOWN BEKLEME MESAJI
function createCooldownMessage({ remainingSeconds, commandName = null } = {}) {
    const clockIcon = getEmoji('ui.clock');
    const sec = Math.max(1, Math.ceil(Number(remainingSeconds) || 1));
    const readyAt = formatDiscordTimestamp(Date.now() + sec * 1000, 'R');
    const text = `${clockIcon} **Bekleme Süresi Aktif**${commandName ? ` (\`${commandName}\`)` : ''}\n> Bu komutu tekrar kullanabilmek için **${sec} saniye** (${readyAt}) beklemelisiniz.`;
    return applyEphemeralFlag({ content: text }, true);
}

// 18. SİSTEM DURUMU (Components V2 Teknik Panel)
function createSystemStatus({
    botName = 'Yukiora',
    pingMs = 0,
    uptimeText = '—',
    ramUsedMb = 0,
    ramTotalMb = 1,
    cpuPercent = null,
    dbStatus = 'Bağlı',
    guildCount = 0,
    userCount = 0,
    commandCount = 0,
    emojiCount = 2000,
    version = 'v2.0',
    avatarUrl = null,
    useV2 = true
} = {}) {
    const ramRatio = Math.min(1, Math.max(0, ramUsedMb / Math.max(1, ramTotalMb)));
    const ramBar = renderProgressBar(ramRatio, { segments: 10, theme: ramRatio > 0.85 ? 'crimson' : 'ice' });
    const emojiBar = renderProgressBar(emojiCount / 2000, { segments: 10, theme: 'purple' });

    const lines = [
        `${getEmoji('status.online')} **Bot Durumu:** Çevrimiçi (\`${version}\`)  •  ${getEmoji('ui.clock')} **Uptime:** ${uptimeText}`,
        `${getEmoji('status.heartbeat')} **Gateway Ping:** \`${pingMs} ms\`  •  ${getEmoji('tech.database')} **Veritabanı:** ${dbStatus}`,
        `${getEmoji('tech.server')} **Sunucu:** ${guildCount}  •  ${getEmoji('ui.users')} **Kullanıcı:** ${userCount}  •  ${getEmoji('ui.menu')} **Komut:** ${commandCount}`,
        cpuPercent !== null ? `${getEmoji('ui.statistics')} **CPU Kullanımı:** \`%${cpuPercent}\`` : null,
        '',
        `**RAM Kullanımı** (\`${ramUsedMb} / ${ramTotalMb} MB\`)`,
        `> ${ramBar} \`%${Math.round(ramRatio * 100)}\``,
        `**Application Emoji Kapasitesi** (\`${emojiCount} / 2000\`)`,
        `> ${emojiBar} \`%${Math.round((emojiCount / 2000) * 100)}\``
    ].filter(Boolean).join('\n');

    if (useV2) {
        return buildV2Payload({
            accentColor: COLORS.INFO,
            headerMarkdown: `## ${getEmoji('brand.yukiora')} ${botName} — Sistem Telemetri & Durum Merkezi`,
            thumbnailUrl: avatarUrl,
            blocks: [
                { separator: true },
                { text: lines }
            ],
            footerMarkdown: `-${getEmoji('tech.bot')} Yukiora Control Plane • Canlı Veri`
        });
    }

    const embed = new EmbedBuilder()
        .setColor(COLORS.INFO)
        .setTitle(`${getEmoji('brand.yukiora')} ${botName} — Sistem Durumu`)
        .setDescription(lines)
        .setTimestamp();
    if (avatarUrl) embed.setThumbnail(avatarUrl);
    return { embeds: [embed] };
}

// 19. TUTARLI SAYFALAMA & NAVİGASYON KONTROLLERİ
function createPaginationControls({
    prefixId,
    page = 1,
    totalPages = 1,
    homeId = null,
    closeId = null,
    refreshId = null
} = {}) {
    const safeTotal = Math.max(1, Number(totalPages) || 1);
    const safePage = Math.max(1, Math.min(safeTotal, Number(page) || 1));

    const buttons = [
        safeButton({
            customId: `${prefixId}:${Math.max(1, safePage - 1)}`,
            label: 'Önceki',
            style: ButtonStyle.Secondary,
            emojiKey: 'ui.previous',
            disabled: safePage <= 1
        }),
        safeButton({
            customId: `${prefixId}_info:${safePage}`,
            label: `${safePage} / ${safeTotal}`,
            style: ButtonStyle.Primary,
            disabled: true
        }),
        safeButton({
            customId: `${prefixId}:${Math.min(safeTotal, safePage + 1)}`,
            label: 'Sonraki',
            style: ButtonStyle.Secondary,
            emojiKey: 'ui.next',
            disabled: safePage >= safeTotal
        })
    ];
    if (homeId) buttons.push(safeButton({ customId: homeId, label: 'Ana Menü', style: ButtonStyle.Secondary, emojiKey: 'ui.home' }));
    if (refreshId) buttons.push(safeButton({ customId: refreshId, label: 'Yenile', style: ButtonStyle.Secondary, emojiKey: 'ui.refresh' }));
    if (closeId) buttons.push(safeButton({ customId: closeId, label: 'Kapat', style: ButtonStyle.Danger, emojiKey: 'ui.cancel' }));

    return new ActionRowBuilder().addComponents(...buttons.slice(0, 5));
}

module.exports = {
    createSuccessMessage,
    createErrorMessage,
    createWarningMessage,
    createInfoMessage,
    createLoadingMessage,
    createSecurityAlert,
    createModerationLog,
    createRegistrationMessage,
    createSocialMessage,
    createWelcomeMessage,
    createBoosterMessage,
    createStatisticsMessage,
    createHelpMenu,
    createConfirmationMessage,
    createEmptyState,
    createPermissionError,
    createCooldownMessage,
    createSystemStatus,
    createPaginationControls
};
