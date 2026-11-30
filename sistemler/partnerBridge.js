'use strict';
const { EMOJILER } = require('./emojiler.js');

/**
 * Yukiora Web Dashboard — Partner Bot Köprüsü (Partner Bridge)
 * Partner Bot SQLite veritabanına doğrudan ve atomik erişim sağlar.
 * Canlı ayar güncellemeleri, istatistik derlemeleri, başvuru onayları ve panel kurulumlarını yönetir.
 */

const path = require('path');
const fs = require('fs');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} = require('discord.js');

let betterSqlite3 = null;
try {
  betterSqlite3 = require('better-sqlite3');
} catch {
  betterSqlite3 = require('C:/Users/Administrator/Desktop/partner-bot/node_modules/better-sqlite3');
}

const LOCAL_DB_PATH = path.resolve(__dirname, '../data/partner.db');
const FALLBACK_DB_PATH = path.resolve('C:/Users/Administrator/Desktop/partner-bot/data/partner.db');
const PARTNER_DB_PATH = fs.existsSync(LOCAL_DB_PATH) ? LOCAL_DB_PATH : FALLBACK_DB_PATH;
let dbInstance = null;

const DEFAULT_OUR_PARTNER_TEXT = `⠀_ _
⠀⠀⠀⠀🌸 ︵ ◞[࣪ ִֶָ☾.](https://cdn.discordapp.com/attachments/1532095269653713066/1551595644592853142/68461b1d96bac38bf28f6935831abe69.gif?ex=6ab3344c&is=6ab1e2cc&hm=adb94a6667094ba8985997895c51edf569ec916be029d6690b5cf6fc42b99e39&)  **[⎯⎯ Y U K I O R A ⎯⎯](<https://discord.gg/yukiora>)**  ゛🍥
⠀⠀⠀  ⠀  ⠀⌅ ᨀ \`🍡\`  sohbet • anime • manga  ✨
⠀⠀⠀  ⠀  ⠀\`📜\` ꒱ anime ve manga sohbetleri ⊹
-# _ _  \`☕\` ꒱ sıcak ve seviyeli ortam ⊹
⠀⠀⠀⠀\`⚙️\` ꒱ geliştirilmiş altyapı ve sistemler ⊹
-# _ _  \`🛡️\` ꒱ aktif ve ilgili yetkili kadrosu ⊹
⠀⠀⠀⠀\`🎮\` ꒱ eğlence, müzik ve etkinlikler ⊹
⠀⠀ᨀ                           ᨀ
> ⠀   ⠀  ⟢ *@everyone & @here*
⠀_ _`;

function getDb() {
  if (!dbInstance) {
    if (!fs.existsSync(path.dirname(PARTNER_DB_PATH))) {
      fs.mkdirSync(path.dirname(PARTNER_DB_PATH), { recursive: true });
    }
    dbInstance = new betterSqlite3(PARTNER_DB_PATH);
    dbInstance.pragma('journal_mode = WAL');
  }
  return dbInstance;
}

// Zaman hesaplayıcıları (Europe/Istanbul)
function getIstanbulStartOfDay() {
  const now = new Date();
  const istanbulTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
  istanbulTime.setHours(0, 0, 0, 0);
  const diff = now.getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' })).getTime();
  return istanbulTime.getTime() + diff;
}

function getIstanbulStartOfWeek() {
  const now = new Date();
  const istanbulTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
  const day = istanbulTime.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  istanbulTime.setDate(istanbulTime.getDate() - diffToMonday);
  istanbulTime.setHours(0, 0, 0, 0);
  const diff = now.getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' })).getTime();
  return istanbulTime.getTime() + diff;
}

function getIstanbulStartOfMonth() {
  const now = new Date();
  const istanbulTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
  istanbulTime.setDate(1);
  istanbulTime.setHours(0, 0, 0, 0);
  const diff = now.getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' })).getTime();
  return istanbulTime.getTime() + diff;
}

/**
 * Sunucuya ait tüm partner ayarlarını, canlı istatistikleri ve sayaç/liderlik tablosunu çeker.
 */
function getPartnerData(guildId, client = null) {
  const db = getDb();

  // 1. Ayarları Çek
  const settingsRows = db.prepare('SELECT setting_key, setting_value FROM bot_settings WHERE guild_id = ?').all(guildId);
  const settings = {
    system_active: 'false',
    partner_channel_id: '',
    report_channel_id: '',
    log_channel_id: '',
    audit_channel_id: '',
    partner_onay_channel_id: '',
    call_staff_channel_id: '',
    partner_desk_channel_id: '',
    admin_role_id: '',
    staff_role_id: '',
    server_partner_text: DEFAULT_OUR_PARTNER_TEXT,
    admin_users: [],
    duplicate_window_minutes: '60',
    staff_stats_count: 'false'
  };

  for (const r of settingsRows) {
    if (r.setting_key === 'admin_users') {
      try {
        settings.admin_users = JSON.parse(r.setting_value);
      } catch {
        settings.admin_users = r.setting_value ? r.setting_value.split(',').map(s => s.trim()) : [];
      }
    } else {
      settings[r.setting_key] = r.setting_value;
    }
  }

  // 2. İstatistikleri Hesapla (Yalnızca geçerli yetkili partnerleri - Misafir başvuruları hariç)
  const now = Date.now();
  const startOfDay = getIstanbulStartOfDay();
  const startOfWeek = getIstanbulStartOfWeek();
  const startOfMonth = getIstanbulStartOfMonth();

  const totalSuccess = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'SUCCESS' AND event_type IN ('PARTNER_DESK_REVIEWED', 'PARTNER_SUBMISSION')"
  ).get(guildId)?.count || 0;

  const dailySuccess = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'SUCCESS' AND event_type IN ('PARTNER_DESK_REVIEWED', 'PARTNER_SUBMISSION') AND created_at >= ?"
  ).get(guildId, startOfDay)?.count || 0;

  const weeklySuccess = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'SUCCESS' AND event_type IN ('PARTNER_DESK_REVIEWED', 'PARTNER_SUBMISSION') AND created_at >= ?"
  ).get(guildId, startOfWeek)?.count || 0;

  const monthlySuccess = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'SUCCESS' AND event_type IN ('PARTNER_DESK_REVIEWED', 'PARTNER_SUBMISSION') AND created_at >= ?"
  ).get(guildId, startOfMonth)?.count || 0;

  const duplicateBlocked = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'DUPLICATE'"
  ).get(guildId)?.count || 0;

  const invalidBlocked = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'INVALID_INVITE'"
  ).get(guildId)?.count || 0;

  const serverCount = db.prepare(
    'SELECT COUNT(*) as count FROM partner_servers WHERE guild_id = ?'
  ).get(guildId)?.count || 0;

  // 3. Son Partner Yapılan Sunucular
  const recentServers = db.prepare(
    'SELECT id, invite_code, invite_url, server_name, status, last_partnered_at, created_by FROM partner_servers WHERE guild_id = ? ORDER BY last_partnered_at DESC LIMIT 20'
  ).all(guildId);

  // 4. Bekleyen Başvurular (Partner Desk Queue)
  const pendingPartners = db.prepare(
    "SELECT id, applicant_id, applicant_tag, invite_code, invite_url, server_name, partner_text, status, created_at FROM pending_partners WHERE guild_id = ? AND status = 'PENDING' ORDER BY created_at DESC"
  ).all(guildId);

  // 5. Canlı Partner Sayaç & Liderlik Tablosu (SADECE PARTNER YETKİLİLERİ - Misafirler hariç)
  const leaderboardRows = db.prepare(`
    SELECT
      user_id,
      COUNT(CASE WHEN created_at >= ? THEN 1 END) AS daily,
      COUNT(CASE WHEN created_at >= ? THEN 1 END) AS weekly,
      COUNT(CASE WHEN created_at >= ? THEN 1 END) AS monthly,
      COUNT(*) AS total,
      MAX(created_at) AS last_partner_at
    FROM partner_events
    WHERE guild_id = ? AND result = 'SUCCESS' AND event_type IN ('PARTNER_DESK_REVIEWED', 'PARTNER_SUBMISSION')
    GROUP BY user_id
    ORDER BY total DESC, last_partner_at DESC
    LIMIT 50
  `).all(startOfDay, startOfWeek, startOfMonth, guildId);

  const leaderboard = leaderboardRows.map((r, idx) => {
    let username = r.user_id;
    let tag = r.user_id;
    let avatar = null;
    if (client) {
      try {
        let u = client.users.cache?.get(r.user_id);
        if (!u && typeof client.users?.fetch === 'function') {
          client.users.fetch(r.user_id).catch(() => null);
        }
        if (u) {
          username = u.username;
          tag = u.tag || u.username;
          avatar = u.displayAvatarURL ? u.displayAvatarURL({ dynamic: true, size: 64 }) : null;
        }
      } catch (_) {}
    }
    return {
      rank: idx + 1,
      userId: r.user_id,
      username,
      tag,
      avatar,
      daily: r.daily,
      weekly: r.weekly,
      monthly: r.monthly,
      total: r.total,
      lastPartnerAt: r.last_partner_at
    };
  });

  return {
    settings,
    stats: {
      totalPartners: totalSuccess,
      dailyPartners: dailySuccess,
      weeklyPartners: weeklySuccess,
      monthlyPartners: monthlySuccess,
      duplicateBlocked,
      invalidBlocked,
      serverCount
    },
    recentServers,
    pendingPartners,
    leaderboard
  };
}

/**
 * Sunucu ayarlarını günceller.
 */
function savePartnerSettings(guildId, newSettings, updatedBy = 'dashboard') {
  const db = getDb();
  const now = Date.now();

  const insertOrUpdate = db.prepare(`
    INSERT INTO bot_settings (guild_id, setting_key, setting_value, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(guild_id, setting_key) DO UPDATE SET
      setting_value = excluded.setting_value,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `);

  const tx = db.transaction(() => {
    for (const [key, val] of Object.entries(newSettings)) {
      if (val === undefined || val === null) continue;
      const strVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
      insertOrUpdate.run(guildId, key, strVal, updatedBy, now);
    }
  });

  tx();
  return getPartnerData(guildId);
}

/**
 * Partner sistemi Master Switch (Aç/Kapat) tetikleyicisi
 */
function togglePartnerSystem(guildId, updatedBy = 'dashboard') {
  const db = getDb();
  const row = db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'system_active'").get(guildId);
  const currentActive = row?.setting_value === 'true';

  const partnerChannelRow = db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'partner_channel_id'").get(guildId);
  const partnerChannel = partnerChannelRow?.setting_value;

  if (!currentActive) {
    if (!partnerChannel || !partnerChannel.trim()) {
      throw new Error('Sistemi açmadan önce lütfen bir Partner Mesaj Kanalı belirleyin.');
    }
  }

  const newActive = !currentActive;
  savePartnerSettings(guildId, { system_active: String(newActive) }, updatedBy);
  return newActive;
}

/**
 * Karşılama Masası (.partnerkur) mesajını kanala gönderir.
 */
async function sendDeskMessage(client, guildId, targetChannelId) {
  const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) throw new Error('Sunucu bulunamadı.');

  const channel = guild.channels.cache.get(targetChannelId) || await guild.channels.fetch(targetChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) throw new Error('Hedef metin kanalı bulunamadı veya geçerli bir metin kanalı değil.');

  const { getPartnerContext } = require('./partner');
  const ctx = getPartnerContext(client);
  const payload = ctx.partnerDeskService.buildDeskMessage(guildId);

  const sent = await channel.send(payload);
  savePartnerSettings(guildId, { partner_desk_channel_id: targetChannelId });
  return sent;
}

/**
 * Bekleyen bir partner başvurusunu onaylar ve partner kanalında yayınlar.
 */
async function approvePendingApplication(client, guildId, pendingId, reviewerTag = 'Dashboard Yetkilisi') {
  const db = getDb();
  const pending = db.prepare('SELECT * FROM pending_partners WHERE id = ? AND guild_id = ?').get(pendingId, guildId);
  if (!pending) throw new Error('Başvuru bulunamadı.');
  if (pending.status !== 'PENDING') throw new Error(`Bu başvuru zaten sonuçlandırılmış: ${pending.status}`);

  const partnerChannelRow = db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'partner_channel_id'").get(guildId);
  const partnerChannelId = partnerChannelRow?.setting_value;
  if (!partnerChannelId) throw new Error('Partner kanalı ayarlanmamış! Lütfen önce panelden partner kanalını seçin.');

  const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) throw new Error('Sunucu bulunamadı.');

  const channel = guild.channels.cache.get(partnerChannelId) || await guild.channels.fetch(partnerChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) throw new Error('Partner kanalı bulunamadı veya metin kanalı değil.');

  // Metni partner kanalında paylaş (2000 karakter sınırına göre bölerek gönder)
  let postedMsg;
  if (pending.partner_text.length <= 2000) {
    postedMsg = await channel.send({ content: pending.partner_text });
  } else {
    const chunks = [];
    let text = pending.partner_text;
    while (text.length > 0) {
      chunks.push(text.slice(0, 2000));
      text = text.slice(2000);
    }
    for (const chunk of chunks) {
      postedMsg = await channel.send({ content: chunk });
    }
  }

  const now = Date.now();

  // partner_servers upsert
  let partnerServer = db.prepare('SELECT id FROM partner_servers WHERE guild_id = ? AND invite_code = ?').get(guildId, pending.invite_code);
  if (!partnerServer) {
    const insertRes = db.prepare(`
      INSERT INTO partner_servers (guild_id, invite_code, invite_url, server_name, status, first_partnered_at, last_partnered_at, created_by, updated_at)
      VALUES (?, ?, ?, ?, 'PRESENT', ?, ?, ?, ?)
    `).run(guildId, pending.invite_code, pending.invite_url, pending.server_name, now, now, reviewerTag, now);
    partnerServer = { id: insertRes.lastInsertRowid };
  } else {
    db.prepare(`
      UPDATE partner_servers SET
        last_partnered_at = ?,
        status = 'PRESENT',
        updated_at = ?
      WHERE id = ?
    `).run(now, now, partnerServer.id);
  }

  // partner_events kaydı
  db.prepare(`
    INSERT INTO partner_events (guild_id, partner_server_id, user_id, message_id, invite_code, event_type, result, created_at)
    VALUES (?, ?, ?, ?, ?, 'PARTNER_DESK_APPROVED', 'SUCCESS', ?)
  `).run(guildId, partnerServer.id, pending.applicant_id, postedMsg.id, pending.invite_code, now);

  if (/^\d{17,20}$/.test(reviewerTag) && reviewerTag !== pending.applicant_id) {
    db.prepare(`
      INSERT INTO partner_events (guild_id, partner_server_id, user_id, message_id, invite_code, event_type, result, created_at)
      VALUES (?, ?, ?, ?, ?, 'PARTNER_DESK_REVIEWED', 'SUCCESS', ?)
    `).run(guildId, partnerServer.id, reviewerTag, `${postedMsg.id}_review`, pending.invite_code, now);
  }

  // pending_partners güncellemesi
  db.prepare(`
    UPDATE pending_partners SET
      status = 'APPROVED',
      reviewed_by = ?,
      posted_message_id = ?,
      reviewed_at = ?
    WHERE id = ?
  `).run(reviewerTag, postedMsg.id, now, pendingId);

  // Paylaşılan mesaja onay emojisi ekle
  if (postedMsg && typeof postedMsg.react === 'function') {
    postedMsg.react('1561703731815256154').catch(() => null);
  }

  // Partner Kanalına Sayaç Kartını Gönder
  try {
    const { getPartnerContext } = require('./partner');
    const ctx = getPartnerContext(client);
    let targetUser = null;
    if (/^\d{17,20}$/.test(reviewerTag)) {
      targetUser = await client.users.fetch(reviewerTag).catch(() => null);
    }
    if (!targetUser) {
      targetUser = await client.users.fetch(pending.applicant_id).catch(() => null);
    }
    if (targetUser && ctx?.statisticsService) {
      const stats = ctx.statisticsService.getUserStats(guildId, targetUser.id);
      const embeds = require('./partner/utils/embeds');
      const counterEmbed = embeds.partnerCounter({
        user: targetUser,
        stats,
        serverName: pending.server_name,
        inviteCode: pending.invite_code
      });
      await channel.send({ embeds: [counterEmbed] }).catch(() => null);
    }
  } catch (cntErr) {
    console.warn('[partnerBridge] Sayaç kartı gönderilemedi:', cntErr.message);
  }

  // Onay kanalındaki inceleme mesajını sil (varsa)
  if (pending.review_channel_id && pending.review_message_id) {
    try {
      const revChannel = guild.channels.cache.get(pending.review_channel_id) || await guild.channels.fetch(pending.review_channel_id).catch(() => null);
      if (revChannel && revChannel.isTextBased()) {
        const revMsg = await revChannel.messages.fetch(pending.review_message_id).catch(() => null);
        if (revMsg) await revMsg.delete().catch(() => null);
      }
    } catch (_) {}
  }

  // Partner Log Kanalına Kayıt Gönder
  try {
    const logChannelId = db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'log_channel_id'").get(guildId)?.setting_value ||
                         (guildId === '1524712653606490223' ? '1563963508897480784' : null);
    if (logChannelId) {
      const logChannel = guild.channels.cache.get(logChannelId) || await guild.channels.fetch(logChannelId).catch(() => null);
      if (logChannel && logChannel.isTextBased()) {
        const isSnowflake = /^\d{17,20}$/.test(reviewerTag);
        const reviewerMention = isSnowflake ? `<@${reviewerTag}>` : `\`${reviewerTag}\``;
        const logEmbed = new EmbedBuilder()
          .setColor('#57F287')
          .setTitle(`🌸 Partnerlik Başvurusu Onaylandı (#${pendingId})`)
          .setDescription(`🌸 ${reviewerMention} yetkilisi partnerlik başvurusunu onayladı ve metin <#${targetChannelId}> kanalında paylaşıldı.`)
          .addFields(
            { name: 'Onaylayan Yetkili', value: reviewerMention, inline: true },
            { name: 'Başvuran / Temsilci', value: `<@${pending.applicant_id}> (\`${pending.applicant_tag || pending.applicant_id}\`)`, inline: true },
            { name: 'Sunucu Adı', value: `**${pending.server_name || 'Bilinmiyor'}**`, inline: true },
            { name: 'Davet Bağlantısı', value: `${pending.invite_url || ('https://discord.gg/' + pending.invite_code)}`, inline: true },
            { name: 'Paylaşılan Kanal', value: `<#${targetChannelId}>`, inline: true }
          )
          .setFooter({ text: 'Yukiora Tech' })
          .setTimestamp();

        await logChannel.send({
          content: `🌸 **Partner Başvurusu Onaylandı:** ${reviewerMention}`,
          embeds: [logEmbed],
          allowedMentions: isSnowflake ? { users: [reviewerTag] } : {}
        }).catch(() => null);
      }
    }
  } catch (_) {}

  // Başvuru sahibine DM ile haber ver ve sunucu partner tanıtım metnini ilet
  try {
    const applicant = await client.users.fetch(pending.applicant_id).catch(() => null);
    if (applicant) {
      const ourPartnerText = db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'server_partner_text'").get(guildId)?.setting_value || DEFAULT_OUR_PARTNER_TEXT;
      await applicant.send({
        content: `🌸 **Tebrikler!** \`${guild.name}\` sunucusuna yaptığınız partner başvurusu onaylandı ve <#${targetChannelId}> kanalında paylaşıldı!\n\n**Bizim Partner Tanıtım Metnimiz:**\n${ourPartnerText}`
      }).catch(() => null);
    }
  } catch (_) {}

  return { success: true, messageId: postedMsg.id };
}

/**
 * Bekleyen bir partner başvurusunu reddeder.
 */
function rejectPendingApplication(guildId, pendingId, reviewerTag = 'Dashboard Yetkilisi', reason = 'Şartlara uygun görülmedi') {
  const db = getDb();
  const pending = db.prepare('SELECT * FROM pending_partners WHERE id = ? AND guild_id = ?').get(pendingId, guildId);
  if (!pending) throw new Error('Başvuru bulunamadı.');
  if (pending.status !== 'PENDING') throw new Error(`Bu başvuru zaten sonuçlandırılmış: ${pending.status}`);

  db.prepare(`
    UPDATE pending_partners SET
      status = 'REJECTED',
      reviewed_by = ?,
      rejection_reason = ?,
      reviewed_at = ?
    WHERE id = ?
  `).run(reviewerTag, reason, Date.now(), pendingId);

  return { success: true };
}

/**
 * Anlık partner raporu gönderir.
 */
async function sendInstantReport(client, guildId, reportType = 'daily', overrideChannelId = null) {
  const db = getDb();
  const targetChannelId = overrideChannelId ||
    db.prepare("SELECT setting_value FROM bot_settings WHERE guild_id = ? AND setting_key = 'report_channel_id'").get(guildId)?.setting_value;

  if (!targetChannelId) throw new Error('Rapor kanalı belirlenmemiş.');

  const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) throw new Error('Sunucu bulunamadı.');

  const channel = guild.channels.cache.get(targetChannelId) || await guild.channels.fetch(targetChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) throw new Error('Rapor kanalı bulunamadı veya metin kanalı değil.');

  const now = new Date();
  let startTime = 0;
  const endTime = now.getTime();
  let dateTitle = '';

  if (reportType === 'daily') {
    startTime = getIstanbulStartOfDay();
    dateTitle = `${now.toLocaleDateString('tr-TR')} (Günlük Rapor)`;
  } else if (reportType === 'weekly') {
    startTime = getIstanbulStartOfWeek();
    dateTitle = `${new Date(startTime).toLocaleDateString('tr-TR')} - ${now.toLocaleDateString('tr-TR')} (Haftalık Rapor)`;
  } else {
    startTime = getIstanbulStartOfMonth();
    dateTitle = `${now.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })} (Aylık Rapor)`;
  }

  const successCount = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'SUCCESS' AND created_at >= ? AND created_at <= ?"
  ).get(guildId, startTime, endTime)?.count || 0;

  const duplicateCount = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'DUPLICATE' AND created_at >= ? AND created_at <= ?"
  ).get(guildId, startTime, endTime)?.count || 0;

  const invalidCount = db.prepare(
    "SELECT COUNT(*) as count FROM partner_events WHERE guild_id = ? AND result = 'INVALID_INVITE' AND created_at >= ? AND created_at <= ?"
  ).get(guildId, startTime, endTime)?.count || 0;

  const topUsers = db.prepare(`
    SELECT user_id, COUNT(*) as partner_count
    FROM partner_events
    WHERE guild_id = ? AND result = 'SUCCESS' AND created_at >= ? AND created_at <= ?
    GROUP BY user_id
    ORDER BY partner_count DESC
    LIMIT 5
  `).all(guildId, startTime, endTime);

  const topLines = topUsers.length > 0
    ? topUsers.map((u, i) => `${i + 1}. <@${u.user_id}> — **${u.partner_count}** partner`).join('\n')
    : 'Bu dönemde henüz partner kaydı bulunmuyor.';

  const embed = new EmbedBuilder()
    .setColor('#5865F2')
    .setTitle(`${EMOJILER.grafik || '📊'} Yukiora Partner • ${dateTitle}`)
    .setDescription(
      `Belirtilen zaman aralığında gerçekleştirilen partnerlik ve denetim özeti aşağıdadır:\n\n` +
      `• **Onaylanan Başarılı Partnerler:** \`${successCount}\`\n` +
      `• **Engellenen Tekrar Girişimleri:** \`${duplicateCount}\`\n` +
      `• **Geçersiz Davet Denemeleri:** \`${invalidCount}\``
    )
    .addFields({ name: '🏆 En Çok Partner Yapanlar', value: topLines, inline: false })
    .setFooter({ text: 'Yukiora Tech' })
    .setTimestamp();

  await channel.send({ embeds: [embed] });
  return { success: true, channelId: targetChannelId };
}

module.exports = {
  getPartnerData,
  savePartnerSettings,
  togglePartnerSystem,
  sendDeskMessage,
  approvePendingApplication,
  rejectPendingApplication,
  sendInstantReport
};
