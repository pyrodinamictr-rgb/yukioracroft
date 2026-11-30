/**
 * Slash Komutlarını Manuel Dağıtma / Kaydetme Scripti
 * Kullanım: npm run deploy-commands
 */

const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');
const config = require('./config/env');
const logger = require('./utils/logger');

async function deploy() {
  if (!config.DISCORD_TOKEN || !config.CLIENT_ID) {
    logger.error('Komutları dağıtmak için DISCORD_TOKEN ve CLIENT_ID tanımlanmalıdır.');
    process.exit(1);
  }

  const commands = [];
  const commandsPath = path.join(__dirname, 'commands');
  const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
      commands.push(command.data.toJSON());
    } else {
      logger.warn(`[UYARI] ${file} geçerli bir slash komutu yapısına sahip değil.`);
    }
  }

  const rest = new REST().setToken(config.DISCORD_TOKEN);

  try {
    logger.info(`${commands.length} adet komut kaydedilmeye başlanıyor...`);

    if (config.GUILD_ID) {
      // Belirli sunucuya anında yükleme (Geliştirme için tavsiye edilir)
      await rest.put(
        Routes.applicationGuildCommands(config.CLIENT_ID, config.GUILD_ID),
        { body: commands }
      );
      logger.info(`Tüm komutlar ${config.GUILD_ID} sunucusuna anında yüklendi!`);
    } else {
      // Global dağıtım
      await rest.put(
        Routes.applicationCommands(config.CLIENT_ID),
        { body: commands }
      );
      logger.info('Tüm komutlar global olarak kaydedildi! (Discord genelinde senkronize olması 1 saate kadar sürebilir)');
    }
  } catch (error) {
    logger.error('Komutlar kaydedilirken hata oluştu:', error);
  }
}

deploy();
