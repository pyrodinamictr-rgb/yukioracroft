'use strict';

// This module only defines the Final Spec v1 schema. It has no Discord or MySQL
// side effects until the application's existing schema initializer calls kur().
const TABLES = Object.freeze({
    targets: 'partner_hedefleri',
    applications: 'partner_basvurular',
    manualRequests: 'partner_manual_talepleri',
    handlerHistory: 'partner_handler_gecmisi',
    blacklist: 'partner_guild_blacklist',
    cooldownOverrides: 'partner_cooldown_overrides'
});

const STATEMENTS = Object.freeze([
`CREATE TABLE IF NOT EXISTS partner_hedefleri (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 guild_id VARCHAR(22) NOT NULL,
 target_guild_id VARCHAR(22) NOT NULL,
 target_guild_name VARCHAR(100) NOT NULL,
 verified_invite_url VARCHAR(255) NOT NULL,
 verified_invite_code VARCHAR(100) NOT NULL,
 invite_metadata JSON NULL,
 partner_state VARCHAR(16) NOT NULL DEFAULT 'inactive',
 publication_state VARCHAR(16) NOT NULL DEFAULT 'not_sent',
 publication_attempt JSON NULL,
 publication_channel_id VARCHAR(22) NULL,
 publication_message_id VARCHAR(22) NULL,
 published_at BIGINT NULL,
 renewal_available_at BIGINT NULL,
 active_since BIGINT NULL,
 expires_at BIGINT NULL,
 first_action_at BIGINT NULL,
 last_action_at BIGINT NULL,
 last_application_at BIGINT NULL,
 last_rejection_at BIGINT NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 UNIQUE KEY partner_target_identity (guild_id, target_guild_id),
 KEY partner_target_state (guild_id, partner_state, expires_at),
 KEY partner_target_history (guild_id, last_action_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
`CREATE TABLE IF NOT EXISTS partner_basvurular (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 guild_id VARCHAR(22) NOT NULL,
 target_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 target_guild_id VARCHAR(22) NOT NULL,
 open_target_guild_id VARCHAR(22) NULL,
 applicant_user_id VARCHAR(22) NOT NULL,
 source VARCHAR(16) NOT NULL,
 status VARCHAR(16) NOT NULL,
 server_name_submitted VARCHAR(100) NOT NULL,
 partner_text TEXT NOT NULL,
 partner_text_hash CHAR(64) NOT NULL,
 rejection_reason VARCHAR(1000) NULL,
 created_at BIGINT NOT NULL,
 processing_at BIGINT NULL,
 decided_at BIGINT NULL,
 completed_at BIGINT NULL,
 decided_by VARCHAR(22) NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 UNIQUE KEY partner_open_application (guild_id, open_target_guild_id),
 KEY partner_application_target (guild_id, target_guild_id, created_at),
 KEY partner_application_actor (guild_id, applicant_user_id, created_at),
 CONSTRAINT fk_partner_application_target FOREIGN KEY (target_id) REFERENCES partner_hedefleri(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
`CREATE TABLE IF NOT EXISTS partner_manual_talepleri (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 guild_id VARCHAR(22) NOT NULL,
 requester_user_id VARCHAR(22) NOT NULL,
 source_message_id VARCHAR(22) NULL,
 status VARCHAR(16) NOT NULL,
 created_at BIGINT NOT NULL,
 claimed_by VARCHAR(22) NULL,
 claimed_at BIGINT NULL,
 completed_at BIGINT NULL,
 cancelled_at BIGINT NULL,
 target_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 UNIQUE KEY partner_manual_source (guild_id, source_message_id),
 KEY partner_manual_status (guild_id, status, created_at),
 CONSTRAINT partner_manual_target FOREIGN KEY (target_id) REFERENCES partner_hedefleri(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
`CREATE TABLE IF NOT EXISTS partner_handler_gecmisi (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 guild_id VARCHAR(22) NOT NULL,
 target_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 application_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 manual_request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 actor_user_id VARCHAR(22) NOT NULL,
 action VARCHAR(32) NOT NULL,
 created_at BIGINT NOT NULL,
 metadata JSON NULL,
 KEY partner_handler_target (guild_id, target_id, created_at),
 KEY partner_handler_actor (guild_id, actor_user_id, created_at),
 CONSTRAINT partner_handler_target_fk FOREIGN KEY (target_id) REFERENCES partner_hedefleri(id),
 CONSTRAINT partner_handler_application_fk FOREIGN KEY (application_id) REFERENCES partner_basvurular(id),
 CONSTRAINT partner_handler_manual_fk FOREIGN KEY (manual_request_id) REFERENCES partner_manual_talepleri(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
`CREATE TABLE IF NOT EXISTS partner_guild_blacklist (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 guild_id VARCHAR(22) NOT NULL,
 target_guild_id VARCHAR(22) NOT NULL,
 active_target_guild_id VARCHAR(22) NULL,
 reason VARCHAR(1000) NOT NULL,
 created_by VARCHAR(22) NOT NULL,
 created_at BIGINT NOT NULL,
 removed_by VARCHAR(22) NULL,
 removed_at BIGINT NULL,
 UNIQUE KEY partner_blacklist_active (guild_id, active_target_guild_id),
 KEY partner_blacklist_history (guild_id, target_guild_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
`CREATE TABLE IF NOT EXISTS partner_cooldown_overrides (
 guild_id VARCHAR(22) NOT NULL,
 target_guild_id VARCHAR(22) NOT NULL,
 trigger_cooldown_ms BIGINT NULL,
 application_cooldown_ms BIGINT NULL,
 rejection_cooldown_ms BIGINT NULL,
 operation_cooldown_ms BIGINT NULL,
 updated_by VARCHAR(22) NOT NULL,
 updated_at BIGINT NOT NULL,
 PRIMARY KEY (guild_id, target_guild_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
]);

async function kur(connection) {
    for (const statement of STATEMENTS) await connection.query(statement);
}

module.exports = { TABLES, STATEMENTS, kur };
