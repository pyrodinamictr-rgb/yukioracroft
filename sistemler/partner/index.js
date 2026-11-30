/**
 * Discord Partner Takip Sistemi — Yukiora Entegrasyon Katmanı
 */

const fs = require('fs');
const path = require('path');
const config = require('./config/env');
const logger = require('./utils/logger');
const { getDatabase, closeDatabase } = require('./database/database');

// Depolar (Repositories)
const PartnerRepository = require('./database/repositories/partnerRepository');
const NoteRepository = require('./database/repositories/noteRepository');
const StatusRepository = require('./database/repositories/statusRepository');
const SettingsRepository = require('./database/repositories/settingsRepository');
const ReportRepository = require('./database/repositories/reportRepository');
const PendingPartnerRepository = require('./database/repositories/pendingPartnerRepository');

// Servisler (Services)
const DuplicateService = require('./services/duplicateService');
const StatisticsService = require('./services/statisticsService');
const NoteService = require('./services/noteService');
const StatusService = require('./services/statusService');
const ReportService = require('./services/reportService');
const PartnerService = require('./services/partnerService');
const PanelService = require('./services/panelService');
const PartnerDeskService = require('./services/partnerDeskService');
const { EmojiSyncService } = require('./services/emojiSyncService');

// Zamanlayıcı (Scheduler)
const ReportScheduler = require('./scheduler/reportScheduler');

let partnerContext = null;

/**
 * Yukiora Bot için Partner Sistemini başlatır veya var olan örneği döndürür.
 * @param {import('discord.js').Client} [client]
 * @param {string|null} [customDbPath]
 * @returns {Object}
 */
function getPartnerContext(client = null, customDbPath = null) {
  if (partnerContext) {
    if (client && !partnerContext.client) {
      partnerContext.client = client;
      if (partnerContext.scheduler) {
        partnerContext.scheduler.client = client;
      }
    }
    return partnerContext;
  }

  const db = getDatabase(customDbPath);

  const partnerRepo = new PartnerRepository(db);
  const noteRepo = new NoteRepository(db);
  const statusRepo = new StatusRepository(db);
  const settingsRepo = new SettingsRepository(db);
  const reportRepo = new ReportRepository(db);
  const pendingPartnerRepo = new PendingPartnerRepository(db);

  const duplicateService = new DuplicateService(partnerRepo, config.DUPLICATE_WINDOW_MINUTES);
  const statisticsService = new StatisticsService(db);
  const noteService = new NoteService(noteRepo, partnerRepo);
  const statusService = new StatusService(statusRepo, partnerRepo);
  const reportService = new ReportService({ statisticsService, reportRepo, settingsRepo });
  const partnerService = new PartnerService({
    db,
    partnerRepo,
    settingsRepo,
    duplicateService,
    statisticsService,
    config
  });
  const emojiSyncService = new EmojiSyncService({ settingsRepo });
  const panelService = new PanelService({ settingsRepo, partnerRepo, reportService, emojiSyncService, config });
  const partnerDeskService = new PartnerDeskService({
    pendingPartnerRepo,
    partnerRepo,
    settingsRepo,
    duplicateService,
    partnerService,
    statisticsService,
    config
  });

  const scheduler = new ReportScheduler({ client, reportService });

  partnerContext = {
    client,
    db,
    partnerRepo,
    noteRepo,
    statusRepo,
    settingsRepo,
    reportRepo,
    pendingPartnerRepo,
    duplicateService,
    statisticsService,
    noteService,
    statusService,
    reportService,
    partnerService,
    panelService,
    partnerDeskService,
    emojiSyncService,
    scheduler,
    config
  };

  return partnerContext;
}

module.exports = {
  getPartnerContext,
  getDatabase,
  closeDatabase,
  config
};
