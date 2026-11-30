'use strict';

const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags
} = require('discord.js');

const emojiService = require('../emoji/emojiService.js');
const { renderProgressBar } = require('../emoji/progressBarEngine.js');

// Yukiora Global Marka & Semantik Renk Paleti
const COLORS = {
    PRIMARY: 0x8B5CF6,
    YUKIORA_PURPLE: 0x8B5CF6,
    DEEP_PURPLE: 0x6D28D9,
    SOFT_LAVENDER: 0xC4B5FD,
    ICE_BLUE: 0x7DD3FC,
    SUCCESS: 0x22C55E,
    WARNING: 0xF59E0B,
    ERROR: 0xEF4444,
    CRITICAL: 0xDC2626,
    INFO: 0x38BDF8,
    PREMIUM_GOLD: 0xEAC879,
    NEUTRAL: 0x94A3B8,
    BOOSTER: 0xF472B6,
    BOOSTER_PINK: 0xF472B6,
    WELCOME_TEAL: 0x2DD4BF
};

// Sistem kimlikleri (her sistem kendi renk, ikon ve görsel karakterine sahiptir)
const SYSTEM_THEMES = {
    brand: { color: COLORS.YUKIORA_PURPLE, emojiKey: 'brand.yukiora', footer: 'Yukiora', barTheme: 'purple' },
    success: { color: COLORS.SUCCESS, emojiKey: 'status.success', footer: 'Yukiora', barTheme: 'emerald' },
    error: { color: COLORS.ERROR, emojiKey: 'status.error', footer: 'Yukiora', barTheme: 'crimson' },
    warning: { color: COLORS.WARNING, emojiKey: 'status.warning', footer: 'Yukiora', barTheme: 'gold' },
    info: { color: COLORS.INFO, emojiKey: 'status.info', footer: 'Yukiora', barTheme: 'ice' },
    loading: { color: COLORS.ICE_BLUE, emojiKey: 'status.loading', footer: 'Yukiora', barTheme: 'ice' },
    antinuke: { color: COLORS.CRITICAL, emojiKey: 'security.antinuke', footer: 'Yukiora Anti-Nuke Defense', barTheme: 'crimson' },
    deepshield: { color: COLORS.INFO, emojiKey: 'security.deepshield', footer: 'Yukiora DeepShield Engine', barTheme: 'ice' },
    automod: { color: COLORS.WARNING, emojiKey: 'security.scan', footer: 'Yukiora AutoMod Shield', barTheme: 'gold' },
    security: { color: COLORS.CRITICAL, emojiKey: 'security.shield', footer: 'Yukiora Security', barTheme: 'crimson' },
    moderation: { color: COLORS.WARNING, emojiKey: 'moderation.ban', footer: 'Yukiora Moderation', barTheme: 'gold' },
    registration: { color: COLORS.YUKIORA_PURPLE, emojiKey: 'registration.success', footer: 'Yukiora Kayıt', barTheme: 'purple' },
    welcome: { color: COLORS.WELCOME_TEAL, emojiKey: 'community.welcome', footer: 'Yukiora Topluluk', barTheme: 'ice' },
    goodbye: { color: COLORS.NEUTRAL, emojiKey: 'community.goodbye', footer: 'Yukiora Topluluk', barTheme: 'purple' },
    social: { color: COLORS.BOOSTER_PINK, emojiKey: 'social.heart', footer: 'Yukiora Sosyal', barTheme: 'pink' },
    booster: { color: COLORS.BOOSTER_PINK, emojiKey: 'booster.premium', footer: 'Yukiora Booster VIP', barTheme: 'pink' },
    staff: { color: COLORS.DEEP_PURPLE, emojiKey: 'registration.staff', footer: 'Yukiora Yetkili Masası', barTheme: 'purple' },
    suggestion: { color: COLORS.INFO, emojiKey: 'support.suggestion', footer: 'Yukiora Öneri Sistemi', barTheme: 'ice' },
    invite: { color: COLORS.YUKIORA_PURPLE, emojiKey: 'community.invite', footer: 'Yukiora Davet & Topluluk', barTheme: 'purple' },
    profile: { color: COLORS.YUKIORA_PURPLE, emojiKey: 'profile.user', footer: 'Yukiora Profil & Seviye', barTheme: 'purple' },
    audit: { color: COLORS.NEUTRAL, emojiKey: 'tech.logs', footer: 'Yukiora Denetim Kaydı', barTheme: 'ice' },
    technical: { color: COLORS.INFO, emojiKey: 'tech.server', footer: 'Yukiora Sistem Telemetri', barTheme: 'ice' }
};

function getTheme(systemKey = 'brand') {
    return SYSTEM_THEMES[systemKey] || SYSTEM_THEMES.brand;
}

function getEmoji(semanticKey, context = 'message') {
    return emojiService.getEmojiMention(semanticKey, context) || '';
}

function getBtnEmoji(semanticKey) {
    return emojiService.getButtonEmoji(semanticKey);
}

function truncateSafe(str, maxLen = 1900) {
    const s = String(str ?? '');
    if (s.length <= maxLen) return s;
    return `${s.slice(0, Math.max(0, maxLen - 1))}…`;
}

function formatDiscordTimestamp(dateOrMs = Date.now(), style = 'R') {
    const ms = dateOrMs instanceof Date ? dateOrMs.getTime() : Number(dateOrMs) || Date.now();
    const sec = Math.floor(ms / 1000);
    return `<t:${sec}:${style}>`;
}

function safeButton({ customId, label, style = ButtonStyle.Secondary, emojiKey = null, url = null, disabled = false }) {
    const btn = new ButtonBuilder()
        .setLabel(truncateSafe(label, 80))
        .setDisabled(Boolean(disabled));
    if (url) {
        btn.setStyle(ButtonStyle.Link).setURL(url);
    } else {
        btn.setCustomId(customId).setStyle(style);
    }
    if (emojiKey) {
        const em = getBtnEmoji(emojiKey);
        if (em && (em.id || em.name)) btn.setEmoji(em);
    }
    return btn;
}

function safeSelectOption({ label, value, description = null, emojiKey = null, isDefault = false }) {
    const opt = {
        label: truncateSafe(label, 100),
        value: truncateSafe(value, 100),
        default: Boolean(isDefault)
    };
    if (description) opt.description = truncateSafe(description, 100);
    if (emojiKey) {
        const em = emojiService.getSelectMenuEmoji(emojiKey);
        if (em && (em.id || em.name)) opt.emoji = em;
    }
    return opt;
}

/**
 * Discord Components V2 Container Builder (discord.js v14.27+)
 * NOT: IsComponentsV2 kullanıldığında aynı mesajda content/embeds gönderilmez.
 */
function buildV2Payload({
    accentColor = COLORS.YUKIORA_PURPLE,
    headerMarkdown = null,
    thumbnailUrl = null,
    blocks = [],
    mediaUrls = [],
    actionRows = [],
    footerMarkdown = null,
    ephemeral = false
} = {}) {
    const container = new ContainerBuilder().setAccentColor(accentColor);

    if (headerMarkdown) {
        if (thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl)) {
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateSafe(headerMarkdown, 3900)))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnailUrl));
            container.addSectionComponents(section);
        } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateSafe(headerMarkdown, 3900)));
        }
    }

    for (const block of blocks) {
        if (!block) continue;
        if (block.separator) {
            container.addSeparatorComponents(
                new SeparatorBuilder().setSpacing(block.large ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small).setDivider(block.divider !== false)
            );
            continue;
        }
        if (block.text) {
            if (block.thumbnailUrl && /^https?:\/\//i.test(block.thumbnailUrl)) {
                const sec = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateSafe(block.text, 3900)))
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(block.thumbnailUrl));
                container.addSectionComponents(sec);
            } else {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateSafe(block.text, 3900)));
            }
        }
    }

    const validMedia = (mediaUrls || []).filter(u => typeof u === 'string' && /^https?:\/\//i.test(u)).slice(0, 4);
    if (validMedia.length > 0) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        const gallery = new MediaGalleryBuilder().addItems(
            validMedia.map(u => new MediaGalleryItemBuilder().setURL(u))
        );
        container.addMediaGalleryComponents(gallery);
    }

    if (footerMarkdown) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(false));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncateSafe(footerMarkdown, 1000)));
    }

    for (const row of (actionRows || []).slice(0, 4)) {
        if (row) container.addActionRowComponents(row);
    }

    const flags = MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0);
    return {
        components: [container],
        flags
    };
}

module.exports = {
    COLORS,
    SYSTEM_THEMES,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    MessageFlags,
    getTheme,
    getEmoji,
    getBtnEmoji,
    renderProgressBar,
    truncateSafe,
    formatDiscordTimestamp,
    safeButton,
    safeSelectOption,
    buildV2Payload
};
