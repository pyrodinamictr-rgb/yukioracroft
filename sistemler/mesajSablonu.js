'use strict';

const ETIKET = /\{([^{}]+)\}/g;
const has = (o, k) => Object.hasOwn(o, k);
function metniKacir(value) { return String(value ?? '').replace(/([\\*_`~|>\[\]])/g, '\\$1'); }
function sablonuDogrula(template, registry) {
    if (typeof template !== 'string' || !template.trim()) throw new Error('Mesaj boş olamaz.');
    if (template.length > 2000) throw new Error('Mesaj en fazla 2000 karakter olabilir.');
    for (const [, key] of template.matchAll(ETIKET)) {
        if (!has(registry.variables, key.toLowerCase())) throw new Error(`Bilinmeyen değişken: {${key}}`);
    }
    return template;
}
function sablonuIsle(template, context, registry, { legacy = false, preview = false } = {}) {
    const source = typeof template === 'string' && template.trim() ? template : registry.defaultTemplate;
    if (!legacy) sablonuDogrula(source, registry);
    const warnings = [];
    const content = source.replace(ETIKET, (literal, original) => {
        const key = original.toLowerCase();
        if (!has(registry.variables, key)) { warnings.push(`Bilinmeyen değişken: ${original}`); return literal; }
        const meta = registry.variables[key], contextKey = meta.alias || key;
        const value = has(context, contextKey) ? context[contextKey] : '';
        if (!['string', 'number'].includes(typeof value)) return '';
        return meta.type === 'text' ? metniKacir(value) : String(value);
    }).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!content || content.length > 2000) throw new Error('İşlenmiş mesaj 1–2000 karakter arasında olmalı.');
    const userId = context[registry.mentionPolicy?.targetUserKey];
    return { content, warnings, allowedMentions: { parse: [],
        users: !preview && /^\d{16,22}$/.test(userId) ? [userId] : [], roles: [], repliedUser: false } };
}
module.exports = { sablonuIsle, sablonuDogrula, metniKacir };
