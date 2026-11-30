'use strict';

const { emojiRegistry } = require('./emojiRegistry.js');
const { renderProgressBar } = require('./progressBarEngine.js');

const fallbackCounters = new Map();
let totalFallbackCount = 0;

// Son çare teknik Unicode karşılıkları (emoji tamamen ulaşılamazsa veya custom emoji desteklenmeyen kanal/footer alanlarında)
const UNICODE_SAFE_FALLBACKS = {
    'status.success': '✅',
    'status.error': '❌',
    'status.warning': '⚠️',
    'status.loading': '⏳',
    'status.info': 'ℹ️',
    'security.shield': '🛡️',
    'security.lock': '🔒',
    'security.unlock': '🔓',
    'security.alert': '🚨',
    'moderation.ban': '🔨',
    'moderation.warn': '⚠️',
    'social.kiss': '💋',
    'social.hug': '🫂',
    'social.slap': '💥',
    'social.pat': '✨',
    'social.heart': '💖',
    'social.cry': '😢',
    'social.dance': '💃',
    'ui.settings': '⚙️',
    'ui.next': '▶️',
    'ui.previous': '◀️',
    'ui.confirm': '✅',
    'ui.cancel': '❌',
    'ui.delete': '🗑️',
    'ui.search': '🔍',
    'ui.user': '👤',
    'ui.clock': '⏱️',
    'ui.chart': '📊',
    'booster.crown': '👑',
    'booster.premium': '💎',
    'welcome.join': '👋',
    'welcome.leave': '🚪',
    'community.gift': '🎁',
    'achievement.star': '⭐',
    'achievement.trophy': '🏆',
    'brand.yukiora': '✨'
};

// Discord'un custom emoji (<:name:id>) render ETMEDİĞİ kısıtlı alanlar
const UNSUPPORTED_CUSTOM_CONTEXTS = new Set([
    'embed_footer',
    'embed_author_name',
    'channel_name',
    'role_name',
    'thread_name',
    'modal_title',
    'text_input_label'
]);

function recordFallbackUsage(key, reason = 'missing') {
    totalFallbackCount++;
    const prev = fallbackCounters.get(key) || { count: 0, reason, lastAt: null };
    prev.count++;
    prev.reason = reason;
    prev.lastAt = new Date().toISOString();
    fallbackCounters.set(key, prev);
}

function entryToMention(entry) {
    if (!entry || !entry.id || !entry.name) return '';
    return entry.animated ? `<a:${entry.name}:${entry.id}>` : `<:${entry.name}:${entry.id}>`;
}

function getEmojiUrlById(id, animated = false, { size = 128 } = {}) {
    if (!id) return null;
    const ext = animated ? 'gif' : 'webp';
    return `https://cdn.discordapp.com/emojis/${id}.${ext}?size=${size}&quality=lossless`;
}

function resolveEntryWithFallback(key, options = {}) {
    if (!key) return null;
    const k = String(key);

    // 1. Tam semantic key veya emoji adı
    let entry = emojiRegistry.getByKey(k);
    if (entry && entry.active !== false) {
        if (options.preferAnimated && !entry.animated) {
            const altAnim = getAnimatedEmoji(k);
            if (altAnim) return altAnim;
        }
        return entry;
    }

    // 2. Entry kayıtlı fallbackKey
    if (entry?.fallbackKey) {
        const fb = emojiRegistry.getByKey(entry.fallbackKey);
        if (fb && fb.active !== false) {
            recordFallbackUsage(k, 'fallback_key');
            return fb;
        }
    }

    // 3. Aynı kategori veya prefix eşleşmesi
    const categoryGuess = k.includes('.') ? k.split('.')[0] : null;
    if (categoryGuess) {
        const prefixMatches = emojiRegistry.getAll().filter(e =>
            e.active !== false &&
            (String(e.semanticKey || '').startsWith(`${categoryGuess}.`) || String(e.category || '').includes(categoryGuess))
        );
        if (prefixMatches.length > 0) {
            recordFallbackUsage(k, 'category_fallback');
            return prefixMatches[0];
        }
    }

    recordFallbackUsage(k, 'missing_in_registry');
    return null;
}

function getEmoji(key, options = {}) {
    return resolveEntryWithFallback(key, options);
}

function getEmojiId(key) {
    const entry = resolveEntryWithFallback(key);
    return entry ? String(entry.id) : null;
}

function getEmojiName(key) {
    const entry = resolveEntryWithFallback(key);
    return entry ? entry.name : null;
}

function getEmojiMention(key, context = 'message') {
    if (context && UNSUPPORTED_CUSTOM_CONTEXTS.has(context)) {
        return getFallbackEmoji(key);
    }
    const entry = resolveEntryWithFallback(key);
    if (entry) return entryToMention(entry);
    return getFallbackEmoji(key);
}

function getButtonEmoji(keyOrTag) {
    if (!keyOrTag) return undefined;
    if (typeof keyOrTag === 'object') {
        if (keyOrTag.id) return { id: String(keyOrTag.id), animated: Boolean(keyOrTag.animated) };
        if (keyOrTag.tag) return getButtonEmoji(keyOrTag.tag);
        if (keyOrTag.name) return { name: keyOrTag.name };
        return undefined;
    }
    const str = String(keyOrTag).trim();
    if (!str) return undefined;
    const tagMatch = str.match(/^<(a?):([a-zA-Z0-9_]{2,32}):(\d{17,20})>$/);
    if (tagMatch) {
        return { id: tagMatch[3], animated: tagMatch[1] === 'a' };
    }
    const entry = resolveEntryWithFallback(str);
    if (entry) {
        return { id: String(entry.id), animated: Boolean(entry.animated) };
    }
    const unicodeFb = UNICODE_SAFE_FALLBACKS[str];
    return unicodeFb ? { name: unicodeFb } : undefined;
}

function getSelectMenuEmoji(keyOrTag) {
    return getButtonEmoji(keyOrTag);
}

function getEmojiUrl(key, opts = {}) {
    const entry = resolveEntryWithFallback(key);
    if (!entry) return null;
    return getEmojiUrlById(entry.id, entry.animated, opts);
}

function getRandomEmoji(category) {
    const list = emojiRegistry.getByCategory(category).filter(e => e.active !== false);
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
}

function getEmojiVariant(key, variant) {
    if (!variant) return getEmoji(key);
    const vEntry = emojiRegistry.getByKey(`${key}.${variant}`) || emojiRegistry.getByKey(`${key}_${variant}`);
    return vEntry || getEmoji(key);
}

function getAnimatedEmoji(key) {
    const direct = emojiRegistry.getByKey(key);
    if (direct && direct.animated && direct.active !== false) return direct;
    const list = emojiRegistry.getAll().filter(e =>
        e.active !== false &&
        e.animated &&
        (e.semanticKey === key || String(e.name).includes(String(key).split('.').pop()))
    );
    return list[0] || direct || null;
}

function getStaticEmoji(key) {
    const direct = emojiRegistry.getByKey(key);
    if (direct && !direct.animated && direct.active !== false) return direct;
    const list = emojiRegistry.getAll().filter(e =>
        e.active !== false &&
        !e.animated &&
        (e.semanticKey === key || String(e.name).includes(String(key).split('.').pop()))
    );
    return list[0] || direct || null;
}

function getFallbackEmoji(key) {
    const k = String(key || '').toLowerCase();
    if (UNICODE_SAFE_FALLBACKS[k]) return UNICODE_SAFE_FALLBACKS[k];
    const last = k.split(/[._]/).pop();
    const matched = Object.entries(UNICODE_SAFE_FALLBACKS).find(([uk]) => uk.endsWith(`.${last}`));
    return matched ? matched[1] : '';
}

function hasEmoji(key) {
    return Boolean(emojiRegistry.getByKey(key));
}

function validateEmojiRegistry() {
    const all = emojiRegistry.getAll();
    const missingIds = all.filter(e => !/^\d{17,20}$/.test(String(e.id || '')));
    const missingNames = all.filter(e => !e.name || e.name.length < 2);
    const duplicates = new Map();
    const dupIds = [];
    for (const e of all) {
        if (duplicates.has(e.id)) dupIds.push(e.id);
        duplicates.set(e.id, true);
    }
    return {
        valid: missingIds.length === 0 && missingNames.length === 0 && dupIds.length === 0,
        total: all.length,
        invalidIds: missingIds.length,
        invalidNames: missingNames.length,
        duplicateIds: dupIds.length
    };
}

let lastSyncAt = 0;
async function syncApplicationEmojis(client, { force = false } = {}) {
    if (!client?.application) return null;
    if (!force && Date.now() - lastSyncAt < 60 * 1000) {
        return { cached: true, total: emojiRegistry.getAll().length };
    }
    const fetched = await client.application.emojis.fetch();
    const liveIds = new Set();
    const updates = [];
    for (const [id, emoji] of fetched) {
        liveIds.add(String(id));
        const prev = emojiRegistry.getById(id) || {};
        updates.push({
            ...prev,
            id: String(emoji.id),
            name: emoji.name,
            animated: Boolean(emoji.animated),
            active: true,
            lastVerifiedAt: new Date().toISOString()
        });
    }
    // Silinen/ulaşılamayan kayıtları pasife çek (otomatik silme yerine sağlık raporu için işaretle)
    for (const e of emojiRegistry.getAll()) {
        if (!liveIds.has(String(e.id))) {
            updates.push({ ...e, active: false, lastVerifiedAt: new Date().toISOString() });
        }
    }
    emojiRegistry.upsertEntries(updates, { applicationId: client.application.id });
    lastSyncAt = Date.now();
    return { synced: fetched.size, liveTotal: fetched.size };
}

function getFallbackReport() {
    return {
        totalFallbackCount,
        byKey: [...fallbackCounters.entries()]
            .map(([key, v]) => ({ key, ...v }))
            .sort((a, b) => b.count - a.count)
    };
}

module.exports = {
    getEmoji,
    getEmojiId,
    getEmojiName,
    getEmojiMention,
    getButtonEmoji,
    getSelectMenuEmoji,
    getEmojiUrl,
    getEmojiUrlById,
    getRandomEmoji,
    getEmojiVariant,
    getAnimatedEmoji,
    getStaticEmoji,
    getFallbackEmoji,
    hasEmoji,
    validateEmojiRegistry,
    syncApplicationEmojis,
    renderProgressBar,
    getFallbackReport,
    recordFallbackUsage,
    UNSUPPORTED_CUSTOM_CONTEXTS
};
