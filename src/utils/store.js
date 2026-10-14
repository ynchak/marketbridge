/**
 * Абстракция для работы с chrome.storage.sync
 */

import * as log from "./log.js";

const STORAGE_KEY = "extensionSettings";
const SOURCE = "Store";

/**
 * Получает все настройки из хранилища
 * @returns {Promise<Object>}
 */
export async function getSettings() {
  try {
    const result = await chrome.storage.sync.get(STORAGE_KEY);
    const settings = result[STORAGE_KEY] || {};
    log.debug(SOURCE, "Получены настройки:", settings);
    return settings;
  } catch (err) {
    log.error(SOURCE, "Ошибка при получении настроек:", err);
    return {};
  }
}

/**
 * Получает настройки конкретного сервиса
 * @param {string} serviceName - Название сервиса (например, 'serviceA')
 * @returns {Promise<Object>}
 */
export async function getServiceSettings(serviceName) {
  const settings = await getSettings();
  const serviceKey = `${serviceName}_modules`;
  return settings[serviceKey] || {};
}

/**
 * Сохраняет настройки в хранилище
 * @param {Object} settings - Объект настроек
 * @returns {Promise<void>}
 */
export async function setSettings(settings) {
  try {
    await chrome.storage.sync.set({ [STORAGE_KEY]: settings });
    log.info(SOURCE, "Настройки сохранены");
  } catch (err) {
    log.error(SOURCE, "Ошибка при сохранении настроек:", err);
    throw err;
  }
}

/**
 * Обновляет состояние конкретного модуля
 * @param {string} serviceName - Название сервиса
 * @param {string} moduleName - Название модуля
 * @param {boolean} isEnabled - Новое состояние
 * @returns {Promise<void>}
 */
export async function updateModuleState(serviceName, moduleName, isEnabled) {
  const settings = await getSettings();
  const serviceKey = `${serviceName}_modules`;

  if (!settings[serviceKey]) {
    settings[serviceKey] = {};
  }

  settings[serviceKey][moduleName] = isEnabled;
  await setSettings(settings);

  log.info(
    SOURCE,
    `Модуль ${serviceName}/${moduleName} ${isEnabled ? "включен" : "выключен"}`
  );
}

/**
 * Инициализирует настройки по умолчанию для сервиса
 * НЕ перезаписывает существующие настройки
 * @param {string} serviceName - Название сервиса
 * @param {Object} defaultModules - Объект с модулями по умолчанию
 * @returns {Promise<void>}
 */
export async function initializeServiceDefaults(serviceName, defaultModules) {
  const settings = await getSettings();
  const serviceKey = `${serviceName}_modules`;

  // Если настроек сервиса нет вообще, создаем их
  if (!settings[serviceKey]) {
    settings[serviceKey] = defaultModules;
    await setSettings(settings);
    log.info(
      SOURCE,
      `Инициализированы настройки по умолчанию для ${serviceName}`
    );
  } else {
    // Если настройки есть, добавляем только новые модули с дефолтными значениями
    let hasNewModules = false;
    for (const [moduleName, defaultValue] of Object.entries(defaultModules)) {
      if (settings[serviceKey][moduleName] === undefined) {
        settings[serviceKey][moduleName] = defaultValue;
        hasNewModules = true;
      }
    }

    if (hasNewModules) {
      await setSettings(settings);
      log.info(SOURCE, `Добавлены новые модули для ${serviceName}`);
    }
  }
}

export default {
  getSettings,
  getServiceSettings,
  setSettings,
  updateModuleState,
  initializeServiceDefaults,
};
