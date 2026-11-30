const {
    BaseGuildTextChannel,
    BaseGuildVoiceChannel,
    ButtonBuilder,
    CommandInteraction,
    DMChannel,
    Message,
    MessageComponentInteraction,
    MessagePayload,
    ModalSubmitInteraction,
    ThreadChannel
} = require('discord.js');

let BuildersButtonBuilder;
try {
    BuildersButtonBuilder = require('@discordjs/builders').ButtonBuilder;
} catch {}

function guvenliSetEmojiYamala(Klass) {
    if (!Klass?.prototype || Klass.prototype.__elysiaGuvenliEmoji) return;
    const asil = Klass.prototype.setEmoji;
    Klass.prototype.setEmoji = function(emoji) {
        if (!emoji) return this;
        try {
            return asil.call(this, emoji);
        } catch {
            return this;
        }
    };
    Object.defineProperty(Klass.prototype, '__elysiaGuvenliEmoji', { value: true });
}

guvenliSetEmojiYamala(ButtonBuilder);
if (BuildersButtonBuilder) guvenliSetEmojiYamala(BuildersButtonBuilder);

const VARSAYILAN_FILIGRAN = 'Yukiora Tech';
const AYIRAC = ' • ';
const KULLANICI_FOOTER_LIMITI = 2048;
const KURULUM = Symbol.for('elysia.embedGuvenligi.interceptor');
const YAMALI_METOT = Symbol.for('elysia.embedGuvenligi.yamaliMetot');
const SABIT_FILIGRANLAR = Object.freeze([
    VARSAYILAN_FILIGRAN,
    'Yukiora Tech',
    'Powered by Yukiora',
    'Denji • Powered by Yukiora',
    'Yukiora',
    'Denji'
]);
const bilinenFiligranlar = new Set(SABIT_FILIGRANLAR);
let aktifClient = null;

function baglamiCoz(guildVeyaClient = null, client = aktifClient) {
    const guild = guildVeyaClient?.members?.me ? guildVeyaClient : null;
    const dogrudanClient = !guild && guildVeyaClient?.user ? guildVeyaClient : null;
    return {
        guild,
        client: guild?.client || dogrudanClient || client || aktifClient
    };
}

function filigraniGetir(guildVeyaClient = null, client = aktifClient) {
    return 'Yukiora Tech';
}

function regexIcinKacir(deger) {
    return deger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function kullaniciFooteriniTemizle(deger) {
    if (typeof deger !== 'string') return '';
    return deger.trim();
}

function filigranliFooter(kullaniciFooter = '', guildVeyaClient = null, client = aktifClient) {
    return 'Yukiora Tech';
}

function gonderimBaglaminiGetir(hedef) {
    const guild = hedef?.guild || hedef?.channel?.guild || hedef?.message?.guild || null;
    const client = guild?.client
        || hedef?.client
        || hedef?.channel?.client
        || hedef?.message?.client
        || aktifClient;
    return { guild, client };
}

function embediFiligranla(embed, guild, client) {
    if (!embed || typeof embed !== 'object') return embed;
    const json = typeof embed.toJSON === 'function' ? embed.toJSON() : embed;
    if (!json || typeof json !== 'object') return embed;
    return {
        ...json,
        footer: {
            ...(json.footer || {}),
            text: filigranliFooter(json.footer?.text, guild, client)
        }
    };
}

function secenekleriFiligranla(secenekler, guild, client) {
    if (!secenekler || typeof secenekler !== 'object' || !Array.isArray(secenekler.embeds)) {
        return secenekler;
    }
    return {
        ...secenekler,
        embeds: secenekler.embeds.map(embed => embediFiligranla(embed, guild, client))
    };
}

function payloadiFiligranla(payload, guild, client) {
    if (payload instanceof MessagePayload) {
        const yeniSecenekler = secenekleriFiligranla(payload.options, guild, client);
        if (yeniSecenekler === payload.options) return payload;
        payload.options = yeniSecenekler;
        payload.body = null;
        payload.files = null;
        return payload;
    }
    return secenekleriFiligranla(payload, guild, client);
}

function metoduYamala(prototype, metotAdi) {
    const asilMetot = prototype?.[metotAdi];
    if (typeof asilMetot !== 'function' || asilMetot[YAMALI_METOT]) return;

    const yamaliMetot = function yamaliGonderimMetodu(...args) {
        if (args.length > 0) {
            const { guild, client } = gonderimBaglaminiGetir(this);
            args[0] = payloadiFiligranla(args[0], guild, client);
        }
        if (metotAdi === 'reply') {
            if (this.deferred && !this.replied) {
                if (typeof this.editReply === 'function') {
                    if (args[0] && typeof args[0] === 'object' && !Array.isArray(args[0])) {
                        const { flags, ephemeral, ...diger } = args[0];
                        return this.editReply(diger);
                    }
                    return this.editReply(...args);
                }
            } else if (this.replied) {
                if (typeof this.followUp === 'function') {
                    return this.followUp(...args);
                }
            }
        } else if (metotAdi === 'update') {
            if (this.deferred || this.replied) {
                if (typeof this.editReply === 'function') {
                    if (args[0] && typeof args[0] === 'object' && !Array.isArray(args[0])) {
                        const { flags, ephemeral, ...diger } = args[0];
                        return this.editReply(diger);
                    }
                    return this.editReply(...args);
                }
            }
        }
        return asilMetot.apply(this, args);
    };
    Object.defineProperty(yamaliMetot, YAMALI_METOT, { value: true });
    Object.defineProperty(prototype, metotAdi, {
        configurable: true,
        writable: true,
        value: yamaliMetot
    });
}

function kur(client = null) {
    if (client) aktifClient = client;
    if (Message.prototype[KURULUM]) return;

    for (const metot of ['reply', 'editReply', 'followUp']) {
        metoduYamala(CommandInteraction.prototype, metot);
        metoduYamala(MessageComponentInteraction.prototype, metot);
        metoduYamala(ModalSubmitInteraction.prototype, metot);
    }
    metoduYamala(MessageComponentInteraction.prototype, 'update');
    metoduYamala(ModalSubmitInteraction.prototype, 'update');

    for (const prototype of [
        BaseGuildTextChannel.prototype,
        BaseGuildVoiceChannel.prototype,
        ThreadChannel.prototype,
        DMChannel.prototype
    ]) {
        metoduYamala(prototype, 'send');
    }

    metoduYamala(Message.prototype, 'reply');
    metoduYamala(Message.prototype, 'edit');

    if (ButtonBuilder?.prototype && !ButtonBuilder.prototype.__elysiaGuvenliEmoji) {
        const asilSetEmoji = ButtonBuilder.prototype.setEmoji;
        ButtonBuilder.prototype.setEmoji = function(emoji) {
            if (!emoji) return this;
            try {
                return asilSetEmoji.call(this, emoji);
            } catch {
                return this;
            }
        };
        Object.defineProperty(ButtonBuilder.prototype, '__elysiaGuvenliEmoji', { value: true });
    }

    Object.defineProperty(Message.prototype, KURULUM, { value: true });
}

// Modül yüklendiği an prototipleri otomatik yamala
try {
    kur();
} catch (e) {
    console.warn('[embedGuvenligi] Otomatik yama uyarısı:', e.message);
}

module.exports = {
    FILIGRAN: VARSAYILAN_FILIGRAN,
    KULLANICI_FOOTER_LIMITI,
    filigraniGetir,
    filigranliFooter,
    payloadiFiligranla,
    kur
};
