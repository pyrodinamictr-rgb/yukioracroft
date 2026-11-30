/**
 * Yetkilendirme ve İzin Kontrol Modülü
 */

const { PermissionFlagsBits } = require('discord.js');
const config = require('../config/env');

/**
 * Kullanıcının bot sahibi olup olmadığını kontrol eder.
 * @param {string} userId
 * @returns {boolean}
 */
function isBotOwner(userId) {
  if (!config.BOT_OWNER_ID) return false;
  return userId === config.BOT_OWNER_ID;
}

/**
 * Üyenin yönetici veya yetkili olup olmadığını kontrol eder.
 * @param {import('discord.js').GuildMember} member
 * @param {string|null} [dynamicAdminRoleId] - Veritabanından gelen dinamik rol ID'si
 * @param {string|Array<string>|null} [dynamicAdminUserIds] - Panelden seçilen yetkili üyeler
 * @param {string|null} [dynamicStaffRoleId] - Partner Yetkilisi Rolü
 * @returns {boolean}
 */
function isAdmin(member, dynamicAdminRoleId = null, dynamicAdminUserIds = null, dynamicStaffRoleId = null) {
  if (!member) return false;

  // Bot sahibi her zaman tam yetkilidir
  if (isBotOwner(member.id)) return true;

  // Discord sunucu yöneticisi yetkisi
  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  // Ortam değişkenindeki yetkili rolü
  if (config.ADMIN_ROLE_ID && member.roles && member.roles.cache.has(config.ADMIN_ROLE_ID)) {
    return true;
  }

  // Ortam değişkenindeki partner yetkilisi rolü
  if (config.STAFF_ROLE_ID && member.roles && member.roles.cache.has(config.STAFF_ROLE_ID)) {
    return true;
  }

  // Veritabanında özelleştirilmiş admin rolü
  if (dynamicAdminRoleId && member.roles && member.roles.cache.has(dynamicAdminRoleId)) {
    return true;
  }

  // Veritabanında özelleştirilmiş partner yetkilisi rolü
  if (dynamicStaffRoleId && member.roles && member.roles.cache.has(dynamicStaffRoleId)) {
    return true;
  }

  // Veritabanındaki yetkili üyeler listesi (panelden seçilen üyeler)
  if (dynamicAdminUserIds) {
    let ids = [];
    if (Array.isArray(dynamicAdminUserIds)) {
      ids = dynamicAdminUserIds;
    } else if (typeof dynamicAdminUserIds === 'string') {
      try {
        const parsed = JSON.parse(dynamicAdminUserIds);
        if (Array.isArray(parsed)) {
          ids = parsed;
        } else {
          ids = dynamicAdminUserIds.split(',').map(s => s.trim());
        }
      } catch {
        ids = dynamicAdminUserIds.split(',').map(s => s.trim());
      }
    }

    if (ids.includes(member.id)) {
      return true;
    }
  }

  return false;
}

/**
 * Üyenin partner kanalı kısıtlamalarından muaf olup olmadığını kontrol eder.
 * @param {import('discord.js').GuildMember} member
 * @param {string|null} [dynamicAdminRoleId]
 * @param {string|Array<string>|null} [dynamicAdminUserIds]
 * @returns {boolean}
 */
function isExempt(member, dynamicAdminRoleId = null, dynamicAdminUserIds = null, dynamicStaffRoleId = null) {
  return isAdmin(member, dynamicAdminRoleId, dynamicAdminUserIds, dynamicStaffRoleId);
}

module.exports = {
  isBotOwner,
  isAdmin,
  isExempt
};
