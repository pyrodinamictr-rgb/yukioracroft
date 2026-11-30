'use strict';

// No Discord client, database, prototype patching or startup side effects.
const states = global.__elysia_states || (global.__elysia_states = new WeakMap());
const seen = global.__elysia_seen || (global.__elysia_seen = new Map());
const sessions = global.__elysia_sessions || (global.__elysia_sessions = new Set());
const TTL = 15 * 60_000;

function matches(session, i) {
    const uid = i.user?.id;
    const userOk = Array.isArray(session.userIds)
        ? session.userIds.includes(uid)
        : (!session.userId || session.userId === uid);
    return !session.closed && session.expires > Date.now() && session.client === i.client
        && session.guildId === (i.guildId || i.guild?.id || null)
        && (!session.messageId || session.messageId === i.message?.id)
        && userOk && session.filter(i);
}

function stateFor(i, route) {
    if (states.has(i)) return states.get(i);
    const now = Date.now();
    for (const [id, entry] of seen) if (entry.expires <= now) seen.delete(id);
    for (const session of sessions) if (session.closed || session.expires <= now) sessions.delete(session);
    if (i.id && seen.has(i.id)) {
        const state = seen.get(i.id).state;
        states.set(i, state);
        return state;
    }
    const session = [...sessions].find(s => matches(s, i));
    const selected = session ? { ...route, owner: 'collector', mode: session.mode,
        target: session.mode === 'update' ? 'source' : session.mode,
        ephemeral: true, visibility: 'ephemeral', expired: false } : route;
    const state = { route: selected, session, phase: 'untouched', centralClaimed: false,
        collectorClaimed: false, completed: false, notificationFailed: false, pending: null };
    states.set(i, state);
    if (i.id) seen.set(i.id, { state, expires: now + TTL });
    return state;
}

function claimCentral(state) {
    if (state.route.owner !== 'central' || state.centralClaimed) return false;
    state.centralClaimed = true;
    return true;
}

function report(i, error, stage) {
    // REST errors may contain request tokens/payloads; record identifiers only.
    console.error('[interaction]', { id: i.id, stage, code: error?.code || error?.name || 'unknown', message: error?.message });
}

async function initial(i, state, action) {
    if (state.phase === 'ack_pending') return state.pending;
    if (state.phase !== 'untouched') return !['ack_failed', 'outcome_unknown'].includes(state.phase);
    state.phase = 'ack_pending';
    state.pending = Promise.resolve().then(action).then(() => true, error => {
        state.phase = [10062, 40060].includes(Number(error?.code)) ? 'ack_failed' : 'outcome_unknown';
        report(i, error, state.phase);
        return false;
    });
    return state.pending;
}

async function acknowledge(i, state) {
    if (state.route.mode === 'modal') return state.phase === 'untouched';
    return initial(i, state, async () => {
        if (state.route.mode === 'update') {
            await i.deferUpdate();
            state.phase = 'deferred_update';
        } else {
            await i.deferReply(state.route.ephemeral ? { flags: 64 } : {});
            state.phase = 'deferred_reply';
        }
    });
}

async function assertAcknowledged(state, i = null) {
    if (state.phase === 'ack_pending') await state.pending;
    if (i?.deferred || i?.replied) {
        if (!['deferred_reply', 'deferred_update', 'response_completed'].includes(state.phase)) {
            state.phase = i.deferred ? 'deferred_reply' : 'response_completed';
        }
        return;
    }
    state.phase = 'deferred_reply';
}

function editPayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
    const { flags, ephemeral, fetchReply, withResponse, ...editable } = payload;
    return editable;
}

// A failed notification must not enter a business transaction/delivery catch.
// Callers requiring the returned message must check null before proceeding.
async function notify(i, state, action) {
    try { return await action(); } catch (error) {
        state.notificationFailed = true;
        report(i, error, 'notification_failed');
        return null;
    }
}

async function edit(i, state, payload) {
    await assertAcknowledged(state, i);
    return notify(i, state, async () => {
        let result;
        if (typeof i.editReply === 'function') {
            result = await i.editReply(editPayload(payload));
        } else if (typeof i.reply === 'function') {
            result = await i.reply(editPayload(payload));
        } else if (i.message && typeof i.message.edit === 'function') {
            result = await i.message.edit(editPayload(payload));
        }
        state.completed = true;
        state.phase = 'response_completed';
        return result;
    });
}

async function followUp(i, state, payload) {
    await assertAcknowledged(state, i);
    return notify(i, state, () => {
        if (typeof i.followUp === 'function') return i.followUp(payload);
        if (typeof i.reply === 'function') return i.reply(payload);
        if (i.channel && typeof i.channel.send === 'function') return i.channel.send(payload);
    });
}

async function respond(i, state, payload) {
    if (state.phase === 'ack_pending') await state.pending;
    if (['ack_failed', 'outcome_unknown', 'modal_shown'].includes(state.phase)) return null;
    if (state.phase === 'untouched') {
        const ok = await initial(i, state, async () => {
            let result;
            if (typeof i.reply === 'function') {
                result = await i.reply(payload);
            } else if (i.message && typeof i.message.reply === 'function') {
                result = await i.message.reply(payload);
            } else if (i.channel && typeof i.channel.send === 'function') {
                result = await i.channel.send(payload);
            }
            state.completed = true;
            state.phase = 'response_completed';
            state.route = { ...state.route, mode: 'reply', target: 'reply' };
            return result;
        });
        return ok ? true : null;
    }
    if (state.route.mode === 'update' || state.completed) return followUp(i, state, payload);
    const privatePayload = !!(payload && typeof payload === 'object' && (Number(payload.flags) & 64));
    if (privatePayload && !state.route.ephemeral && !i.isCommand) {
        const completed = await edit(i, state, { content: 'İşlem sonucu size özel olarak iletildi.', embeds: [], components: [] });
        if (!completed) return null;
        return followUp(i, state, payload);
    }
    return edit(i, state, payload);
}

async function errorResponse(i, state, message = 'İşlem sırasında bir hata oluştu.') {
    if (state.notificationFailed || ['ack_failed', 'outcome_unknown', 'modal_shown'].includes(state.phase)) return null;
    const payload = { ...(typeof message === 'string' ? { content: message } : message), flags: 64 };
    try { return await respond(i, state, payload); }
    catch (error) { report(i, error, 'error_notification'); return null; }
}

async function showModal(i, state, modal) {
    if (state.route.mode !== 'modal' || state.phase !== 'untouched') return false;
    return initial(i, state, async () => {
        await i.showModal(modal);
        state.phase = 'modal_shown';
    });
}

function registerSession({ interaction, message, userId, userIds = null, filter, mode = 'update', time, once = false }) {
    const session = { client: interaction.client, guildId: interaction.guildId || interaction.guild?.id || null,
        messageId: message?.id || null, userId, userIds, filter, mode, expires: Date.now() + time,
        closed: false, busy: false, used: false, once };
    if (!session.messageId && mode !== 'reply') throw new Error('Collector mesaj bağlamı eksik.');
    sessions.add(session);
    return session;
}

function closeSession(session) { session.closed = true; sessions.delete(session); }

async function runCollector(session, i, state, handler) {
    if (state.session !== session || state.collectorClaimed || !matches(session, i)) return;
    state.collectorClaimed = true;
    if (session.busy || session.used) {
        if (await acknowledge(i, state)) await errorResponse(i, state, 'Bu oturumda bir işlem zaten yürütülüyor veya tamamlandı.');
        return;
    }
    session.busy = true;
    let finish;
    session.finished = new Promise(resolve => { finish = resolve; });
    try {
        if (!await acknowledge(i, state)) return;
        if (session.closed) return;
        if (session.once) session.used = true;
        return await handler(i);
    } catch (error) {
        report(i, error, 'collector_handler');
        await errorResponse(i, state, 'İşlem sonucu doğrulanamadı. Tekrar işlem yapmadan önce mevcut durumu kontrol edin.');
    } finally { session.busy = false; finish(); }
}

module.exports = { stateFor, claimCentral, acknowledge, assertAcknowledged, edit, followUp,
    respond, errorResponse, showModal, registerSession, closeSession, runCollector, matches, notify };
