// Discord.js Interaction prototype safety patches
try {
    const djs = require('discord.js');
    function sanitizeInteractionOpts(options) {
        if (!options || typeof options !== 'object' || Array.isArray(options)) return options;
        if (options.ephemeral) {
            const { ephemeral, ...rest } = options;
            rest.flags = (rest.flags || 0) | 64;
            return rest;
        }
        return options;
    }

    const classes = [djs.MessageComponentInteraction, djs.CommandInteraction, djs.ModalSubmitInteraction];
    for (const cls of classes) {
        if (!cls || !cls.prototype) continue;
        if (cls.prototype.update && !cls.prototype.__patched_update) {
            const origUpdate = cls.prototype.update;
            cls.prototype.update = async function(options) {
                if (this.deferred || this.replied) {
                    try { return await this.editReply(options); }
                    catch (err) { if ([10062, 40060].includes(Number(err?.code))) return null; throw err; }
                }
                try { return await origUpdate.call(this, options); }
                catch (err) {
                    const code = Number(err?.code);
                    if ([10062, 40060].includes(code)) return null;
                    if (this.message?.edit) {
                        try { return await this.message.edit(options); } catch {}
                    }
                    throw err;
                }
            };
            cls.prototype.__patched_update = true;
        }
        if (cls.prototype.reply && !cls.prototype.__patched_reply) {
            const origReply = cls.prototype.reply;
            cls.prototype.reply = async function(options) {
                const safeOptions = sanitizeInteractionOpts(options);
                if (this.deferred || this.replied) {
                    try { return await this.followUp(safeOptions); }
                    catch (err) { if ([10062, 40060].includes(Number(err?.code))) return null; throw err; }
                }
                try { return await origReply.call(this, safeOptions); }
                catch (err) {
                    const code = Number(err?.code);
                    if ([10062, 40060].includes(code)) return null;
                    throw err;
                }
            };
            cls.prototype.__patched_reply = true;
        }
        if (cls.prototype.followUp && !cls.prototype.__patched_followUp) {
            const origFollowUp = cls.prototype.followUp;
            cls.prototype.followUp = async function(options) {
                const safeOptions = sanitizeInteractionOpts(options);
                try { return await origFollowUp.call(this, safeOptions); }
                catch (err) {
                    const code = Number(err?.code);
                    if ([10062, 40060].includes(code)) return null;
                    throw err;
                }
            };
            cls.prototype.__patched_followUp = true;
        }
        if (cls.prototype.deferUpdate && !cls.prototype.__patched_deferUpdate) {
            const origDeferUpdate = cls.prototype.deferUpdate;
            cls.prototype.deferUpdate = async function(options) {
                if (this.deferred || this.replied) return;
                try { return await origDeferUpdate.call(this, options); }
                catch (err) { if ([10062, 40060].includes(Number(err?.code))) return null; throw err; }
            };
            cls.prototype.__patched_deferUpdate = true;
        }
        if (cls.prototype.deferReply && !cls.prototype.__patched_deferReply) {
            const origDeferReply = cls.prototype.deferReply;
            cls.prototype.deferReply = async function(options) {
                if (this.deferred || this.replied) return;
                const safeOptions = sanitizeInteractionOpts(options);
                try { return await origDeferReply.call(this, safeOptions); }
                catch (err) { if ([10062, 40060].includes(Number(err?.code))) return null; throw err; }
            };
            cls.prototype.__patched_deferReply = true;
        }
        if (cls.prototype.editReply && !cls.prototype.__patched_editReply) {
            const origEditReply = cls.prototype.editReply;
            cls.prototype.editReply = async function(options) {
                try { return await origEditReply.call(this, options); }
                catch (err) {
                    const code = Number(err?.code);
                    if ([10062, 40060].includes(code)) return null;
                    if (this.message?.edit) {
                        try { return await this.message.edit(options); } catch {}
                    }
                    throw err;
                }
            };
            cls.prototype.__patched_editReply = true;
        }
    }
} catch {}

const MODAL_ACAN_ETKILESIMLER = new Set([
    'desk_submit_modal',
    'oneri_btn_gonder',
    'oneri_kategori_sec',
    'ayar_antinuke_istisna',
    'ayar_yedek_yukle_secim',
    'ayar_yedek_sil_secim',
    'ayar_motor_buton_gunluk',
    'ekonomi_sablon_secim',
    'ekonomi_item_duzenle_onay',
    'ayar_hg_mesaj_duzenle',
    'ayar_sayi_odul_belirle',
    'ayar_seviye_mesaj_ac',
    'ayar_etkinlik_degerler',
    'ayar_ticket_kat_ekle',
    's_yeni_btn',
    'yetkili_basvuru_pozisyon:sohbet',
    'yetkili_basvuru_pozisyon:partner',
    'yetkili_basvuru_pozisyon:ses',
    'sikayet_btn:sunucu_ici',
    'sikayet_btn:yetkili_sikayet',
    'sikayet_btn:uye_sikayet',
    'sikayet_kategori_sec',
    'borsa_btn_al',
    'borsa_btn_sat'
]);

const MODAL_ACAN_SLASH_KOMUTLARI = new Set([
    'embed-olustur',
    'embed-oluştur'
]);

const HERKESE_ACIK_SLASH_KOMUTLARI = new Set([
    'gonder',
    'profil',
    'rank',
    'sat',
    'sistem',
    'top',
    'bj',
    'gunluk',
    'mayintarlasi',
    'mayıntarlası',
    'rulet',
    'slot',
    'yazitura',
    'yardim',
    'yardım',
    'balik',
    'balık',
    'maden',
    'borsa',
    'duello',
    'soygun',
    'evlen',
    'bosan',
    'boşan',
    'biyografi',
    'dogumgunu',
    'doğumgünü',
    'botbilgi',
    'patlat',
    'komutlar',
    'oneri',
    'öneri',
    'ban',
    'unban'
]);

function secimMenusuMu(interaction) {
    return interaction.isAnySelectMenu?.()
        || interaction.isStringSelectMenu?.()
        || interaction.isChannelSelectMenu?.()
        || interaction.isRoleSelectMenu?.()
        || interaction.isUserSelectMenu?.()
        || interaction.isMentionableSelectMenu?.();
}

function ayarBileseniMi(interaction) {
    if (!(interaction.isButton?.() || secimMenusuMu(interaction))) return false;
    const id = String(interaction.customId || '');
    if (id.startsWith('ozeloda_at_') || id.startsWith('ozeloda_devret_') || id.startsWith('ozeloda_izinver_') || id.startsWith('ozeloda_izinkaldir_') || id.startsWith('ozeloda_secim_') || id === 'itiraf_kurallar_bilgi') {
        return false;
    }
    return id.startsWith('ayar_')
        || id.startsWith('oneri_oy_')
        || id.startsWith('oneri_yonetim_kabul:')
        || id.startsWith('oneri_yonetim_incele:')
        || id.startsWith('modal_')
        || id.startsWith('yedek_')
        || id.startsWith('ekonomi_')
        || id.startsWith('s_')
        || id.startsWith('app_emoji_')
        || id.startsWith('kurulum_')
        || id.startsWith('setup_')
        || id.startsWith('mayin_')
        || id.startsWith('market_')
        || id.startsWith('ozeloda_')
        || id.startsWith('itiraf_')
        || id.startsWith('iliski_')
        || id.startsWith('davet_')
        || id.startsWith('ceza_')
        || id.startsWith('kumar_')
        || id.startsWith('borsa_')
        || id.startsWith('kayit_')
        || id.startsWith('sayac_panel_')
        || id.startsWith('otocevap_panel_')
        || id.startsWith('whitelist_panel_')
        || id.startsWith('yardim_')
        || id.startsWith('komutlar_')
        || id.startsWith('panel_')
        || id.startsWith('partnerstat_')
        || id.startsWith('ticket_puan:')
        || id.startsWith('profil_kart_tema:')
        || id === 'ana_menuye_don';
}

function modalAcacakMi(interaction) {
    const id = String(interaction.customId || '');
    return id === 'desk_submit_modal' ||
        id === 'karantina_mazeret_ac' ||
        id.startsWith('profil_bio_ac:') ||
        id === 'oneri_btn_gonder' ||
        id === 'oneri_kategori_sec' ||
        id.startsWith('oneri_yonetim_red:') ||
        id.startsWith('ayar_ticket_kmetin:') ||
        MODAL_ACAN_ETKILESIMLER.has(id) ||
        id.startsWith('s_para_btn_') ||
        id.startsWith('app_emoji_modal_ac:') ||
        id.startsWith('ozeloda_limit_') ||
        id.startsWith('ozeloda_isim_') ||
        id === 'itiraf_modal_ac' ||
        id.startsWith('yetkili_basvuru_pozisyon:') ||
        id.startsWith('yetkili_basvuru_red:') ||
        id.startsWith('sikayet_btn:') ||
        id.startsWith('sikayet_btn_modal_ac:') ||
        id.startsWith('sikayet_yonetim_coz:') ||
        id.startsWith('sikayet_yonetim_red:') ||
        id === 'sikayet_kategori_sec' ||
        id.startsWith('iliski_btn_yatir_') ||
        id.startsWith('iliski_btn_cek_') ||
        id.startsWith('ceza_btn_uyar_') ||
        id.startsWith('ceza_modal_uyar_') ||
        (interaction.isStringSelectMenu?.() && id.startsWith('ceza_uyar_secim:') && interaction.values?.[0] === 'ozel') ||
        id === 'kumar_btn_slot' ||
        id === 'kumar_btn_yazitura' ||
        id === 'borsa_btn_al' ||
        id === 'borsa_btn_sat' ||
        id === 'embed_btn_modal_ac';
}

function slashKomutuEphemeralMi(interaction) {
    if (interaction.commandName === 'karaliste') return interaction.options?.getBoolean?.('gizli') ?? true;
    return !HERKESE_ACIK_SLASH_KOMUTLARI.has(interaction.commandName);
}

function rotaBul(i) {
    const id = String(i.customId || '');
    const type = i.isChatInputCommand?.() ? 'slash' : i.isModalSubmit?.() ? 'modal_submit' : 'component';
    let mode = 'reply', ephemeral = true, expired = false;
    if (type === 'slash') {
        mode = (MODAL_ACAN_SLASH_KOMUTLARI.has(i.commandName) || (i.commandName === 'partner' && i.inGuild?.() !== false && i.options?.getSubcommand?.() === 'basvur')) ? 'modal' : 'reply';
        ephemeral = slashKomutuEphemeralMi(i);
    } else if (/^(?:onay_ver|iptal_et|ticaret_kabul|ticaret_red|bj_cek|bj_dur|bj_double|embed_duzenle_secim)$/.test(id)
        || id.startsWith('modal_embed_duzenle_')
        || id.startsWith('rulet_renk_')
        || id.startsWith('evlilik_')
        || id.startsWith('bosanma_')
        || id.startsWith('duello_')) {
        expired = true; // Active sessions override this using guild/message/user/token.
    } else if (type === 'modal_submit') {
        const separate = id === 'embed_olustur_modal' || id === 'desk_modal_partner_text' || id === 'karantina_mazeret_modal' || id.startsWith('profil_bio_modal:') || /^ticket_modal_/.test(id)
            || ['ayar_modal_antinuke_istisna', 'ayar_modal_yedek_yukle', 'ayar_modal_yedek_sil'].includes(id)
            || id.startsWith('oneri_modal:') || id.startsWith('oneri_red_modal:')
            || id.startsWith('yetkili_modal:') || id.startsWith('yetkili_red_modal:')
            || id.startsWith('sikayet_modal:') || id.startsWith('sikayet_coz_modal:') || id.startsWith('sikayet_red_modal:');
        const panel = /^(?:ayar_|ekonomi_|s_|rmenu_|cekilis_kurulum_|gorsel_studyo_|app_emoji_)/.test(id);
        mode = !separate && panel && i.isFromMessage?.() && i.message ? 'update' : 'reply';
    } else if (modalAcacakMi(i) || id === 'ticket_kategori_secim'
        || /^cekilis_kurulum_(?:sure|detay|mesaj):/.test(id) || /^gorsel_studyo_json_ac:/.test(id)
        || ['rmenu_panel_yeni', 'rmenu_builder_tasarim_ac', 'rmenu_builder_seviye_ac'].includes(id)) {
        mode = 'modal';
    } else if (ayarBileseniMi(i) || /^cekilis_kurulum_/.test(id)
        || (id.startsWith('rmenu_') && !/^rmenu_\d+$/.test(id)) || id.startsWith('gorsel_studyo_')
        || /^(kapat|ac)_(ses|mesaj_silme|mesaj_duzenleme|etiket)_bildirim$/.test(id)
        || ['eula_kabul', 'eula_red', 'evrensel_navigasyon'].includes(id)
        || /^(market|envanter)_sayfa_\d+$/.test(id)) {
        mode = 'update';
    }
    if (i.inGuild?.() === false) ephemeral = false;
    return { owner: 'central', type, mode, target: mode === 'update' ? 'source' : mode,
        visibility: ephemeral ? 'ephemeral' : 'public', ephemeral, expired };
}

const lifecycle = require('./interactionLifecycle.js');
const durumGetir = i => lifecycle.stateFor(i, rotaBul(i));
function merkeziSahiplen(i) {
    const s = durumGetir(i);
    return { ...s.route, process: lifecycle.claimCentral(s) };
}
const merkeziOnayla = i => {
    const s = durumGetir(i);
    return s.route.owner === 'central' ? lifecycle.acknowledge(i, s) : Promise.resolve(false);
};
const ackDogrula = i => lifecycle.assertAcknowledged(durumGetir(i), i);
const yanitiDuzenle = (i, p) => lifecycle.edit(i, durumGetir(i), p);
const ekYanit = (i, p) => {
    const s = durumGetir(i);
    return s.route.mode === 'reply' && !s.completed
        ? lifecycle.respond(i, s, p) : lifecycle.followUp(i, s, p);
};
async function kaynakMesajiDuzenle(i, payload) {
    await ackDogrula(i);
    return lifecycle.notify(i, durumGetir(i), () => i.message.edit(payload));
}
const guvenliEtkilesimYaniti = (i, p) => lifecycle.respond(i, durumGetir(i), p);
const guvenliMesajGuncelle = yanitiDuzenle;
const guvenliHataYaniti = (i, p) => lifecycle.errorResponse(i, durumGetir(i), p);
const modalGoster = (i, m) => lifecycle.showModal(i, durumGetir(i), m);
const collectorOturumu = lifecycle.registerSession;
const oturumuKapat = lifecycle.closeSession;
const collectorCalistir = (s, i, handler) => lifecycle.runCollector(s, i, durumGetir(i), handler);

function collectorBagla(collector, session, handler) {
    if (!collector) return;
    if (typeof collector.on === 'function') collector.on('collect', i => collectorCalistir(session, i, handler));
    if (typeof collector.once === 'function') collector.once('end', () => oturumuKapat(session));
}

function collectorSonlaninca(collector, session, handler) {
    if (!collector || typeof collector.on !== 'function') return;
    collector.on('end', async (...args) => {
        await session.finished;
        try { await handler(...args); }
        catch (error) { console.error('[collector:end]', { code: error?.code || error?.name }); }
    });
}

async function bilesenBekle(message, interaction, { customId, time }) {
    const session = collectorOturumu({ interaction, message, userId: interaction.user.id,
        filter: i => i.customId === customId, mode: 'modal', time, once: true });
    try {
        const i = await message.awaitMessageComponent({ filter: i => lifecycle.matches(session, i), time });
        return await collectorCalistir(session, i, async () => i);
    } finally { oturumuKapat(session); }
}

async function modalAcVeBekle(i, modal, { time }) {
    // Caller includes the opener interaction ID in the modal ID. No other form
    // from the same user can satisfy this session, including in another guild.
    const id = modal.data.custom_id;
    const session = collectorOturumu({ interaction: i, userId: i.user.id,
        filter: form => form.customId === id, mode: 'reply', time, once: true });
    const waiting = i.awaitModalSubmit({ filter: form => lifecycle.matches(session, form), time });
    // Observe timeouts even if showModal fails first.
    waiting.catch(() => {});
    try {
        if (!await modalGoster(i, modal)) return null;
        const form = await waiting;
        return await collectorCalistir(session, form, async () => form);
    } finally { oturumuKapat(session); }
}

// Interaction.update race condition guard (DiscordAPIError 10062 / 40060)
try {
    const {
        ButtonInteraction,
        StringSelectMenuInteraction,
        RoleSelectMenuInteraction,
        ChannelSelectMenuInteraction,
        UserSelectMenuInteraction,
        MentionableSelectMenuInteraction
    } = require('discord.js');

    const classes = [
        ButtonInteraction,
        StringSelectMenuInteraction,
        RoleSelectMenuInteraction,
        ChannelSelectMenuInteraction,
        UserSelectMenuInteraction,
        MentionableSelectMenuInteraction
    ];

    for (const cls of classes) {
        if (cls && cls.prototype && cls.prototype.update && !cls.prototype.__yukiora_wrapped) {
            const origUpdate = cls.prototype.update;
            cls.prototype.update = async function(...args) {
                try {
                    return await origUpdate.apply(this, args);
                } catch (err) {
                    const code = Number(err?.code || err?.rawError?.code);
                    if (code === 10062 || code === 40060) return null;
                    throw err;
                }
            };
            cls.prototype.__yukiora_wrapped = true;
        }
    }
} catch {}

module.exports = {
    MODAL_ACAN_ETKILESIMLER, MODAL_ACAN_SLASH_KOMUTLARI, HERKESE_ACIK_SLASH_KOMUTLARI,
    ayarBileseniMi, modalAcacakMi, slashKomutuEphemeralMi, rotaBul, durumGetir,
    merkeziSahiplen, merkeziOnayla, ackDogrula, yanitiDuzenle, ekYanit, modalGoster,
    guvenliEtkilesimYaniti, guvenliMesajGuncelle, guvenliHataYaniti,
    collectorOturumu, collectorCalistir, collectorBagla, collectorSonlaninca, oturumuKapat, bilesenBekle, modalAcVeBekle, kaynakMesajiDuzenle,
    ayarEtkilesiminiErkenOnayla: i => durumGetir(i).route.mode === 'modal' ? Promise.resolve(false) : ackDogrula(i)
};
