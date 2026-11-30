'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const REGISTRY_FILE = path.join(ROOT_DIR, 'data', 'emoji-registry.json');

class EmojiRegistry {
    constructor() {
        this.loaded = false;
        this.meta = { version: 1, updatedAt: null, totalCount: 0, applicationId: null };
        this.entries = [];
        this.byKey = new Map();
        this.byName = new Map();
        this.byId = new Map();
        this.byCategory = new Map();
    }

    load(force = false) {
        if (this.loaded && !force) return this;
        this.byKey.clear();
        this.byName.clear();
        this.byId.clear();
        this.byCategory.clear();

        if (!fs.existsSync(REGISTRY_FILE)) {
            this.entries = [];
            this.loaded = true;
            return this;
        }

        let rawSemanticAliases = null;
        try {
            const raw = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8'));
            this.meta = {
                version: raw.version || 1,
                updatedAt: raw.updatedAt || null,
                totalCount: Number(raw.totalCount) || (Array.isArray(raw.entries) ? raw.entries.length : 0),
                applicationId: raw.applicationId || null
            };
            this.entries = Array.isArray(raw.entries) ? raw.entries : [];
            if (raw.semanticAliases && typeof raw.semanticAliases === 'object') {
                rawSemanticAliases = raw.semanticAliases;
            }
        } catch (err) {
            console.warn('[EmojiRegistry] Registry okuma uyarısı:', err.message);
            this.entries = [];
        }

        for (const entry of this.entries) {
            if (!entry || !entry.id) continue;
            entry.id = String(entry.id);
            entry.animated = Boolean(entry.animated);
            entry.active = entry.active !== false;

            if (entry.semanticKey) {
                const k = String(entry.semanticKey).toLowerCase();
                if (!this.byKey.has(k)) this.byKey.set(k, entry);
            }
            if (entry.name) {
                const n = String(entry.name).toLowerCase();
                if (!this.byName.has(n)) this.byName.set(n, entry);
            }
            this.byId.set(entry.id, entry);

            const cat = String(entry.category || 'genel').toLowerCase();
            if (!this.byCategory.has(cat)) this.byCategory.set(cat, []);
            this.byCategory.get(cat).push(entry);
        }

        if (rawSemanticAliases) {
            for (const [aliasKey, targetId] of Object.entries(rawSemanticAliases)) {
                const target = this.byId.get(String(targetId));
                if (target) {
                    this.byKey.set(String(aliasKey).toLowerCase(), target);
                }
            }
        }

        this.loaded = true;
        return this;
    }

    reload() {
        return this.load(true);
    }

    getByKey(key) {
        this.load();
        if (!key) return null;
        const k = String(key).toLowerCase();
        return this.byKey.get(k) || this.byName.get(k) || null;
    }

    getById(id) {
        this.load();
        return id ? (this.byId.get(String(id)) || null) : null;
    }

    getByCategory(category) {
        this.load();
        return this.byCategory.get(String(category || '').toLowerCase()) || [];
    }

    getAll() {
        this.load();
        return this.entries;
    }

    getAll() {
        this.load();
        return this.entries;
    }

    getStats() {
        this.load();
        let animated = 0;
        let staticCount = 0;
        let active = 0;
        let inactive = 0;
        const categories = {};
        const sources = {};

        for (const e of this.entries) {
            if (e.animated) animated++;
            else staticCount++;
            if (e.active !== false) active++;
            else inactive++;
            const cat = e.category || 'other';
            categories[cat] = (categories[cat] || 0) + 1;
            const src = e.source || 'unknown';
            sources[src] = (sources[src] || 0) + 1;
        }

        return {
            updatedAt: this.meta.updatedAt,
            applicationId: this.meta.applicationId,
            total: this.entries.length,
            active,
            inactive,
            animated,
            static: staticCount,
            categoriesCount: Object.keys(categories).length,
            semanticKeysCount: this.byKey.size,
            categories,
            sources
        };
    }

    upsertEntries(newEntries = [], extraMeta = {}) {
        this.load();
        const byId = new Map(this.entries.map(e => [String(e.id), e]));
        for (const item of newEntries) {
            if (!item || !item.id) continue;
            const idStr = String(item.id);
            const prev = byId.get(idStr) || {};
            byId.set(idStr, { ...prev, ...item, id: idStr });
        }
        const merged = [...byId.values()];
        const payload = {
            version: 1,
            updatedAt: new Date().toISOString(),
            applicationId: extraMeta.applicationId || this.meta.applicationId,
            totalCount: merged.length,
            entries: merged
        };
        fs.mkdirSync(path.dirname(REGISTRY_FILE), { recursive: true });
        fs.writeFileSync(REGISTRY_FILE, JSON.stringify(payload, null, 2), 'utf8');
        this.reload();
        return payload;
    }
}

module.exports = {
    EmojiRegistry,
    emojiRegistry: new EmojiRegistry(),
    REGISTRY_FILE
};
