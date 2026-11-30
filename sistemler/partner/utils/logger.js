/**
 * Merkezi Logger Modülü
 * Log seviyeleri: DEBUG, INFO, WARN, ERROR
 * Hassas verileri (token, şifre) otomatik maskeler.
 */

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

const currentLevelName = (process.env.LOG_LEVEL || 'info').toLowerCase();
const currentLevel = LOG_LEVELS[currentLevelName] !== undefined ? LOG_LEVELS[currentLevelName] : LOG_LEVELS.info;

/**
 * Hassas bilgileri (örneğin bot tokenleri) metinden temizler.
 */
function sanitize(message) {
  if (typeof message !== 'string') {
    try {
      message = JSON.stringify(message);
    } catch {
      message = String(message);
    }
  }

  // Token maskeleme deseni: 24-28 karakter + . + 6 karakter + . + 27-38 karakter
  const tokenRegex = /[A-Za-z0-9_-]{24,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,38}/g;
  let sanitized = message.replace(tokenRegex, '[MASKELENMİŞ_TOKEN]');

  if (process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.length > 5) {
    sanitized = sanitized.split(process.env.DISCORD_TOKEN).join('[MASKELENMİŞ_TOKEN]');
  }

  return sanitized;
}

function getTimestamp() {
  return new Date().toISOString();
}

function formatPrefix(level) {
  return `[${getTimestamp()}] [${level.toUpperCase()}]`;
}

const logger = {
  debug(...args) {
    if (currentLevel <= LOG_LEVELS.debug) {
      console.debug(formatPrefix('debug'), ...args.map(sanitize));
    }
  },

  info(...args) {
    if (currentLevel <= LOG_LEVELS.info) {
      console.log(formatPrefix('info'), ...args.map(sanitize));
    }
  },

  warn(...args) {
    if (currentLevel <= LOG_LEVELS.warn) {
      console.warn(formatPrefix('warn'), ...args.map(sanitize));
    }
  },

  error(...args) {
    if (currentLevel <= LOG_LEVELS.error) {
      console.error(formatPrefix('error'), ...args.map(sanitize));
    }
  },

  sanitize
};

module.exports = logger;
