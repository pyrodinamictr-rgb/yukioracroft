'use strict';

// Old Partner data is intentionally not imported. The plan is explicit and is
// never invoked by startup schema initialization; a separately authorized live
// operation must review and execute it.
const LEGACY_TABLES = Object.freeze(['partner_kayit_uyeleri', 'partner_kayitlari']);
function temizKurulumPlani() {
    return {
        mode: 'manual-only',
        destructive: true,
        requiresBackupConfirmation: true,
        statements: LEGACY_TABLES.map(table => `DROP TABLE IF EXISTS \`${table}\``)
    };
}
module.exports = { LEGACY_TABLES, temizKurulumPlani };
