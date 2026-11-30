const { PermissionFlagsBits } = require('discord.js');
const uyarilar = new Map(), kuyruklar = new Map();

function rolHatasiYaz(guildId, rolId, neden, error) {
    const key = `${guildId}:${rolId || '-'}:${neden}`, now = Date.now();
    if ((uyarilar.get(key) || 0) > now) return;
    if (uyarilar.size > 1000) uyarilar.clear();
    uyarilar.set(key, now + 300000);
    console.warn('[Otomatik roller]', { guildId, rolId, neden, code: error?.code || undefined });
}
function rolEngeli(guild, rol, botUyesi) {
    if (!rol) return 'rol_silinmis';
    if (rol.guild?.id !== guild.id) return 'baska_sunucu';
    if (rol.id === guild.id) return 'everyone';
    if (rol.managed) return 'managed';
    if (!botUyesi?.permissions?.has(PermissionFlagsBits.ManageRoles)) return 'manage_roles_yok';
    if (!rol.editable) return 'rol_hiyerarsisi';
    // Same restriction already used by the self-role policy; do not grant admin automatically.
    if (rol.permissions?.has(PermissionFlagsBits.Administrator)) return 'administrator_rolu';
    return null;
}
async function rolBaglaminiGetir(guild) {
    try {
        const roller = await guild.roles.fetch();
        const botUyesi = guild.members.me || await guild.members.fetchMe();
        return { roller, botUyesi, bulunamayan: new Set() };
    } catch (error) {
        rolHatasiYaz(guild.id, null, 'rol_fetch_hatasi', error);
        return null;
    }
}
function guvenliRoluBul(guild, id, baglam) {
    if (!baglam) return null;
    const rol = baglam.bulunamayan.has(id) ? null : baglam.roller.get(id);
    const neden = rolEngeli(guild, rol, baglam.botUyesi);
    if (neden) { rolHatasiYaz(guild.id, id, neden); return null; }
    return rol;
}
async function uyeRolIsleminiSirala(member, islem) {
    const key = `${member.guild.id}:${member.id}`, onceki = kuyruklar.get(key);
    const promise = (onceki || Promise.resolve()).catch(() => {}).then(async () => {
        // A preceding operation may have changed roles after this member snapshot.
        const guncel = onceki ? await member.guild.members.fetch({ user: member.id, force: true }) : member;
        return islem(guncel);
    });
    kuyruklar.set(key, promise);
    try { return await promise; }
    finally { if (kuyruklar.get(key) === promise) kuyruklar.delete(key); }
}
module.exports = { rolEngeli, rolBaglaminiGetir, guvenliRoluBul, rolHatasiYaz, uyeRolIsleminiSirala };
