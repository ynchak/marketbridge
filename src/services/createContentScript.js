/**
 * Content Script.
 *
 * Инкапсулирует всю одинаковую для всех сервисов логику:
 *  - реестр модулей и отслеживание активных;
 *  - инициализация/остановка модулей;
 *  - обработка сообщений TOGGLE_MODULE от Background Script;
 *  - загрузка настроек и запуск включённых модулей.
 *
 * Реестр модулей приходит из registry.js сервиса (авто-обнаружение),
 * поэтому каждый index.js — это один вызов startContentScript().
 */

import { getModuleDefaults } from "@services/discoverModules.js";
import * as log from "@utils/log.js";
import * as store from "@utils/store.js";

/**
 * @param {Object} options
 * @param {string} options.serviceName - ключ сервиса (например, "Gomer")
 * @param {string} options.source      - имя источника для логов
 * @param {Object} options.modules     - реестр модулей: { moduleName: moduleApi }
 * @returns {{ initModule, cleanupModule, handleMessage, initialize }}
 */
export function createContentScript({ serviceName, source, modules }) {
  const activeModules = new Set();

  /**
   * Инициализирует модуль
   */
  async function initModule(moduleName) {
    if (activeModules.has(moduleName)) {
      log.warn(source, `Модуль ${moduleName} уже активен`);
      return;
    }

    const module = modules[moduleName];
    if (!module) {
      log.error(source, `Модуль ${moduleName} не найден`);
      return;
    }

    try {
      await module.init();
      activeModules.add(moduleName);
      log.info(source, `Модуль ${moduleName} запущен`);
    } catch (err) {
      log.error(source, `Ошибка при запуске модуля ${moduleName}:`, err);
    }
  }

  /**
   * Останавливает модуль
   */
  async function cleanupModule(moduleName) {
    if (!activeModules.has(moduleName)) {
      log.warn(source, `Модуль ${moduleName} не активен`);
      return;
    }

    const module = modules[moduleName];
    if (!module) {
      log.error(source, `Модуль ${moduleName} не найден`);
      return;
    }

    try {
      await module.cleanup();
      activeModules.delete(moduleName);
      log.info(source, `Модуль ${moduleName} остановлен`);
    } catch (err) {
      log.error(source, `Ошибка при остановке модуля ${moduleName}:`, err);
    }
  }

  /**
   * Обрабатывает сообщение от Background Script
   */
  function handleMessage(message, _sender, sendResponse) {
    log.debug(source, "Получено сообщение:", message);

    if (message.type === "TOGGLE_MODULE") {
      const { moduleName, isEnabled } = message.payload;

      if (isEnabled) {
        initModule(moduleName);
      } else {
        cleanupModule(moduleName);
      }

      sendResponse({ success: true });
    }

    return true; // Асинхронный ответ
  }

  /**
   * Инициализирует Content Script
   */
  async function initialize() {
    log.info(source, "Content Script запущен");

    try {
      // Инициализируем настройки по умолчанию из метаданных модулей
      await store.initializeServiceDefaults(
        serviceName,
        getModuleDefaults(modules)
      );

      // Получаем текущие настройки из хранилища
      const settings = await store.getServiceSettings(serviceName);
      log.info(source, "Загружены настройки:", settings);

      // Инициализируем включенные модули
      for (const [moduleName, isEnabled] of Object.entries(settings)) {
        if (isEnabled && modules[moduleName]) {
          await initModule(moduleName);
        }
      }

      // Добавляем слушатель сообщений от Background Script
      chrome.runtime.onMessage.addListener(handleMessage);
      log.info(source, "Слушатель сообщений добавлен");
    } catch (err) {
      log.error(source, "Ошибка при инициализации:", err);
    }
  }

  return { initModule, cleanupModule, handleMessage, initialize };
}

/**
 * Запускает content script для сервиса из его registry.js.
 * @param {{ service: { name: string, title: string }, modules: Object }} registry
 */
export function startContentScript({ service, modules }) {
  return createContentScript({
    serviceName: service.name,
    source: service.title,
    modules,
  }).initialize();
}

export default createContentScript;
