/**
 * Централизованный модуль логирования
 */

const PREFIX = "[Ext]";

const LOG_LEVELS = {
  INFO: "INFO",
  WARN: "WARN",
  ERROR: "ERROR",
  DEBUG: "DEBUG",
};

// 1. Карта эмодзи для каждого уровня
const EMOJI_MAP = {
  [LOG_LEVELS.INFO]: "✨", // Успех/Информация
  [LOG_LEVELS.WARN]: "👀", // Внимание/Предупреждение
  [LOG_LEVELS.ERROR]: "🚨", // Авария/Ошибка
  [LOG_LEVELS.DEBUG]: "💻", // Код/Отладка
};

/**
 * Форматирует сообщение с эмодзи, префиксом и источником
 */
function formatMessage(level, source, message) {
  const emoji = EMOJI_MAP[level] || "";
  const timestamp = new Date().toISOString().split("T")[1].split(".")[0];

  // Добавляем эмодзи в начало строки
  return `${emoji} ${PREFIX} [${timestamp}] [${level}] [${source}]: ${message}`;
}

/**
 * Логирует информационное сообщение
 */
export function info(source, message, ...args) {
  console.log(formatMessage(LOG_LEVELS.INFO, source, message), ...args);
}

/**
 * Логирует предупреждение
 */
export function warn(source, message, ...args) {
  console.warn(formatMessage(LOG_LEVELS.WARN, source, message), ...args);
}

/**
 * Логирует ошибку
 */
export function error(source, message, ...args) {
  console.error(formatMessage(LOG_LEVELS.ERROR, source, message), ...args);
}

/**
 * Логирует отладочное сообщение
 */
export function debug(source, message, ...args) {
  console.debug(formatMessage(LOG_LEVELS.DEBUG, source, message), ...args);
}

export default {
  info,
  warn,
  error,
  debug,
};
