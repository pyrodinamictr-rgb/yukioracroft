'use strict';

const kapsamliLog = require('../sistemler/kapsamliChatLogMotoru.js');

module.exports = {
    name: 'messageReactionAdd',
    async execute(reaction, user, client) {
        if (!user || user.bot) return;

        // Kısmi (partial) yapıları tam nesneye çek
        if (reaction.partial) {
            try {
                await reaction.fetch();
            } catch {
                return;
            }
        }

        if (reaction.message?.partial) {
            try {
                await reaction.message.fetch();
            } catch {}
        }

        kapsamliLog.tepkiEklendiLog(reaction, user, client);
    }
};
