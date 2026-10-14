/**
 * Background Script (Service Worker)
 * Посредник между Popup и Content Scripts
 */

import * as log from "@utils/log.js";

const SOURCE = "Background";

/**
 * Обрабатывает сообщения от Popup
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  log.debug(SOURCE, "Получено сообщение:", message);

  if (message.type === "SETTINGS_UPDATED") {
    const { serviceName, moduleName, isEnabled } = message.payload;

    log.info(
      SOURCE,
      `Получено обновление настроек: ${serviceName}/${moduleName} = ${isEnabled}`
    );

    // Отправляем команду на активную вкладку
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(
          tabs[0].id,
          {
            type: "TOGGLE_MODULE",
            payload: { moduleName, isEnabled },
          },
          (_response) => {
            if (chrome.runtime.lastError) {
              log.error(
                SOURCE,
                "Ошибка отправки сообщения:",
                chrome.runtime.lastError
              );
            } else {
              log.info(SOURCE, "Команда успешно отправлена на вкладку");
            }
          }
        );
      }
    });
    sendResponse({ success: true });
  }

  if (message.type === "OPEN_TABS_REQUEST") {
    const links = message.links || [];

    links.forEach((link) => {
      chrome.tabs.create({ url: link, active: true });
    });

    sendResponse({ status: "TABS_CREATED", count: links.length });
  }

  return true; // Асинхронный ответ
});

/**
 * Обработчик установки расширения
 */
chrome.runtime.onInstalled.addListener((details) => {
  log.info(
    SOURCE,
    "Расширение установлено/обновлено. Инициализация модулей..."
  );
  if (details.reason === "install") {
    log.info(SOURCE, "Расширение установлено");
  } else if (details.reason === "update") {
    log.info(SOURCE, "Расширение обновлено");
  }
});

log.info(SOURCE, "Service Worker запущен");
