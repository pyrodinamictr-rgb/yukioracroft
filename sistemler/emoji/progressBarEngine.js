'use strict';

const { emojiRegistry } = require('./emojiRegistry.js');

const SUPPORTED_BAR_THEMES = new Set(['purple', 'ice', 'emerald', 'gold', 'crimson', 'pink']);

const THEME_ALIASES = {
    mor: 'purple',
    violet: 'purple',
    yukiora: 'purple',
    mavi: 'ice',
    blue: 'ice',
    buz: 'ice',
    winter: 'ice',
    yesil: 'emerald',
    green: 'emerald',
    altin: 'gold',
    yellow: 'gold',
    ates: 'crimson',
    red: 'crimson',
    kirmizi: 'crimson',
    pembe: 'pink'
};

function resolveThemeName(theme = 'purple') {
    const t = String(theme || 'purple').toLowerCase();
    if (SUPPORTED_BAR_THEMES.has(t)) return t;
    return THEME_ALIASES[t] || 'purple';
}

function formatTag(entry) {
    if (!entry || !entry.id || !entry.name) return '';
    return entry.animated ? `<a:${entry.name}:${entry.id}>` : `<:${entry.name}:${entry.id}>`;
}

/**
 * 0.0 - 1.0 arasındaki ilerleme oranını çok temalı özel emoji progress barına çevirir.
 * Emojiler registry'de bulunmazsa temiz Unicode bar fallback döner.
 */
function renderProgressBar(ratio = 0, options = {}) {
    const r = Math.min(1, Math.max(0, Number(ratio) || 0));
    const segments = Math.min(15, Math.max(3, Number(options.segments || options.parcaSayisi || 10)));
    const theme = resolveThemeName(options.theme || options.tema || 'purple');

    const leftEmpty = emojiRegistry.getByKey(`pbar_${theme}_left_empty`) || emojiRegistry.getByKey('pbar_purple_left_empty');
    const leftFilled = emojiRegistry.getByKey(`pbar_${theme}_left_filled`);
    const midEmpty = emojiRegistry.getByKey(`pbar_${theme}_mid_empty`) || emojiRegistry.getByKey('pbar_purple_mid_empty');
    const midFilled = emojiRegistry.getByKey(`pbar_${theme}_mid_filled`);
    const midHalf = emojiRegistry.getByKey(`pbar_${theme}_mid_half`);
    const rightEmpty = emojiRegistry.getByKey(`pbar_${theme}_right_empty`) || emojiRegistry.getByKey('pbar_purple_right_empty');
    const rightFilled = emojiRegistry.getByKey(`pbar_${theme}_right_filled`);

    const hasFullSet = leftEmpty && leftFilled && midEmpty && midFilled && rightEmpty && rightFilled;

    if (!hasFullSet) {
        const filled = Math.round(r * segments);
        return '▰'.repeat(filled) + '▱'.repeat(segments - filled);
    }

    const exactFill = r * segments;
    const fullCount = Math.floor(exactFill);
    const hasHalf = (exactFill - fullCount) >= 0.4 && (exactFill - fullCount) < 0.85;

    let out = '';
    for (let i = 0; i < segments; i++) {
        if (i === 0) {
            out += formatTag(i < exactFill ? leftFilled : leftEmpty);
        } else if (i === segments - 1) {
            out += formatTag(i + 0.5 <= exactFill ? rightFilled : rightEmpty);
        } else if (i < fullCount) {
            out += formatTag(midFilled);
        } else if (i === fullCount && hasHalf && midHalf) {
            out += formatTag(midHalf);
        } else {
            out += formatTag(midEmpty);
        }
    }
    return out;
}

module.exports = {
    SUPPORTED_BAR_THEMES,
    resolveThemeName,
    renderProgressBar
};
